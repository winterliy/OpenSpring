// Only build-selected public assets are persisted. Runtime responses never enter CacheStorage.
const base = self.registration.scope;
const prefix = "openspring-shell:" + base + ":";
const name = prefix + version;
const assets = new Set(files.map((path) => new URL(path, base).href));
const shell = new URL("index.html", base).href;

self.addEventListener("install", (event) => {
  // Fail installation atomically so a previous worker survives an incomplete update.
  event.waitUntil(
    caches.open(name).then((cache) =>
      cache.addAll(
        [...assets].map((url) => {
          if (!url.startsWith(base) || /[?#]/.test(url))
            throw Error("Invalid shell asset");
          return new Request(url, {
            credentials: "omit",
            referrerPolicy: "no-referrer",
            redirect: "error",
            cache: url.includes("/assets/") ? "force-cache" : "reload",
          });
        }),
      ),
    ),
  );
});

async function prune() {
  try {
    const keys = await caches.keys();
    await Promise.allSettled(
      keys
        .filter((key) => key.startsWith(prefix) && key !== name)
        .map((key) => caches.delete(key)),
    );
  } catch {
    // Restricted storage must not block activation. Retry on the next update.
  }
}
self.addEventListener("activate", (event) => event.waitUntil(prune()));

async function lookup(url) {
  try {
    const cache = await caches.open(name);
    return await cache.match(url);
  } catch {
    return undefined;
  }
}

async function navigate(req) {
  try {
    const response = await fetch(req);
    if (response.status >= 500) return (await lookup(shell)) || response;
    return response;
  } catch (error) {
    const cached = await lookup(shell);
    if (cached) return cached;
    throw error;
  }
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (
    req.method !== "GET" ||
    req.cache === "no-store" ||
    req.headers.has("authorization") ||
    req.headers.has("range") ||
    req.headers.has("apikey")
  )
    return;
  if (req.mode === "navigate") {
    if (req.url === base || req.url === shell) event.respondWith(navigate(req));
    return;
  }
  if (assets.has(req.url) && req.url !== shell) {
    event.respondWith(lookup(req.url).then((hit) => hit || fetch(req)));
  }
});
