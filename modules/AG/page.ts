import { refineWebHits } from "./rank.mjs";

type Row = { title: string; url: string; summary: string };
const normalize = (s: string) => s.normalize("NFC").toLowerCase();
const compact = (s: string) => s.replace(/\s+/g, "");

// Keep only the last matched query per immutable index snapshot.
// Pass a new array when refreshing the index. No persistence or remote requests.
export function createWebPager() {
  const snapshots = new WeakMap<
    readonly Row[],
    { query: string; hits: Row[] }
  >();
  return function page(
    rows: readonly Row[],
    raw: string,
    offset: number,
    limit: number,
  ) {
    if (
      !Number.isSafeInteger(offset) ||
      offset < 0 ||
      !Number.isSafeInteger(limit) ||
      limit <= 0
    )
      return [];
    const query = normalize(raw).trim().replace(/\s+/g, " ");
    if (!query) return [];
    let entry = snapshots.get(rows);
    if (entry?.query !== query) {
      const terms = [...new Set(query.split(" "))];
      const phrase = compact(query);
      const titleHits: Row[] = [],
        other: Row[] = [];
      for (const row of rows) {
        if (
          typeof row?.url !== "string" ||
          !row.url.startsWith("https://") ||
          typeof row.title !== "string" ||
          typeof row.summary !== "string"
        )
          continue;
        const title = normalize(row.title);
        const all = title + " " + normalize(row.summary + " " + row.url);
        if (!terms.every((term) => all.includes(term))) continue;
        (compact(title).includes(phrase) ? titleHits : other).push(row);
      }
      entry = { query, hits: refineWebHits(titleHits.concat(other), query) };
      snapshots.set(rows, entry);
    }
    return entry.hits.slice(offset, offset + limit);
  };
}
export const webPage = createWebPager();
