type Kind = "news" | "image";
type Results = { items: { title: string; url: string }[]; more: boolean };
const pending = new Map<string, Promise<Results>>();
const limit = 10;

async function lookup(endpoint: URL, images: boolean): Promise<Results> {
  const response = await fetch(endpoint.href, {
    signal: AbortSignal.timeout(9000),
    credentials: "omit",
    referrerPolicy: "no-referrer",
    redirect: "error",
  });
  if (!response.ok) throw Error("Search " + response.status);
  const data = await response.json();
  if (data?.error || !Array.isArray(data?.query?.search))
    throw Error("Invalid search response");
  const items: Results["items"] = [];
  const seen = new Set<string>();
  for (const hit of data.query.search) {
    if (hit?.ns !== (images ? 6 : 0) || typeof hit.title !== "string") continue;
    const title = hit.title.trim().normalize("NFC").replace(/_/g, " ");
    if (!title || seen.has(title)) continue;
    seen.add(title);
    // Use the original file page for attribution, never preload third-party images.
    const url = endpoint.origin + "/wiki/" + encodeURIComponent(title.replace(/ /g, "_"));
    items.push({ title, url });
  }
  return { items, more: Number.isSafeInteger(data.continue?.sroffset) };
}

export async function discover(kind: Kind, q: string, page: number): Promise<Results> {
  const term = q.trim();
  if (!term || term.length > 100 || /@|\d[\d -]{7,}\d|https?:\/\//i.test(term))
    throw Error("외부 검색에 사용할 수 없는 검색어입니다.");
  if (!Number.isSafeInteger(page) || page < 1 || !Number.isSafeInteger(page * limit))
    throw RangeError("Invalid search page");
  const images = kind === "image";
  const endpoint = new URL(images
    ? "https://commons.wikimedia.org/w/api.php"
    : "https://ko.wikinews.org/w/api.php");
  endpoint.search = new URLSearchParams({
    action: "query", list: "search", format: "json", origin: "*",
    srnamespace: images ? "6" : "0",
    srsearch: images ? term + " filetype:bitmap" : term,
    srlimit: String(limit), sroffset: String((page - 1) * limit),
    srprop: "", srinfo: "",
  }).toString();
  const key = endpoint.href;
  const current = pending.get(key);
  if (current) return current;
  const result = lookup(endpoint, images).finally(() => pending.delete(key));
  pending.set(key, result);
  return result;
}
