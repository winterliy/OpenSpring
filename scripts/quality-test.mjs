import "../modules/AG/metrics.test.mjs";
import "../modules/AG/shards.test.mjs";
import "../modules/AG/page.test.mjs";
import "../modules/AG/quality.test.mjs";
import { memoizedShardReader } from "../modules/AG/shards.mjs";
// Deterministic corpus with independently specified expected results. No server or credentials.
import assert from "node:assert/strict";
import { test } from "node:test";
import { linkStats } from "../relevance.ts";
import { findTitles } from "../bulk.ts";

const page = (Title, aliases = [], links = []) => ({
  Title,
  aliases,
  body: "",
  links,
});
const stats = (pages) => linkStats(pages, (p) => p.links);
const corpus = [
  page(
    "OpenSpring",
    ["오픈 스프링", "공통", "문법", "OS", "os"],
    ["OPENSPRING", "오픈스프링", "OS", "문법", "공통"],
  ),
  page(
    "문법",
    ["문법 안내", "공 통"],
    ["문법 안내", "os", "Open Spring", "OS"],
  ),
  page(
    "문법도",
    ["공통"],
    ["없는 문서", "", "공통", "오픈스프링".normalize("NFD")],
  ),
  page("봄"),
];

test("registered Korean titles and aliases tolerate case, whitespace and Unicode composition", () => {
  const { root } = stats(corpus);
  const probes = [
    ["오픈 스프링에서는".normalize("NFD"), "오픈스프링"],
    [" Open Spring으로부터 ", "openspring"],
    ["oS에서", "os"],
    ["문법 안내처럼", "문법안내"],
    ["문법보다", "문법"],
    ["문법으로", "문법"],
    ["문법은", "문법"],
    ["문법까지", "문법"],
    ["문법에서도", "문법"],
  ];
  for (const [word, expected] of probes)
    assert.equal(root(word), expected, word);
});

test("literal titles, unknown, ambiguous and short stems do not expand", () => {
  const { root } = stats(corpus);
  for (const q of [
    "문법도",
    "공통은",
    "봄은",
    "문법도는가",
    "없는 문서에서",
    "OS",
    "   ",
    "오픈스프링!",
    "-문법은",
    "+문법은",
    '"문법은"',
    "본문:문법은",
  ])
    assert.equal(root(q), "", q);
  assert.equal(root("문법도에서"), "문법도");
});

test("a real title wins over an alias; duplicate, unknown, ambiguous and self links are excluded", () => {
  const expected = new Map([
    ["문법", 1],
    ["OpenSpring", 2],
  ]);
  for (let i = 0; i < corpus.length; i++) {
    const order = [...corpus.slice(i), ...corpus.slice(0, i)];
    assert.deepEqual(stats(order).counts, expected);
    assert.deepEqual(stats([...order].reverse()).counts, expected);
  }
  assert.equal(stats([]).counts.size, 0);
  assert.equal(
    stats([page("문법", ["별칭"], ["문법", "별칭"])]).counts.size,
    0,
  );
});

test("mass repetition by one source cannot inflate inbound ranking", () => {
  const pages = [
    page("문서A", ["별칭A"]),
    page("문서B"),
    page("목차", [], Array(500).fill(["문서A", "별칭A"]).flat()),
    page("소개", [], ["문서B"]),
    page("참고", [], ["문서B"]),
  ];
  assert.deepEqual(
    stats(pages).counts,
    new Map([
      ["문서A", 1],
      ["문서B", 2],
    ]),
  );
});

test("Korean title pagination crosses a shard without duplicates or network access", async (t) => {
  const blocks = [
    ["서울가", "서울나", "wiki-1.txt"],
    ["서울다", "인천", "wiki-2.txt"],
  ];
  const files = new Map([
    ["./web/catalog.json", JSON.stringify({ wiki: { count: 5, blocks } })],
    ["./web/wiki-1.txt", "서울가\t서울_가\n서울나\t서울_나"],
    ["./web/wiki-2.txt", "서울다\t서울_다\n서울라\t서울_라\n인천\t인천"],
  ]);
  let calls = 0,
    bytes = 0;
  const load = async (path) => {
    assert.ok(files.has(path), path);
    calls++;
    const body = files.get(path);
    bytes += Buffer.byteLength(body);
    return body;
  };
  let read = load;
  t.mock.method(
    globalThis,
    "fetch",
    async (path) => new Response(await read(path)),
  );
  // Separate module instances start with equally cold catalog caches.
  const query = "서 울".normalize("NFD");
  async function probe(find) {
    const first = await find("wiki", query, 3);
    const second = await find("wiki", query, 3, 3);
    assert.equal(first.length, 3);
    assert.deepEqual(
      [...first, ...second].map((r) => r.title),
      ["서울 가", "서울 나", "서울 다", "서울 라"],
    );
    assert.deepEqual(await find("wiki", query, 3, 4), []);
    assert.deepEqual(await find("wiki", "없는 제목", 3), []);
    return { calls, bytes };
  }
  const baseline = await probe(findTitles);
  calls = bytes = 0;
  read = memoizedShardReader(load);
  const cached = await probe((await import("../bulk.ts?memoized")).findTitles);
  assert.equal(cached.calls, files.size);
  assert.ok(cached.calls <= baseline.calls && cached.bytes <= baseline.bytes);
  t.diagnostic(JSON.stringify({ baseline, cached }));
});
