import assert from "node:assert/strict";
import { test } from "node:test";
import { memoizedShardReader } from "./shards.mjs";

test("byte pressure evicts cold text and skips oversized backing buffers", async () => {
  const loads = [];
  const read = memoizedShardReader(
    (key) => {
      loads.push(key);
      return key === "slice" ? new Uint8Array(32).subarray(0, 1) : key;
    },
    8,
    4,
  );
  for (const key of ["가", "나", "가", "다", "slice", "slice", "가", "나"]) {
    await read(key);
  }
  assert.deepEqual(loads, ["가", "나", "다", "slice", "slice", "나"]);
});

test("old results cannot overwrite fresh shards after an index change", async () => {
  const old = Promise.withResolvers();
  let calls = 0;
  const read = memoizedShardReader(() => (++calls === 1 ? old.promise : "new"));
  const first = read("page");
  read.clear();
  assert.equal(await read("page"), "new");
  old.resolve("old");
  assert.equal(await first, "old");
  assert.equal(await read("page"), "new");
  assert.equal(calls, 2);
});

test("synchronous load errors are shared and retryable with a zero byte budget", async () => {
  let calls = 0;
  const read = memoizedShardReader(
    () => {
      if (++calls === 1) throw Error("unavailable");
      return "ok";
    },
    1,
    0,
  );
  const result = read("x");
  assert.equal(result, read("x"));
  await assert.rejects(result, /unavailable/);
  await Promise.all([read("x"), read("x")]);
  await read("x");
  assert.equal(calls, 3);
});

test("reject invalid cache settings before loading", () => {
  assert.throws(() => memoizedShardReader(null), TypeError);
  assert.throws(() => memoizedShardReader(String, 0), RangeError);
  for (const n of [-1, 0.5, NaN, Infinity]) {
    assert.throws(() => memoizedShardReader(String, 1, n), RangeError);
  }
});
