import assert from "node:assert/strict";
import { indexPages } from "./snapshot.mjs";
import { findTitles } from "../../bulk.ts";

// Virtual local files keep this test independent of network and build caches.
const pages = Array.from({ length: 8200 }, (_, i) => ({
  url: "https://example.test/" + i,
  title: "문서 " + String(i).padStart(4, "0"),
  body: i % 2 ? "서울 서울" : "서울 서울 한강",
}));
const { postings } = indexPages(pages);
assert.equal(postings.length, 12300);
postings.sort();
const files = new Map();
const blocks = [];
for (let i = 0; i < postings.length; i += 4096) {
  const rows = postings.slice(i, i + 4096);
  const path = "body-" + i.toString(16) + ".txt";
  const key = (s) => s.split("\t", 1)[0];
  blocks.push([key(rows[0]), key(rows.at(-1)), path, rows.length]);
  files.set("./web/" + path, rows.join("\n"));
}
files.set("./web/catalog.json", JSON.stringify({ body: { count: postings.length, blocks } }));
const requests = [];
const original = globalThis.fetch;
globalThis.fetch = async (url) => {
  assert(files.has(url), "Unexpected path " + url);
  requests.push(url);
  return new Response(files.get(url));
};
try {
  const check = async (q, expected, skip) => {
    const hits = await findTitles("body", q, 10, skip);
    assert.deepEqual(hits, expected.slice(skip, skip + 10).map(({ title, url }) => ({ title, url })));
  };
  await check("서울", pages, 8192);
  assert.deepEqual(requests, ["./web/catalog.json", "./web/body-2000.txt"]);
  await Promise.all([4092, 4096, 8188, 8199, 8200].map((skip) => check("서울", pages, skip)));
  const even = pages.filter((_, i) => i % 2 === 0);
  for (const skip of [0, 2046, 4091, 4096, 4100]) {
    await check("서울 한강", even, skip);
    await check("한강 서울".normalize("NFD"), even, skip);
  }
  await check("서", [], 0);
  assert.equal(requests.length, files.size);
  assert.equal(new Set(requests).size, requests.length);
  console.log("8,200 body documents, 12,300 postings, 4 shards + catalog OK");
} finally {
  globalThis.fetch = original;
}
