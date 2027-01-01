// Draft Supabase Edge Function entry point for naver-search. Keep JWT verification enabled.
// Server secrets only. Deploy after naver.sql. Failed upstream calls also consume quota.
export async function handle(req: Request, env: (name: string) => string | undefined) {
  const origin = env("OPENSPRING_ORIGIN");
  if (!origin || origin === "*" || req.headers.get("origin") !== origin)
    return new Response(null, { status: 403 });

  const headers = {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Headers": "authorization, apikey, x-client-info, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Cache-Control": "no-store",
    Vary: "Origin",
  };
  const fail = (status: number) => Response.json({ status }, { headers, status });
  if (req.method === "OPTIONS") return new Response(null, { headers, status: 204 });
  if (req.method !== "POST") return fail(405);
  const authorization = req.headers.get("authorization");
  if (!authorization || !/^Bearer \S+$/i.test(authorization)) return fail(401);
  const endpoint = env("SUPABASE_URL"), apikey = env("SUPABASE_ANON_KEY");
  const client = env("NAVER_CLIENT_ID"), secret = env("NAVER_CLIENT_SECRET");
  if (!endpoint || !apikey || !client || !secret) return fail(503);
  if (Number(req.headers.get("content-length")) > 2048) return fail(413);
  const body = await req.json().catch(() => null);
  const q = typeof body?.q === "string" ? body.q.trim() : "";
  const page = body?.page ?? 1;
  if (!q || q.length > 100 || /@|\d[\d -]{7,}\d|https?:\/\//i.test(q) ||
      !Number.isInteger(page) || page < 1 || page > 100) return fail(400);

  try {
    // PostgREST authenticates the caller JWT. The RPC checks portal membership and
    // consumes one daily slot atomically, before any request to Naver.
    const quota = await fetch(endpoint + "/rest/v1/rpc/take_naver_call", {
      method: "POST", headers: { authorization, apikey, "Content-Type": "application/json" },
      body: "{}", signal: AbortSignal.timeout(4000), redirect: "error",
    });
    if (!quota.ok) return fail([401, 403].includes(quota.status) ? quota.status : 503);
    const allowed = await quota.json();
    if (allowed !== true) return fail(allowed === false ? 429 : 503);

    const start = (page - 1) * 10 + 1;
    const params = new URLSearchParams({ query: q, display: "10", start: String(start) });
    const response = await fetch("https://openapi.naver.com/v1/search/webkr.json?" + params, {
      headers: { "X-Naver-Client-Id": client, "X-Naver-Client-Secret": secret },
      signal: AbortSignal.timeout(8000), redirect: "error",
    });
    if (!response.ok) return fail(response.status === 429 ? 429 : 503);
    const data = await response.json();
    if (!Array.isArray(data?.items)) return fail(503);
    const seen = new Set<string>();
    const items = [];
    const plain = (value: unknown) => typeof value === "string" ? value.replace(/<[^>]*>/g, "") : "";
    for (const item of data.items.slice(0, 10)) {
      if (typeof item?.link !== "string" || !URL.canParse(item.link)) continue;
      const url = new URL(item.link);
      if (url.protocol !== "https:" || url.username || url.password) continue;
      url.hash = "";
      if (seen.has(url.href)) continue;
      seen.add(url.href);
      items.push({ link: url.href, title: plain(item.title), description: plain(item.description) });
    }
    const hasNext = page < 100 && data.items.length === 10 && data.total >= start + 10;
    return Response.json({ items, hasNext }, { headers });
  } catch {
    return fail(503);
  }
}

const runtime = (globalThis as typeof globalThis & {
  Deno?: {
    serve(fn: (req: Request) => Promise<Response>): unknown;
    env: { get(key: string): string | undefined };
  };
}).Deno;
if (runtime) runtime.serve(req => handle(req, key => runtime.env.get(key)));
