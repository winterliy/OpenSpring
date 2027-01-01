// Reproduce the pre-change dataset search + comparator using the same input.
// Count source cell reads, not DOM operations or elapsed time.
import assert from "node:assert/strict";
import { number, projection } from "./model.ts";
let reads = 0;
const rows = Array.from(
  { length: 1000 },
  (_, i) =>
    new Proxy(["작업 " + i, String(1 + ((i * 13) % 57))], {
      get(row, k) {
        if (k === "0" || k === "1") reads++;
        return row[k];
      },
    }),
);
const ids = rows.map((_, i) => i);
const before = (query) =>
  ids
    .filter((i) =>
      rows[i][0].toLowerCase().includes(query.trim().toLowerCase()),
    )
    .sort(
      (i, j) =>
        number(rows[i][1]) - number(rows[j][1]) ||
        rows[i][1].localeCompare(rows[j][1], "ko", { numeric: true }),
    );
const project = projection(rows);
const after = (query) =>
  project({ field: 0, value: null, query, sort: 1, dir: 1 });
const run = (method) => ["작업", "작업 1", "작업 12", "작업"].map(method);
const expected = run(before);
const baseline = reads;
reads = 0;
assert.deepEqual(run(after), expected);
const optimized = reads;
reads = 0;
assert.deepEqual(run(after), expected);
assert.equal(reads, 0);
assert(optimized < baseline);
console.log({ baseline, optimized, repeat: reads });
