// Synthetic baseline: fetch once to count, then again to read all rows.
import assert from "node:assert/strict";
import { snapshot } from "./recovery.mjs";
import { drill } from "./drill.mjs";

const data = JSON.stringify({
  wiki_current: Array.from({ length: 1000 }, (_, i) => ({
    title: "문서 " + i,
    revision: i + 1,
    source: "문서 본문 " + i + "\n" + "반복되는 공개 문구입니다. ".repeat(12),
  })),
});
let reads = 0;
const read = () => {
  reads++;
  return JSON.parse(data);
};
const expectedCount = read().wiki_current.length;
const raw = JSON.stringify(read());
const baseline = { reads, bytes: Buffer.byteLength(raw) };
reads = 0;
const tables = read();
const archive = snapshot(tables);
const result = drill(tables, archive);
assert.equal(result.ok, true);
assert.equal(result.counts.wiki_current.actual, expectedCount);
const optimized = { reads, bytes: Buffer.byteLength(archive) };
assert.ok(optimized.reads < baseline.reads && optimized.bytes < baseline.bytes);
console.log(JSON.stringify({ expectedCount, baseline, optimized }));
