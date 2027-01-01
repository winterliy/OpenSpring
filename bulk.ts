type Block = [string, string, string, number?];
type Group = { count: number; blocks: Block[] };
type Catalog = Record<"wiki" | "domains" | "mdn", Group>;
type SourceCounts = Record<string, { titles: number; bodies: number }>;
type Manifest = Catalog & { body?: Group; sources?: SourceCounts };
type Hit = { title: string; url: string };
export const bulkNames = {
  wiki: "한국어 위키백과 제목",
  domains: "도메인 · Majestic Million",
  mdn: "MDN 문서 제목",
  body: "수집 문서 본문",
};

async function read(file: string) {
  const res = await fetch("./web/" + file, {
    credentials: "omit",
    signal: AbortSignal.timeout(12000),
  });
  if (!res.ok) {
    // A stale tab may still point to a file retired by the next deployment.
    if (res.status === 404) pending = undefined;
    throw Error("index");
  }
  return res;
}
let pending: Promise<Manifest> | undefined;
function manifest(): Promise<Manifest> {
  return (pending ??= read("catalog.json")
    .then((r) => r.json())
    .catch((e) => {
      pending = undefined;
      throw e;
    }));
}
export async function catalog(): Promise<Catalog> {
  // The portal sums only title counts. Body postings are not additional titles.
  const { body, sources, ...titles } = await manifest();
  return titles;
}
export async function sourceCounts(): Promise<SourceCounts> {
  return (await manifest()).sources ?? {};
}

// Only completed shards participate in eviction. A concurrent page always
// shares the in-flight request, even when the completed cache is full.
const active = new Map<string, Promise<string[]>>();
const recent = new Map<string, string[]>();
function shard(path: string) {
  const hit = recent.get(path);
  if (hit) {
    recent.delete(path);
    recent.set(path, hit);
    return hit;
  }
  const running = active.get(path);
  if (running) return running;
  const load = read(path)
    .then((r) => r.text())
    .then((text) => {
      const rows = text.split("\n");
      if (recent.size >= 8) recent.delete(recent.keys().next().value!);
      recent.set(path, rows);
      return rows;
    })
    .finally(() => active.delete(path));
  active.set(path, load);
  return load;
}

function lowerBound<T>(items: T[], target: string, key: (item: T) => string) {
  let lo = 0;
  let hi = items.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (key(items[mid]) < target) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

async function* matching(
  group: Group,
  kind: keyof typeof bulkNames,
  prefix: string,
  skip: number,
) {
  const { blocks } = group;
  const exact = kind === "body";
  const start = lowerBound(blocks, prefix, (block) => block[1]);
  for (let i = start; i < blocks.length; i++) {
    const [lo, hi, path, size = 4096] = blocks[i];
    if (lo > prefix && (exact || !lo.startsWith(prefix))) break;
    if (!path.startsWith(kind + "-") || !/^[a-z]+-[0-9a-f]+\.txt$/.test(path))
      throw Error("invalid index path");
    const whole = exact
      ? lo === prefix && hi === prefix
      : lo.startsWith(prefix) && hi.startsWith(prefix);
    if (skip >= size && whole) {
      skip -= size;
      continue;
    }
    const lines = await shard(path);
    const needle = exact ? prefix + "\t" : prefix;
    for (let j = lowerBound(lines, needle, (s) => s); j < lines.length; j++) {
      if (!lines[j].startsWith(needle)) break;
      if (skip > 0) {
        skip--;
        continue;
      }
      const [, title, slug] = lines[j].split("\t");
      if (!title) continue;
      if (exact && !/^https:\/\//.test(slug)) continue;
      const url = exact
        ? slug
        : kind === "wiki"
          ? "https://ko.wikipedia.org/wiki/" + encodeURIComponent(title)
          : kind === "domains"
            ? "https://" + title + "/"
            : "https://developer.mozilla.org" + slug;
      yield { title: exact ? title : title.replaceAll("_", " "), url };
    }
  }
}

export async function findTitles(
  kind: keyof typeof bulkNames,
  q: string,
  limit: number,
  skip = 0,
): Promise<Hit[]> {
  const raw = q.normalize("NFC").toLowerCase();
  const prefix = raw.replace(/[\s_]+/g, "");
  if (!prefix || prefix.length > 255 || limit <= 0) return [];
  const terms =
    kind === "body"
      ? [...new Set(raw.match(/[\p{L}\p{N}]+/gu) ?? [])]
      : [prefix];
  if (!terms.length || terms.length > 30) return [];
  const group = (await manifest())[kind];
  if (!group || skip >= group.count) return [];
  const results: Hit[] = [];
  let common: Set<string> | undefined;
  for (const term of terms.slice(1)) {
    const urls = new Set<string>();
    for await (const hit of matching(group, kind, term, 0)) {
      if (!common || common.has(hit.url)) urls.add(hit.url);
    }
    if (!urls.size) return [];
    common = urls;
  }
  for await (const hit of matching(group, kind, terms[0], common ? 0 : skip)) {
    if (common) {
      if (!common.has(hit.url)) continue;
      if (skip > 0) {
        skip--;
        continue;
      }
    }
    results.push(hit);
    if (results.length >= limit) break;
  }
  return results;
}
