import assert from "node:assert/strict";
import { loadFinance } from "./finance.ts";
let content = "",
  calls = 0;
globalThis.location = new URL("https://local.invalid/wiki/");
globalThis.document = { head: { querySelector: () => ({ content }) } };
const row = {
  title: "테스트",
  value: "자료",
  source: "https://source.invalid/article",
  terms: "https://source.invalid/terms",
  asOf: "2025-01-01",
  reviewedAt: "2025-01-01",
  validUntil: "2099-01-01",
  redistribution: true,
};
const bad = [
  { redistribution: false },
  { validUntil: "2025-02-01" },
  { reviewedAt: "2099-01-01" },
  { source: "javascript:bad" },
  { terms: "https://elsewhere.invalid" },
  { asOf: "2025-02-30" },
];
globalThis.fetch = async (url, opts) => {
  calls++;
  assert.equal(opts.credentials, "omit");
  assert.equal(opts.mode, "same-origin");
  return Response.json({
    stocks: [row, ...bad.map((x) => ({ ...row, ...x }))],
    bank: [row],
    realty: [row],
  });
};
for (content of [
  "",
  "https://external.invalid/test.json",
  "./test.json?secret=x",
])
  assert.deepEqual(await loadFinance("stocks"), []);
assert.equal(calls, 0);
content = "./snapshot.json";
for (const rows of await Promise.all(
  ["stocks", "bank", "realty"].map(loadFinance),
)) {
  assert.equal(rows.length, 1);
  assert.equal(rows[0].terms, row.terms);
}
assert.equal(calls, 1);
console.log("finance policy, fallback and 3 views with 1 mock fetch OK");
