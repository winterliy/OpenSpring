type Group = { count: number; blocks: [string, string, string][] };
type Catalog = Record<"wiki" | "domains" | "mdn", Group>;
export const bulkNames = {
  wiki: "한국어 위키백과 제목",
  domains: "도메인 · Majestic Million",
  mdn: "MDN 문서 제목",
};
let pending: Promise<Catalog> | undefined;
async function read(file: string) {
  const res = await fetch("./web/" + file, {
    credentials: "omit",
    signal: AbortSignal.timeout(12000),
  });
  if (!res.ok) throw Error("index");
  return res;
}
export function catalog(): Promise<Catalog> {
  return (pending ??= read("catalog.json")
    .then((r) => r.json())
    .catch((e) => {
      pending = undefined;
      throw e;
    }));
}
export async function findTitles(
  kind: keyof Catalog,
  q: string,
  limit: number,
  skip = 0,
) {
  const prefix = q
    .normalize("NFC")
    .toLowerCase()
    .replace(/[\s_]+/g, "");
  if (!prefix || prefix.length > 255) return [];
  const { blocks } = (await catalog())[kind];
  const results: { title: string; url: string }[] = [];
  for (const [lo, hi, path] of blocks) {
    if (lo > prefix + "\uffff") break;
    if (hi < prefix || !/^(wiki|domains|mdn)-[0-9a-f]+\.txt$/.test(path))
      continue;
    if (skip >= 4096 && lo.startsWith(prefix) && hi.startsWith(prefix)) {
      skip -= 4096;
      continue;
    }
    const lines = (await (await read(path)).text()).split("\n");
    for (const line of lines) {
      if (!line.startsWith(prefix)) continue;
      if (skip > 0) {
        skip--;
        continue;
      }
      const [, title, slug] = line.split("\t");
      if (!title) continue;
      const url =
        kind === "wiki"
          ? "https://ko.wikipedia.org/wiki/" + encodeURIComponent(title)
          : kind === "domains"
            ? "https://" + title + "/"
            : "https://developer.mozilla.org" + slug;
      results.push({ title: title.replaceAll("_", " "), url });
      if (results.length >= limit) return results;
    }
  }
  return results;
}
