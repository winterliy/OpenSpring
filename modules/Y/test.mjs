import { strict as assert } from "node:assert";
import { mkdtemp, mkdir, readFile, writeFile, rm } from "node:fs/promises";
import { runInNewContext } from "node:vm";
import { packageShell } from "./package.mjs";
const temp = await mkdtemp("modules/Y/.test-");
try {
  const html = await readFile("index.html", "utf8");
  assert.match(html, /role="status" aria-atomic="true"/);
  assert.match(html, /event.preventDefault\(\)/);
  const css = await readFile("style.css", "utf8");
  assert.match(css, /forced-colors: active/);
  assert.match(css, /outline: 3px solid Highlight/);
  const entry = "assets/index-aBc123_4.js";
  for (const folder of ["assets", "brand"]) await mkdir(temp + "/" + folder);
  await writeFile(temp + "/index.html", html.replace("/main.ts", "./" + entry));
  await writeFile(temp + "/" + entry, "test");
  await writeFile(temp + "/brand/openspring-icon.svg", "<svg/>");
  await packageShell(temp);
  const worker = await readFile(temp + "/openspring-sw.js", "utf8");
  await packageShell(temp);
  assert.equal(await readFile(temp + "/openspring-sw.js", "utf8"), worker);
  const base = "https://local.invalid/OpenSpring/";
  const listeners = {},
    stored = new Set(),
    removed = [];
  let network = 0;
  const cache = {
    addAll: async (rs) =>
      rs.forEach((r) => {
        assert.equal(r.credentials, "omit");
        stored.add(r.url);
      }),
    match: async (url) => (stored.has(url) ? url : null),
  };
  const prefix = "openspring-shell:" + base + ":";
  runInNewContext(worker, {
    URL,
    Request,
    self: {
      registration: { scope: base },
      addEventListener: (type, cb) => (listeners[type] = cb),
    },
    caches: {
      open: async () => cache,
      keys: async () => ["private", prefix + "old"],
      delete: async (k) => removed.push(k),
    },
    fetch: async () => {
      network++;
      throw Error("offline");
    },
  });
  for (const phase of ["install", "activate"]) {
    let done;
    listeners[phase]({ waitUntil: (p) => (done = p) });
    await done;
  }
  assert.deepEqual(removed, [prefix + "old"]);
  assert.equal(stored.size, 6);
  for (const n of [192, 512]) {
    const png = await readFile(temp + "/openspring-" + n + ".png");
    assert.equal(png.readUInt32BE(16), n);
    assert.equal(png.readUInt32BE(20), n);
  }
  async function get(path, mode = "cors", headers = {}, method = "GET") {
    let answer;
    listeners.fetch({
      request: {
        url: new URL(path, base).href,
        method,
        mode,
        headers: new Headers(headers),
      },
      respondWith: (p) => (answer = p),
    });
    return answer;
  }
  const bytes = Buffer.byteLength(await readFile(temp + "/" + entry));
  let before = 0;
  const uncached = async () => {
    before += bytes;
    return base + entry;
  };
  for (let i = 0; i < 10; i++) assert.equal(await uncached(), base + entry);
  for (let i = 0; i < 10; i++) assert.equal(await get(entry), base + entry);
  assert.equal(before, 40);
  console.log(
    "Synthetic 4-byte file, uncached vs warm bytes:",
    before,
    network * bytes,
  );
  assert.equal(network, 0);
  for (const path of [
    "?code=auth",
    "?q=secret",
    "https://other.invalid/data",
    "api/me",
    "web-index.json",
    entry + "?q=1",
  ])
    assert.equal(await get(path, "navigate"), undefined);
  assert.equal(await get(entry, "cors", { Authorization: "test" }), undefined);
  assert.equal(await get(entry, "cors", {}, "POST"), undefined);
  assert.equal(await get("./", "navigate"), base + "index.html");
  assert.equal(network, 1);
  console.log(
    "Y static checks and offline shell simulation passed. Warm entry hits 10, network 0.",
  );
} finally {
  await rm(temp, { recursive: true, force: true });
}
