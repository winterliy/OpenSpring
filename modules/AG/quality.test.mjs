import assert from "node:assert/strict";
import { test } from "node:test";
import { refineWebHits } from "./rank.ts";
import { evaluate } from "./metrics.mjs";

const hit = (id, title, path = id) => ({
  id,
  title,
  url: "https://docs.example/" + path,
});

test("compare ranked Korean and English web results before pagination", (t) => {
  const labels = new Map([
    ["spam", { grade: 0, spam: true }],
    ["guide", { grade: 3 }],
    ["faq", { grade: 2 }],
    ["sample", { grade: 1 }],
    ["other", { grade: 0 }],
  ]);
  for (const q of ["문법", "OpenSpring"]) {
    const original = [
      hit("spam", Array(4).fill(q.toUpperCase()).join(" · ")),
      hit("guide", q + " 안내", "guide?utm_source=portal"),
      hit("guide", q + " 안내"),
      hit("faq", q + " 질문"),
      hit("sample", q + " 예제"),
      hit("other", q + " 기타"),
    ];
    const ranked = refineWebHits(original, q.normalize("NFD"));
    const before = evaluate(original, labels, 3);
    const after = evaluate(ranked, labels, 3);
    assert.equal(before.rr, 0.5);
    assert.equal(before.duplicateRate, 1 / 3);
    assert.equal(before.spamRate, 1 / 3);
    assert.equal(before.precision, 1 / 3);
    assert.equal(before.recall, 1 / 3);
    assert.deepEqual(after, {
      recall: 1,
      rr: 1,
      ndcg: 1,
      precision: 1,
      spamRate: 0,
      duplicateRate: 0,
    });
    assert.ok(after.ndcg > before.ndcg);
    assert.deepEqual(
      ranked.map((x) => x.id),
      ["guide", "faq", "sample", "other", "spam"],
    );
    assert.equal(ranked[0], original[1]);
    // Hypothetical JSON response size if this runs upstream of transport.
    const sizes = [original, ranked].map((rows) =>
      Buffer.byteLength(JSON.stringify(rows)),
    );
    assert.ok(sizes[1] < sizes[0]);
    t.diagnostic(JSON.stringify({ q, before, after, fixtureBytes: sizes }));
  }
});

test("keep distinct routes, meaningful parameters and identical titles", () => {
  const rows = ["#w/A", "#w/B", "?id=1", "?id=2", "?id=2&utm_medium=m"].map(
    (p, i) => hit(i, "문법", p),
  );
  assert.deepEqual(refineWebHits(rows, "문법"), rows.slice(0, 4));
  assert.deepEqual(
    refineWebHits(
      [{ url: "invalid" }, { url: "http://docs.example/" }],
      "문법",
    ),
    [],
  );
  const clean = hit("a", "문법 기초");
  assert.deepEqual(
    refineWebHits([hit("a", "문법 문법 문법 문법"), clean], "문법"),
    [clean],
  );
});

test("empty, short and unjudged pages do not inflate precision", () => {
  const labels = new Map([["ok", { grade: 1 }]]);
  assert.equal(evaluate([{ id: "ok" }], labels, 5).precision, 0.2);
  assert.equal(evaluate([], new Map(), 5).ndcg, 0);
  assert.throws(() => evaluate([{ id: "missing" }], labels, 3), /Unjudged/);
  assert.throws(() => evaluate([], labels, 0), RangeError);
});

import { memoizedShardReader } from "./shards.mjs";

test("cached shards coalesce pending reads, retry failures and evict old entries", async () => {
  let calls = 0;
  const read = memoizedShardReader(async (path) => {
    if (++calls === 1) throw Error("offline");
    return path;
  }, 2);
  await assert.rejects(read("a"), /offline/);
  assert.deepEqual(await Promise.all([read("a"), read("a")]), ["a", "a"]);
  assert.equal(calls, 2);
  for (const key of ["b", "a", "c", "b"]) await read(key);
  assert.equal(calls, 5);
});
