import assert from "node:assert/strict";
import test from "node:test";
import { dedupe } from "./dedupe.mjs";

const row = (url, digest = "abc") => Object.freeze({ url, digest });

test("same-origin duplicates choose shortest URL then lexical minimum", () => {
  const a = row("https://example.org/a");
  const b = row("https://example.org/b");
  const c = row("https://example.org/00");
  const other = row("https://example.org/d", "xyz");
  assert.deepEqual(dedupe(Object.freeze([c, other, b, a])), [a, other]);
  assert.deepEqual(dedupe([a, b, c, a]), [a]);
});

test("origin respects scheme, hostname and port, including default ports", () => {
  const rows = [
    row("https://example.org/a"),
    row("http://example.org/a"),
    row("https://example.org:8000/a"),
    row("https://sub.example.org/a"),
  ];
  assert.deepEqual(dedupe([...rows, row("https://EXAMPLE.org:443/b")]), rows);
});

test("empty or missing digests and invalid origins never merge", () => {
  const rows = [
    row("https://example.org/a", ""),
    row("https://example.org/b", " "),
    { url: "https://example.org/c" },
    row("bad"),
    row("bad2"),
    row("file:///a"),
    row("file:///b"),
  ];
  assert.deepEqual(dedupe(rows), rows);
  assert.deepEqual(dedupe([]), []);
});
