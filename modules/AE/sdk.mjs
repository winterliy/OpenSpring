export const version = "1.0.0";
const fields = "title,revision,edited_at";
function fail(code, status) {
  throw Object.assign(new Error(code), { code, status });
}

// baseUrl is the project origin. Only public, anonymous requests are supported.
export function createClient(options) {
  if (!options || typeof options !== "object" || Array.isArray(options)) fail("INVALID_ARGUMENT");
  const { baseUrl, publicKey, fetch: send = globalThis.fetch } = options;
  if (typeof send !== "function" || (typeof baseUrl !== "string" && !(baseUrl instanceof URL))) {
    fail("INVALID_ARGUMENT");
  }
  let origin;
  try { origin = new URL(baseUrl); } catch { fail("INVALID_ARGUMENT"); }
  if (origin.protocol !== "https:" || origin.username || origin.password ||
      (publicKey !== undefined && (typeof publicKey !== "string" || !/^sb_publishable_[\w-]+$/.test(publicKey)))) {
    fail("INVALID_ARGUMENT");
  }
  const pending = new Map();
  const calls = [];
  async function read(params) {
    const url = new URL("/rest/v1/wiki_current", origin);
    url.search = new URLSearchParams(params);
    const key = url.href;
    if (pending.has(key)) return pending.get(key);
    const now = Date.now();
    while (calls.length && calls[0] <= now - 60000) calls.shift();
    if (calls.length >= 60) fail("RATE_LIMIT");
    calls.push(now);
    // Bound the complete request, including a stalled response body or custom fetch.
    const controller = new AbortController();
    const { signal } = controller;
    let timer;
    const timeout = new Promise((_, reject) => {
      timer = setTimeout(() => {
        controller.abort();
        reject(Object.assign(new Error("NETWORK_ERROR"), { code: "NETWORK_ERROR" }));
      }, 8000);
    });
    const request = Promise.race([timeout, (async () => {
      let response;
      try {
        response = await send(key, {
          method: "GET", credentials: "omit", redirect: "error",
          referrerPolicy: "no-referrer", cache: "no-store",
          signal,
          headers: publicKey ? { apikey: publicKey } : {},
        });
      } catch {
        fail("NETWORK_ERROR");
      }
      if (typeof response?.ok !== "boolean") fail("INVALID_RESPONSE");
      if (!response.ok) fail(response.status === 429 ? "RATE_LIMIT" : "HTTP_ERROR", response.status);
      let rows;
      if (typeof response.json !== "function") fail("INVALID_RESPONSE");
      try { rows = await response.json(); } catch (error) {
        if (signal.aborted || ["TimeoutError", "AbortError", "TypeError"].includes(error?.name)) {
          fail("NETWORK_ERROR");
        }
        fail("INVALID_RESPONSE");
      }
      if (!Array.isArray(rows) || rows.length > params.limit) fail("INVALID_RESPONSE");
      const keys = params.select.split(",");
      return Object.freeze(rows.map(row => {
        if (typeof row?.title !== "string" || !row.title.trim() ||
            !Number.isSafeInteger(row.revision) || row.revision < 1 ||
            typeof row.edited_at !== "string" || !Number.isFinite(Date.parse(row.edited_at)) ||
            (params.title && (typeof row.source !== "string" || params.title !== "eq." + row.title))) {
          fail("INVALID_RESPONSE");
        }
        return Object.freeze(Object.fromEntries(keys.map(k => [k, row[k]])));
      }));
    })()]);
    pending.set(key, request);
    try { return await request; } finally { clearTimeout(timer); pending.delete(key); }
  }

  return {
    async list(options = {}) {
      if (!options || typeof options !== "object" || Array.isArray(options)) fail("INVALID_ARGUMENT");
      const { limit = 20, offset = 0 } = options;
      if (!Number.isInteger(limit) || limit < 1 || limit > 50 ||
          !Number.isSafeInteger(offset) || offset < 0) fail("INVALID_ARGUMENT");
      return read({ select: fields, order: "title.asc", limit, offset });
    },
    async get(title) {
      if (typeof title !== "string" || !title.trim() || title.includes("\0")) fail("INVALID_ARGUMENT");
      const rows = await read({ select: fields + ",source", title: "eq." + title, limit: 1 });
      return rows[0] ?? null;
    },
  };
}
