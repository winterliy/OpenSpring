import assert from "node:assert/strict";
import { test } from "node:test";
import { evaluate } from "./metrics.mjs";

const hits = (...ids) => ids.map((id) => ({ id }));
const labels = new Map([
  [0, { grade: 2 }],
  [1, { grade: 2 }],
  [2, { grade: 1 }],
  [3, { grade: 3, spam: true }],
]);

test("duplicate and spam slots consume ranks without relevance credit", () => {
  const result = evaluate(hits(3, 3, 2, 2, 0), labels, 5);
  const ideal = 3 + 3 / Math.log2(3) + 1 / Math.log2(4);
  const actual = 1 / Math.log2(4) + 3 / Math.log2(6);
  assert.ok(Math.abs(result.ndcg - actual / ideal) < 1e-12);
  assert.equal(result.precision, 2 / 5);
  assert.equal(result.recall, 2 / 3);
  assert.equal(result.spamRate, 2 / 5);
  assert.equal(result.duplicateRate, 2 / 5);
  assert.equal(result.rr, 1 / 3);
});

test("tied grades and cutoff respect unseen relevant documents", () => {
  assert.equal(evaluate(hits(1, 0, "unjudged"), labels, 2).ndcg, 1);
  assert.equal(evaluate(hits(0), labels, 1).recall, 1 / 3);
  assert.equal(evaluate(hits(3), labels, 4).spamRate, 1);
});

test("malformed inputs cannot silently affect scores", () => {
  for (const grade of [NaN, Infinity, -1, "1", 1024, undefined])
    assert.throws(() => evaluate([], new Map([[0, { grade }]]), 1), RangeError);
  assert.throws(
    () => evaluate([], new Map([[1, { grade: 0, spam: "false" }]]), 1),
    TypeError,
  );
  for (const id of [null, NaN, "", " ", undefined, {}])
    assert.throws(() => evaluate(hits(id), labels, 1), TypeError);
  for (const k of [NaN, Infinity, -1, 0, 1.5, "2"])
    assert.throws(() => evaluate([], labels, k), RangeError);
  assert.throws(() => evaluate([], {}, 1), TypeError);
  assert.throws(() => evaluate(null, labels, 1), TypeError);
});
