import assert from "node:assert/strict";
import test from "node:test";
import { summarize } from "./perf.mjs";

const row = (name, transferSize, encodedBodySize) =>
  Object.freeze({ name, transferSize, encodedBodySize });

test("repeated transfers exclude cache hits and retain query identity", () => {
  const asset = "https://example.org/theme.css?v=2";
  const rows = Object.freeze([
    row(asset, 0, 80),
    row(asset, 120, 80),
    row(asset, 0, 80),
    row(asset + "#part", 105, 80),
    row(asset + "0", 160, 110),
    row(asset, 110, 80),
  ]);
  const expected = {
    requests: 6, transferBytes: 495, encodedBytes: 510,
    duplicateTransfers: 2, duplicateBytes: 215, githubRequests: 0,
  };
  assert.deepEqual(summarize(rows), expected);
  assert.deepEqual(summarize(rows), expected);
});

test("GitHub hosts are counted even when sizes are opaque; no URL leaves the report", () => {
  const urls = [
    "https://api.github.com/repos?token=private",
    "https://github.com./",
    "https://raw.githubusercontent.com/",
    "https://github.githubassets.com/",
    "https://winterliy.github.io/OpenSpring/",
    "https://github.com.example.org/",
    "https://notgithub.com/",
    "https://github.com@example.org/",
  ];
  const summary = summarize(urls.map((url) => row(url, 0)));
  assert.equal(summary.requests, urls.length);
  assert.equal(summary.githubRequests, 4);
  assert(Object.values(summary).every(Number.isSafeInteger));
});

test("ignore non-network entries, invalid names and invalid sizes", () => {
  const summary = summarize([
    null, {}, row("bad", 300), row("data:text/plain,foo", 200),
    row("https://example.org", -2, NaN), row("http://example.org", Infinity, "2"),
  ]);
  assert.deepEqual(summary, { ...summarize([]), requests: 2 });
});
