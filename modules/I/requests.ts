function lifetime(headers: Headers) {
  const policy = headers.get("cache-control") || "";
  if (/no-store|no-cache|private/i.test(policy)) return 0;
  const age = Math.max(0, Number(headers.get("age") || 0)) * 1000;
  const limit = policy.match(/(?:^|,)\s*max-age\s*=\s*"?(\d+)"?/i);
  if (limit) return Math.min(30_000, Number(limit[1]) * 1000 - age);
  const expires = headers.get("expires");
  if (expires !== null)
    return Math.min(30_000, Date.parse(expires) - Date.now());
  return 30_000;
}

// Share public JSON reads only. Keep sessions, private RPCs and rejected responses out.
export function publicSearchJSON(fetcher: typeof fetch = fetch) {
  const pending = new Map<string, Promise<unknown>>();
  const recent = new Map<
    string,
    { value: unknown; expires: number; timer?: number }
  >();
  function forget(path: string) {
    const entry = recent.get(path);
    if (entry?.timer !== undefined) window.clearTimeout(entry.timer);
    recent.delete(path);
  }
  return async (path: string, retry = false) => {
    const active = pending.get(path);
    if (active) return active;
    const cached = recent.get(path);
    if (!retry && cached && cached.expires > Date.now()) {
      recent.delete(path);
      recent.set(path, cached);
      return cached.value;
    }
    forget(path);
    const task = fetcher(path, {
      signal: AbortSignal.timeout(9000),
      credentials: "omit",
      referrerPolicy: "no-referrer",
      cache: retry ? "no-cache" : "default",
    })
      .then(async (response) => {
        if (!response.ok) throw Error();
        const expires = Date.now() + lifetime(response.headers);
        // Measure decoded bytes even for compressed or chunked responses.
        const bytes = await response.arrayBuffer();
        const value: unknown = JSON.parse(new TextDecoder().decode(bytes));
        const ttl = expires - Date.now();
        if (ttl > 0 && bytes.byteLength <= 1024 * 1024) {
          if (recent.size >= 12) forget(recent.keys().next().value!);
          const timer =
            typeof window === "undefined"
              ? undefined
              : window.setTimeout(() => recent.delete(path), ttl);
          recent.set(path, { value, expires, timer });
        }
        return value;
      })
      .finally(() => pending.delete(path));
    pending.set(path, task);
    return task;
  };
}
