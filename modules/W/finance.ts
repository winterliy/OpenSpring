// Opt in only after redistribution rights are confirmed:
// <meta name="openspring-finance" content="./finance.json">
// { "stocks": [{ "title": "...", "value": "...", "source": "https://...", "asOf": "YYYY-MM-DD", "terms":"https://.../terms", "redistribution":true, "reviewedAt":"YYYY-MM-DD", "validUntil":"YYYY-MM-DD" }], "bank": [], "realty": [] }
type Row = {
  terms: string;
  redistribution: true;
  reviewedAt: string;
  validUntil: string;
  title: string;
  value: string;
  source: string;
  asOf: string;
};
export type Quote = Row & { sourceOrigin: string };
function dayValid(day: string) {
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(day) &&
    Number.isFinite(Date.parse(day)) &&
    new Date(day).toISOString().slice(0, 10) === day
  );
}
type Snapshot = Record<string, unknown>;
let cache:
  { url: string; expires: number; response: Promise<Snapshot> } | undefined;

function validItem(item: unknown): item is Row {
  if (!item || typeof item !== "object") return false;
  const {
    title,
    value,
    source,
    asOf,
    terms,
    reviewedAt,
    validUntil,
    redistribution,
  } = item as Row;
  const today = new Date().toISOString().slice(0, 10);
  if (
    ![title, value, source, asOf, terms, reviewedAt, validUntil].every(
      (v) => typeof v === "string" && v.trim() && v === v.trim(),
    )
  )
    return false;
  if (
    redistribution !== true ||
    !dayValid(reviewedAt) ||
    !dayValid(validUntil) ||
    reviewedAt > today ||
    validUntil < today ||
    terms.length > 2048
  )
    return false;
  if (title.length > 160 || value.length > 160 || source.length > 2048)
    return false;
  if (
    !/^\d{4}-\d\d-\d\d(?:T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,3})?)?(?:Z|[+-]\d\d:\d\d))?$/.test(
      asOf,
    )
  )
    return false;
  const day = asOf.slice(0, 10);
  if (
    !Number.isFinite(Date.parse(asOf)) ||
    !Number.isFinite(Date.parse(day)) ||
    new Date(day).toISOString().slice(0, 10) !== day
  )
    return false;
  try {
    const policy = new URL(terms);
    const url = new URL(source);
    if (
      !/^https:\/\//i.test(terms) ||
      policy.username ||
      policy.password ||
      policy.origin !== url.origin
    )
      return false;
    return (
      /^https:\/\//i.test(source) &&
      url.protocol === "https:" &&
      !url.username &&
      !url.password
    );
  } catch {
    return false;
  }
}

async function snapshot(url: string): Promise<Snapshot> {
  const result = await fetch(url, {
    credentials: "omit",
    mode: "same-origin",
    redirect: "error",
    referrerPolicy: "no-referrer",
    signal: AbortSignal.timeout(6000),
  });
  if (!result.ok || Number(result.headers.get("content-length")) > 1_000_000)
    return {};
  const text = await result.text();
  if (text.length > 1_000_000) return {};
  const data = JSON.parse(text);
  return data && typeof data === "object" && !Array.isArray(data) ? data : {};
}

export async function loadFinance(mode: string): Promise<Quote[]> {
  if (
    !["stocks", "bank", "realty"].includes(mode) ||
    typeof document === "undefined"
  )
    return [];
  const setting = document.head
    .querySelector<HTMLMetaElement>('meta[name="openspring-finance"]')
    ?.content.trim();
  if (!setting) return [];
  try {
    const url = new URL(setting, location.href);
    if (
      url.origin !== location.origin ||
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      url.search ||
      url.hash ||
      !url.pathname.endsWith(".json")
    )
      return [];
    if (!cache || cache.url !== url.href || Date.now() >= cache.expires) {
      cache = {
        url: url.href,
        expires: Date.now() + 60000,
        response: snapshot(url.href).catch(() => ({})),
      };
    }
    const rows = (await cache.response)[mode];
    return Array.isArray(rows)
      ? rows
          .slice(0, 100)
          .filter(validItem)
          .map(
            ({
              title,
              value,
              source,
              asOf,
              terms,
              reviewedAt,
              validUntil,
              redistribution,
            }) => ({
              terms,
              reviewedAt,
              validUntil,
              redistribution,
              sourceOrigin: new URL(source).origin,
              title,
              value,
              source,
              asOf,
            }),
          )
      : [];
  } catch {
    return [];
  }
}
