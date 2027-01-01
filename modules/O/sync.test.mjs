import { test } from "node:test";
import assert from "node:assert/strict";
import { refreshQueue } from "./sync.ts";
import { setTimeout as wait } from "node:timers/promises";
test("tab events coalesce, suspend during edits, cancel on navigation", async () => {
  let count = 0,
    open = false;
  const q = refreshQueue(
    () => count++,
    () => !open,
    1,
  );
  for (let i = 0; i < 50; i++) q.request();
  await wait(15);
  assert.equal(count, 1);
  q.request();
  open = true;
  await wait(15);
  assert.equal(count, 1);
  open = false;
  q.resume();
  q.resume();
  await wait(15);
  assert.equal(count, 2);
  q.request();
  q.clear();
  await wait(15);
  assert.equal(count, 2);
});
