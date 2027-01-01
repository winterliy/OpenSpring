import assert from "node:assert/strict";
import { test } from "node:test";
import { createWebPager } from "./page.ts";
import { evaluate } from "./metrics.mjs";

test("web pages preserve order, collapse tracking URLs and reuse one snapshot", (t) => {
  const page = createWebPager();
  const rows = [
    ["문법문법문법문법", "spam"],
    ["문법 A", "a?q=a%20b"],
    ["문법 A", "a?q=a+b&utm_source=test"],
    ["문법 B", "b"],
    ["기록", "c"],
  ].map(([title, path]) => ({
    title,
    url: "https://docs.example/" + path,
    summary: "문법",
  }));
  let scans = 0;
  const index = new Proxy(rows, {
    get(target, key, receiver) {
      if (key === Symbol.iterator) scans++;
      return Reflect.get(target, key, receiver);
    },
  });
  const first = page(index, "문법", 0, 3);
  assert.deepEqual(first, [rows[1], rows[3], rows[4]]);
  const second = page(index, "문법".normalize("NFD"), 2, 3);
  assert.deepEqual(second, [rows[4], rows[0]]);
  assert.equal(scans, 1);
  assert.deepEqual(createWebPager()(index, "문법", 2, 3), second);
  assert.equal(scans, 2);
  t.diagnostic("Two pages: 2 cold scans vs 1 reused scan");
  assert.deepEqual(page(index, "기록", 0, 5), [rows[4]]);
  assert.deepEqual(page([], "문법", 0, 3), []);
  assert.deepEqual(page(index, "문법", -1, 3), []);
  assert.deepEqual(page(index, " ", 0, 3), []);
});

// Frozen titles and URLs sampled from public/web-index.json. No remote fetch.
test("clean multi-source corpus keeps intended documents on top", () => {
  const page = createWebPager();
  const corpus = [
    ["명령어 도움말 · INAZINA", "winterliy.github.io/INAZINA/help/"],
    ["개인정보 처리방침 · INAZINA", "winterliy.github.io/INAZINA/privacy/"],
    ["Effective Go - The Go Programming Language", "go.dev/doc/effective_go"],
    [
      "Download and install - The Go Programming Language",
      "go.dev/doc/install",
    ],
    [
      "Release History - The Go Programming Language",
      "go.dev/doc/devel/release",
    ],
  ].map(([title, path], id) => ({
    id,
    title,
    url: "https://" + path,
    summary: "",
  }));
  for (const [expected, q] of [
    "명령어 도움말",
    "개인정보",
    "effective go",
    "install",
    "release history",
  ].entries()) {
    const rows = page(corpus, q, 0, 3);
    const labels = new Map(
      corpus.map(({ id }) => [
        id,
        { grade: id === expected ? 1 : 0, spam: false },
      ]),
    );
    assert.equal(evaluate(rows, labels, 3).ndcg, 1, q);
  }
});
