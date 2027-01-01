import assert from "node:assert/strict";
import { merge, saveEdits, changes } from "../../merge-core.ts";
const t = "\n".repeat(150000);
assert.equal(
  merge("a", t + "a", t + "a")
    .flat()
    .join("\n"),
  t + "a",
);
assert.ok(merge("a", t + "a", "b\na").some((c) => !Array.isArray(c)));
const base = { revision: 1, source: "a\nb\n" + "가".repeat(10000) };
const mine = base.source.replace("a", "A");
let row = base,
  reads = 0,
  writes = 0;
const io = {
  latest: async () => {
    reads++;
    return row;
  },
  valid: () => true,
  reconcile: async (...args) => {
    const chunks = merge(...args);
    return chunks.every(Array.isArray) ? chunks.flat().join("\n") : null;
  },
  write: async (expected, edits) => {
    writes++;
    if (row.revision !== expected) return "stale";
    const lines = row.source.split("\n");
    for (const h of edits.toReversed())
      lines.splice(h.start, h.end - h.start, ...h.lines);
    row = { revision: expected + 1, source: lines.join("\n") };
    return "saved";
  },
};
assert.equal(await saveEdits(base, mine, io), "saved");
assert.equal(reads, 0);
assert.equal(row.source, mine);
const bytes = (x) => Buffer.byteLength(JSON.stringify(x));
const patch = bytes(changes(base.source, mine));
console.log(
  "unchanged revision: reads 1 ->",
  reads,
  "response source bytes",
  bytes(base),
  "-> 0; patch bytes",
  patch,
);
assert.equal(await saveEdits(base, base.source.replace("b", "B"), io), "saved");
assert.equal(row.source, mine.replace("b", "B"));
assert.equal(reads, 1);
assert.equal(await saveEdits(base, mine.replace("A", "C"), io), "cancelled");
assert.equal(row.revision, 3);
assert.equal(
  await saveEdits(base, mine.replace("A", "C"), {
    ...io,
    reconcile: async () => row.source.replace("A", "C"),
  }),
  "saved",
);
assert.equal(row.source, mine.replace("b", "B").replace("A", "C"));
const before = writes;
assert.equal(await saveEdits(base, base.source, io), "unchanged");
assert.equal(
  await saveEdits(base, mine, { ...io, valid: () => false }),
  "cancelled",
);
assert.equal(writes, before);
await assert.rejects(
  saveEdits(base, mine, {
    ...io,
    write: async () => {
      throw Error("ACL");
    },
  }),
  /ACL/,
);
console.log("mock revision store OK");
