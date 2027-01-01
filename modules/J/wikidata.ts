// Wikidata P856 (official site) and P1651 (YouTube video ID).
// No external requests until the user explicitly selects the provider.
import type { ResultPage } from "./providers";

type Entity = {
  labels?: Record<string, { value?: string }>;
  claims?: Record<
    string,
    { rank: string; mainsnak?: { datavalue?: { value?: unknown } } }[]
  >;
};
const perPage = 5;
async function api(params: Record<string, string>) {
  const search = new URLSearchParams({
    format: "json",
    origin: "*",
    ...params,
  });
  const response = await fetch("https://www.wikidata.org/w/api.php?" + search, {
    credentials: "omit",
    referrerPolicy: "no-referrer",
    signal: AbortSignal.timeout(10000),
    redirect: "error",
    headers: {
      "Api-User-Agent":
        "OpenSpring/1.0 (https://winterliy.github.io/OpenSpring/)",
    },
  });
  if (!response.ok) throw Error("Wikidata " + response.status);
  const result = await response.json();
  if (!result || result.error) throw Error("Wikidata 응답 오류");
  return result;
}

function destination(raw: unknown, video: boolean) {
  if (typeof raw !== "string") return;
  if (video)
    return /^[\w-]{11}$/.test(raw)
      ? new URL("https://www.youtube.com/watch?v=" + raw)
      : undefined;
  try {
    const address = new URL(raw);
    if (
      !["http:", "https:"].includes(address.protocol) ||
      address.username ||
      address.password ||
      address.port
    )
      return;
    // Use HTTPS even for legacy http:// records. Do not fall back to cleartext.
    address.protocol = "https:";
    address.hash = "";
    return address;
  } catch {
    return;
  }
}

export function wikidataPages(term: string, video = false) {
  const property = video ? "P1651" : "P856";
  const cache = new Map<number, Promise<ResultPage>>();
  async function load(page: number): Promise<ResultPage> {
    const q = term.trim();
    if (
      !q ||
      q.length > 100 ||
      /@|\d[\d -]{7,}\d|https?:\/\//i.test(q) ||
      !Number.isSafeInteger(page) ||
      page < 1 ||
      page > 200
    )
      throw Error("검색어 확인");
    const data = await api({
      action: "query",
      list: "search",
      srsearch: q + " haswbstatement:" + property,
      srlimit: String(perPage),
      srprop: "size",
      sroffset: String((page - 1) * perPage),
      uselang: "ko",
    });
    if (!Array.isArray(data.query?.search)) throw Error("검색 응답 오류");
    const ids: string[] = data.query.search
      .slice(0, perPage)
      .map((hit: { title: string }) => hit?.title)
      .filter(
        (id: unknown) => typeof id === "string" && /^Q[1-9]\d*$/.test(id),
      );
    const more = page < 200 && data.continue?.sroffset === page * perPage;
    if (!ids.length) return { items: [], more };
    const { entities } = await api({
      action: "wbgetentities",
      ids: ids.join("|"),
      props: "labels|claims",
      languages: "ko|en",
    });
    if (!entities || typeof entities !== "object")
      throw Error("항목 응답 오류");
    const items: ResultPage["items"] = [];
    const seen = new Set<string>();
    for (const id of ids) {
      const entity: Entity = entities[id];
      const title =
        entity?.labels?.ko?.value || entity?.labels?.en?.value || id;
      const claims = entity?.claims?.[property];
      if (!Array.isArray(claims)) continue;
      for (const claim of claims) {
        if (claim?.rank === "deprecated") continue;
        const address = destination(claim?.mainsnak?.datavalue?.value, video);
        if (!address || seen.has(address.href)) continue;
        seen.add(address.href);
        items.push({
          title: title + " · " + (video ? "YouTube" : address.hostname),
          url: address.href,
          entity: id,
        });
        break;
      }
    }
    return { items, more };
  }
  return (page: number) => {
    const existing = cache.get(page);
    if (existing) return existing;
    const result = load(page).catch((error) => {
      cache.delete(page);
      throw error;
    });
    cache.set(page, result);
    return result;
  };
}
