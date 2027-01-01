import { test } from "node:test";
import assert from "node:assert/strict";
import { lexicalScores, prepareCorpus } from "./lexical.ts";
import { webPage } from "./page.ts";
test("rarity and saturated frequency", () => {
  const a = lexicalScores(["봄빛", "봄밤", "별빛"], "봄 별");
  assert.ok(a[2] > a[0]);
  const b = lexicalScores(["봄", "봄".repeat(5000)], "봄");
  assert.ok(b[1] < 3 * b[0]);
});
test("ordered proximity, normalized Korean and field isolation", () => {
  const run = prepareCorpus([
    { title: "봄 날씨", body: "날씨 봄" },
    { title: "날씨 봄", body: "봄 날씨" },
  ]);
  const a = run("봄 날씨".normalize("NFD"), "title"),
    b = run("봄 날씨", "body");
  assert.ok(a[0] > a[1] && b[1] > b[0]);
});
test("published body participates before pagination", () => {
  const docs = [
    { title: "a", url: "https://a.test", summary: "", body: "open spring" },
    { title: "open spring", url: "https://b.test", summary: "" },
  ];
  assert.deepEqual(webPage(docs, "open spring", 1, 1), [docs[0]]);
});

import { evaluate } from "./metrics.mjs";
test("closely grouped query terms outrank incidental mentions before pagination", (t) => {
  const rows = [
    {
      id: 1,
      title: "메모",
      summary: "검색 " + "참고 ".repeat(60) + "품질",
      url: "https://example.org/1",
    },
    {
      id: 2,
      title: "안내",
      summary: "품질 관리와 검색",
      url: "https://example.org/2",
    },
    {
      id: 3,
      title: "연구",
      summary: "검색 품질 측정",
      url: "https://example.org/3",
    },
  ];
  const labels = new Map([
    [1, { grade: 0 }],
    [2, { grade: 1 }],
    [3, { grade: 3 }],
  ]);
  const after = webPage(rows, "검색 품질", 0, 3);
  const a = evaluate(rows, labels, 3),
    b = evaluate(after, labels, 3);
  assert.equal(after[0].id, 3);
  assert.ok(b.ndcg > a.ndcg);
  t.diagnostic(
    "fixed-case nDCG@3 " + a.ndcg.toFixed(3) + " → " + b.ndcg.toFixed(3),
  );
});
