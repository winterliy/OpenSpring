type Hit = {
  key: string;
  title: string;
  author_name?: string[];
  first_publish_year?: number;
};
type Results = { docs: Hit[] };

function parseResults(data: unknown): Results {
  if (!data || typeof data !== "object" || !("docs" in data) || !Array.isArray(data.docs))
    throw Error("도서 응답 오류");
  const unique = new Map<string, Hit>();
  for (const row of data.docs) {
    if (
      typeof row?.key !== "string" ||
      !/^\/works\/OL\d{1,20}W$/.test(row.key) ||
      unique.has(row.key) ||
      typeof row.title !== "string"
    ) continue;
    const title = row.title.trim().normalize("NFC");
    if (!title || title.length > 500) continue;
    const names = new Set<string>();
    if (Array.isArray(row.author_name)) {
      for (const author of row.author_name) {
        if (typeof author === "string" && author.trim())
          names.add(author.trim().slice(0, 300));
        if (names.size === 12) break;
      }
    }
    const year = row.first_publish_year;
    unique.set(row.key, {
      key: row.key, title, author_name: [...names],
      first_publish_year: Number.isInteger(year) && year > 0 && year <= 9999 ? year : undefined,
    });
    if (unique.size === 12) break;
  }
  return { docs: [...unique.values()] };
}

// Keep only public metadata in memory and return isolated copies to each view.
export function createBookSearch(request: typeof fetch = fetch, now = Date.now) {
  const cache = new Map<string, { until: number; result: Results }>();
  const pending = new Map<string, Promise<Results>>();

  async function load(q: string, key: string) {
    const url = "https://openlibrary.org/search.json?limit=12&fields=key,title,author_name,first_publish_year&q=" + encodeURIComponent(q);
    const response = await request(url, {
      credentials: "omit", referrerPolicy: "no-referrer", signal: AbortSignal.timeout(9000),
    });
    if (!response.ok) throw Error("도서 검색 실패");
    const data = await response.json();
    const result = parseResults(data);
    // An entirely malformed page should not poison the empty-results cache.
    if (result.docs.length || !data.docs.length) {
      const time = now();
      for (const [k, item] of cache) if (item.until <= time) cache.delete(k);
      if (cache.size >= 32) cache.delete(cache.keys().next().value!);
      cache.set(key, { until: time + 300000, result });
    }
    return result;
  }

  return async function search(term: string): Promise<Results> {
    const q = term.normalize("NFC").trim().replace(/\s+/g, " ");
    if (!q) return { docs: [] };
    if (q.length > 500) throw Error("검색어는 500자 이내로 입력하세요.");
    const key = q.toLowerCase();
    const hit = cache.get(key);
    if (hit && hit.until > now()) {
      cache.delete(key);
      cache.set(key, hit);
      return structuredClone(hit.result);
    }
    const running = pending.get(key);
    if (running) return structuredClone(await running);
    const task = load(q, key);
    pending.set(key, task);
    try {
      return structuredClone(await task);
    } finally {
      pending.delete(key);
    }
  };
}
export const searchBooks = createBookSearch();
