import assert from "node:assert/strict";
import { test } from "node:test";
import { merge, saveEdits } from "../../merge-core.ts";

const base = Object.freeze({ revision: 4, source: "a\nb\nc" });
const mine = "A\nb\nc";
function fixture(overrides = {}) {
  const writes = [];
  let reads = 0;
  const io = {
    valid: () => true,
    reconcile: async (...args) => {
      const parts = merge(...args);
      return parts.every(Array.isArray) ? parts.flat().join("\n") : null;
    },
    ...overrides,
    latest: async () => {
      reads++;
      if (overrides.latest) return overrides.latest();
      return {
        revision: 4 + reads,
        source: reads === 1 ? "a\nB\nc" : "a\nB\nC",
      };
    },
    write: async (expected, edits) => {
      writes.push([expected, edits]);
      return overrides.write ? overrides.write(expected, edits) : "stale";
    },
  };
  return { run: () => saveEdits(base, mine, io), writes, reads: () => reads };
}

test("two racing updates retain both remote changes and send only the local line", async () => {
  const checked = [];
  const f = fixture({
    valid: (source) => Boolean(checked.push(source)),
    write: (revision) => (revision === 6 ? "saved" : "stale"),
  });
  assert.equal(await f.run(), "saved");
  assert.deepEqual(checked, [mine, "A\nB\nc", "A\nB\nC"]);
  assert.deepEqual(
    f.writes,
    [4, 5, 6].map((n) => [n, [{ start: 0, end: 1, lines: ["A"] }]]),
  );
  assert.equal(f.reads(), 2);
});

test("persistent contention stops after three writes and two reads", async () => {
  const f = fixture();
  assert.equal(await f.run(), "stale");
  assert.equal(f.writes.length, 3);
  assert.equal(f.reads(), 2);
});

test("invalid base revision and nonadvancing refreshes never cause another write", async () => {
  for (const revision of [0, -1, 1.1, NaN, 2 ** 53]) {
    await assert.rejects(
      saveEdits({ ...base, revision }, mine, {}),
      /BAD_REVISION/,
    );
  }
  for (const revision of [3, 4, 5.5, NaN, 2 ** 53]) {
    const f = fixture({ latest: () => ({ ...base, revision }) });
    assert.equal(await f.run(), "stale");
    assert.equal(f.writes.length, 1);
  }
});

test("same edit, conflict cancellation and changed draft skip retry", async () => {
  for (const [source, result, valid] of [
    [mine, "unchanged", () => true],
    ["different\nb\nc", "cancelled", () => true],
    ["a\nB\nc", "cancelled", (text) => text === mine],
  ]) {
    const f = fixture({ latest: () => ({ source, revision: 5 }), valid });
    assert.equal(await f.run(), result);
    assert.equal(f.writes.length, 1);
    assert.equal(f.reads(), 1);
  }
});

test("write, refresh and merge errors propagate without blind retries", async () => {
  for (const step of ["write", "latest", "reconcile"]) {
    const failure = new Error(step);
    const f = fixture({
      [step]: async () => {
        throw failure;
      },
    });
    await assert.rejects(f.run(), (err) => err === failure);
    assert.equal(f.writes.length, 1);
    assert.equal(f.reads(), step === "write" ? 0 : 1);
  }
});
