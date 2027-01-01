// Run with Node 24. A virtual million-row index, mocked fetch and no external requests.
// --baseline reports the cost of uncached readers without requiring deduplication.
import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";
import { findTitles } from "../../bulk.ts";

const count = 1_000_000;
const size = 4096;
const title = (i) => "서울" + String(i).padStart(6, "0");
const blocks = [];
const files = new Map();
for (let start = 0; start < count; start += size) {
  const end = Math.min(start + size, count);
  const file = "wiki-" + start.toString(16) + ".txt";
  blocks.push([title(start), title(end - 1), file]);
  files.set("./web/" + file, () => Array.from({ length: end - start }, (_, i) => {
    const word = title(start + i);
    return word + "\t" + word;
  }).join("\n"));
}
files.set("./web/catalog.json", () => JSON.stringify({ wiki: { count, blocks } }));
const calls = new Map();
let bytes = 0;
let rejectOnce;
const original = globalThis.fetch;
globalThis.fetch = async (url) => {
  assert.ok(files.has(url), "Unexpected path " + url);
  if (rejectOnce === url) {
    rejectOnce = undefined;
    return new Response("", {status: 503});
  }
  const data = files.get(url)();
  bytes += Buffer.byteLength(data);
  calls.set(url, (calls.get(url) ?? 0) + 1);
  await delay(5);
  return new Response(data);
};
try {
  const page = async (skip) => {
    const rows = await findTitles("wiki", "서 울".normalize("NFD"), 10, skip);
    const expected = Array.from({ length: Math.min(10, count - skip) }, (_, i) => title(skip + i));
    assert.deepEqual(rows.map(r => r.title), expected);
  };
  const edge = size * 200;
  const start = performance.now();
  await Promise.all([page(edge - 5), page(edge - 5), page(edge + 5)]);
  const cold = performance.now();
  await page(edge - 5);
  await page(edge + 5);
  const warm = performance.now();
  await page(count - 4);
  await page(count);
  assert.deepEqual(await findTitles("wiki", "부산", 10), []);
  const requests = [...calls.values()].reduce((a, b) => a + b, 0);
  console.log(JSON.stringify({
    requests, bytes, distinct: calls.size, mockDelayMs: 5,
    concurrentMs: +(cold - start).toFixed(2), repeatMs: +(warm - cold).toFixed(2),
  }));
  assert.equal(calls.size, 4, "Only catalog and three relevant shards are needed");
  if (!process.argv.includes("--baseline")) {
    assert.equal(requests, 4, "Each shard should be requested once across concurrent and repeated queries");
  }

  // Probe a fresh block outside the benchmark. Failed reads must not poison retries.
  rejectOnce = "./web/" + blocks[0][2];
  await assert.rejects(page(0));
  assert.equal(rejectOnce, undefined);
  await page(0);
  console.log("Recovery after mocked 503 OK");
} finally {
  globalThis.fetch = original;
}
