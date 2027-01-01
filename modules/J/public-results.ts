// Only public provider responses may be shared. Private RPCs and other paths stay with their caller.
const pending = new Map<string, Promise<unknown>>();

function distinct(rows: unknown[], identify: (row: any) => unknown) {
  const seen = new Set<string>();
  return rows.filter((row) => {
    const value = identify(row);
    if (value == null || value === "") return true;
    const key = String(value);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function publicResults(path: string): Promise<unknown> {
  const endpoint = new URL(path);
  const crossref =
    endpoint.origin === "https://api.crossref.org" &&
    endpoint.pathname === "/works";
  const bank =
    endpoint.origin === "https://api.worldbank.org" &&
    endpoint.pathname.startsWith("/v2/country/KOR/indicator/");
  if (!crossref && !bank) throw Error("Unsupported source");
  if (crossref)
    endpoint.searchParams.set("select", "DOI,title,container-title,published");
  endpoint.searchParams.sort();
  const id = endpoint.href;
  const existing = pending.get(id);
  if (existing) return existing;
  const result = fetch(id, {
    credentials: "omit",
    referrerPolicy: "no-referrer",
    signal: AbortSignal.timeout(9000),
    redirect: "error",
  })
    .then(async (res) => {
      if (!res.ok) throw Error("Search " + res.status);
      const data = await res.json();
      return normalizeResults(id, data, Infinity, () => {});
    })
    .finally(() => pending.delete(id));
  pending.set(id, result);
  return result;
}

// Apply after the shared readPublic cache and before rendering. Do not mutate cached responses.
export function normalizeResults(
  path: string,
  data: any,
  per: number,
  more: () => void,
) {
  if (path.startsWith("https://api.crossref.org/works?")) {
    const raw = data.message.items;
    if (raw.length > per) more();
    const items = distinct(raw.slice(0, per), (row) => row.DOI?.toLowerCase());
    return { ...data, message: { ...data.message, items } };
  }
  if (path.startsWith("https://api.worldbank.org/v2/country/KOR/indicator/")) {
    return [data[0], distinct(data[1], (row) => row.date)];
  }
  return data;
}
