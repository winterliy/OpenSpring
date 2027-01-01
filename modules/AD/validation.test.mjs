import test from "node:test";
import assert from "node:assert/strict";
import { parseExport, restore, snapshot } from "./recovery.mjs";

test("reject duplicate keys even with escapes, nested values and metadata", () => {
  for (const text of [
    '{"t":[],"t":[]}',
    String.raw`{"t":[{"v":{"a":1,"\u0061" :2}}]}`,
    JSON.stringify({
      format: "os-v1",
      items: [["os:meta:a", '{"tags":"","tags":"b"}']],
    }),
  ])
    assert.throws(() => parseExport(text));
  const archive = snapshot({ t: [] });
  assert.throws(() => restore('{"format":"x",' + archive.slice(1)));
});
test("reject lossy JSON numbers and preserve exact decimal spellings", () => {
  for (const token of [
    "9007199254740993",
    "1e309",
    "1e-999",
    "-0",
    "0.10000000000000001",
    "900719925474099.31",
  ])
    assert.throws(() => parseExport('{"t":[{"x":' + token + "}]}"));
  assert.deepEqual(parseExport('{"t":[{"x":1.20},{"x":-12e-1}]}'), {
    t: [{ x: 1.2 }, { x: -1.2 }],
  });
});
test("strings are opaque, malformed JSON errors are generic", () => {
  const data = { t: [{ x: '{"k":0,"k":1} 1e309 \\"' }] };
  assert.deepEqual(parseExport(JSON.stringify(data)), data);
  for (const text of [
    '{"private-canary":',
    '{"format":"os-v1","items":[],"extra":1}',
    '{"t":[null]}',
  ])
    assert.throws(() => parseExport(text), {
      message: "Invalid recovery data",
    });
});
