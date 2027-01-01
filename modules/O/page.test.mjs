import assert from "node:assert/strict";
import test from "node:test";
import { fetchAll } from "./records.ts";

for (const [cap, count] of [
  [500, 0],
  [500, 1000],
  [100, 1001],
  [3, 12],
]) {
  test(`server cap ${cap}, exact count ${count}`, async () => {
    const rows = Array.from({ length: count }, (_, i) => ({ id: String(i) }));
    let calls = 0;
    const result = await fetchAll(async (offset, limit, setTotal) => {
      if (!offset) setTotal(rows.length);
      assert.equal(offset, calls++ * cap);
      return rows.slice(offset, offset + Math.min(limit, cap));
    });
    assert.deepEqual(result, rows);
    assert.equal(calls, Math.max(1, Math.ceil(count / cap)));
  });
}
test("reject inconsistent totals, early end and duplicates", async () => {
  for (const n of [-1, 1.1, NaN, Infinity])
    await assert.rejects(
      fetchAll(async (_, __, set) => {
        set(n);
        return [];
      }),
      /Invalid/,
    );
  await assert.rejects(
    fetchAll(async (_, __, set) => {
      set(1);
      return [];
    }),
    /Repeated/,
  );
  await assert.rejects(
    fetchAll(async (_, __, set) => {
      set(2);
      return [{ id: "a" }];
    }),
    /changed/,
  );
  await assert.rejects(
    fetchAll(async (offset, _, set) => {
      set(offset ? 3 : 2);
      return [{ id: String(offset) }];
    }),
    /count changed/,
  );
});
