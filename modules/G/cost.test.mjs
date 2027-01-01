import assert from "node:assert/strict";
import test from "node:test";
import { estimate } from "./cost.mjs";

const site = Object.freeze({ requests: 2, bytes: 2 ** 28, bodyBytes: 1200, rows: 1 });
test("aggregates site traffic without charging again for stored text", () => {
  assert.deepEqual(estimate([site, site], 0.12), {
    requests: 4, bytes: 2 ** 29, bodyBytes: 2400, rows: 2,
    transferGiB: 0.5, usdPerGiB: 0.12, estimatedUsd: 0.06,
  });
});
test("empty input and default rate", () => {
  assert.equal(estimate([], 1).transferGiB, 0);
  assert.equal(estimate([site]).estimatedUsd, 0);
});
test("rejects invalid rates, missing counters and overflow", () => {
  for (const rate of [-1, NaN, Infinity, "1"]) {
    assert.throws(() => estimate([site], rate), RangeError);
  }
  assert.throws(() => estimate([{}]), RangeError);
  assert.throws(() => estimate([{ ...site, bytes: -1 }]), RangeError);
  assert.throws(() => estimate([site, { ...site, bytes: Number.MAX_SAFE_INTEGER }]), RangeError);
});
