// Isolated in-memory CLI run. No network or disk writes.
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import timers from "node:timers/promises";
import { syncBuiltinESMExports } from "node:module";
const cache = {};
fs.readFile = async (k) =>
  cache[k] || (k === "public/web-index.json" ? "[]" : "{}");
fs.mkdir = async () => {};
fs.writeFile = async (k, v) => {
  cache[k] = v;
};
timers.setTimeout = async () => {};
syncBuiltinESMExports();
let requests, bytes, github;
global.fetch = async (u, { headers }) => {
  requests++;
  if (u.includes("github")) github++;
  if (headers["if-none-match"] === '"A"')
    return new Response(null, { status: 304 });
  let b = u.endsWith("robots.txt")
    ? "User-agent: *\nAllow: /"
    : "<title>Title</title><main>" + "a".repeat(10000) + "</main>";
  bytes += Buffer.byteLength(b);
  return new Response(b, {
    headers: { "content-type": "text/html", etag: '"A"' },
  });
};
console.log = () => {};
for (const phase of ["cold", "warm", "restore"]) {
  requests = bytes = github = 0;
  if (phase === "restore") process.argv.push("--restore");
  await import("../../scripts/crawl.mjs?" + phase);
  console.error({ phase, requests, bytes, github });
  assert.equal(github, 0);
  if (phase === "warm") assert.ok(bytes < 1000);
  if (phase === "restore") assert.equal(requests, 0);
  assert.equal(JSON.parse(cache["public/web-index.json"]).length, 10);
}
