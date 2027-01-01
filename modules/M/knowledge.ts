export type Doc = { Title: string; aliases: string[]; body: string };
export type Props = Record<string, string>;
export const extraLinks = (m: Props): string[] => JSON.parse(m.more || "[]");
export function relationships<T extends Doc>(
  posts: T[],
  p: T,
  m: Props,
  read: (s: string) => Props,
) {
  const outgoing = new Set([m.relation, ...extraLinks(m)]);
  const linked: T[] = [];
  let done = 0;
  for (const other of posts) {
    if (other === p) continue;
    const value = read(other.Title);
    if (
      outgoing.has(other.Title) ||
      value.relation === p.Title ||
      extraLinks(value).includes(p.Title)
    ) {
      linked.push(other);
      if (value.status === "완료") done++;
    }
  }
  return { linked, done };
}
export function resolver<T extends Doc>(posts: T[]) {
  const names = new Map<string, T | null>(posts.map((p) => [p.Title, p]));
  const titles = new Set(names.keys());
  for (const p of posts)
    for (const a of p.aliases) {
      if (!titles.has(a))
        names.set(a, names.has(a) && names.get(a) !== p ? null : p);
    }
  return names;
}
// Keep the same heading syntax and fence handling as wiki.ts expand().
export function sections(body: string) {
  return [
    ...body.matchAll(
      /^\x60{3}[^\n]*\n[\s\S]*?^\x60{3}|^(#{1,6}|={1,6})#?[ \t]+(.+)$/gm,
    ),
  ]
    .filter((m) => m[1])
    .map((m) => m[2].replace(/\s+#?=+$/, "").trim());
}
export function missingSections(source: string, posts: Doc[]) {
  return syncedSections(source, posts)
    .filter((row) => row.body === null)
    .map(({ index, raw }) => ({ index, raw }));
}
export function noteDraft(
  file: string,
  raw: string,
  parse: (s: string) => { title: string },
  reserved: Set<string>,
) {
  const csv = /\.csv$/i.test(file);
  const text = raw.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  if (!text.trim() || text.includes("\0")) return;
  const title = csv ? "" : parse(text).title;
  const name = (
    title || file.replace(/\.[^.]+$/, "").replace(/ [a-f\d]{32}(?=\/|$)/gi, "")
  )
    .trim()
    .normalize("NFC");
  if (
    !name ||
    name.length > 100 ||
    /[<>#|\[\]\x00-\x1F]/.test(name) ||
    reserved.has(name)
  )
    return;
  let draft = text;
  if (csv) {
    if (/^\x60{3}/m.test(text)) return;
    draft = "\x60\x60\x60text\n" + text + "\n\x60\x60\x60";
  }
  if (!title)
    draft =
      !csv && /^---\n[\s\S]*?\n---(?:\n|$)/.test(text)
        ? text.replace(/^---\n/, "---\ntitle: " + name + "\n")
        : "---\ntitle: " + name + "\n---\n" + draft;
  return { name, draft };
}

// Only offer a snapshot when section resolution is unambiguous.
export function syncedSections(source: string, posts: Doc[]) {
  const names = resolver(posts);
  const cache = new Map<Doc, Map<string, string | null>>();
  const result: { index: number; raw: string; body: string | null }[] = [];
  for (const match of source.matchAll(
    /^\x60{3}[^\n]*\n[\s\S]*?^\x60{3}|^!\[\[([^\]#|\n]+)#([^\]|\n]+)\]\]$/gm,
  )) {
    if (!match[1]) continue;
    const [title, ...params] = match[1].split(",").map((part) => part.trim());
    const doc = names.get(title);
    if (doc && !cache.has(doc)) {
      const map = new Map<string, string | null>();
      const heads = [
        ...doc.body.matchAll(
          /^\x60{3}[^\n]*\n[\s\S]*?^\x60{3}|^(#{1,6}|={1,6})#?[ \t]+(.+)$/gm,
        ),
      ].filter((h) => h[1]);
      heads.forEach((h, i) => {
        let end = i + 1;
        while (end < heads.length && heads[end][1].length > h[1].length) end++;
        const name = h[2].replace(/\s+#?=+$/, "").trim();
        map.set(
          name,
          map.has(name)
            ? null
            : doc.body.slice(h.index, heads[end]?.index).trimEnd(),
        );
      });
      cache.set(doc, map);
    }
    // Resolve per occurrence, keeping the cached heading independent of template values.
    const args = new Map<string, string>(
      params.map((part) => [
        part.split("=")[0],
        part.slice(part.indexOf("=") + 1),
      ]),
    );
    const section = doc ? cache.get(doc)!.get(match[2]) : null;
    result.push({
      index: match.index,
      raw: match[0],
      body:
        section?.replace(
          /@([^@=\n]+)(?:=([^@\n]*))?@/g,
          (_, key: string, fallback: string) => args.get(key) ?? fallback ?? "",
        ) ?? null,
    });
  }
  return result;
}
