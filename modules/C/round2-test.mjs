import assert from "node:assert/strict";
import { test } from "node:test";
import { blocks, diagnostics, moveBlock } from "./edit.ts";

const fold = [
  "{{{#!folding 바깥",
  "",
  "{{{#!folding 안쪽",
  "~~~text",
  "}}}",
  "~~~",
  "",
  "}}}",
  "",
  "[[문서]]",
  "}}}",
].join("\n");

test("nested folds preserve blank lines and ignore literal closing braces", () => {
  const parts = ["도입", fold, "마침"];
  const text = parts.join("\n\n");
  assert.deepEqual(
    blocks(text).map(({ start, end }) => text.slice(start, end)),
    parts,
  );
  assert.deepEqual(diagnostics(text), []);
});

test("moving a fold twice and undoing both moves preserves original bytes", () => {
  for (const newline of ["\n", "\r\n"]) {
    const text = ("\n" + fold + "\n\n둘째\n \n\n셋째🌱\n").replaceAll(
      "\n",
      newline,
    );
    const moved = moveBlock(moveBlock(text, 0, 1), 1, 1);
    assert.equal(
      moved.slice(blocks(moved)[2].start).trimEnd(),
      fold.replaceAll("\n", newline),
    );
    assert.equal(moveBlock(moveBlock(moved, 2, -1), 1, -1), text);
  }
});

test("unclosed nested folds get a complete repair preserving CRLF", () => {
  const prefix = "도입🌱\r\n\r\n";
  const text = prefix + "{{{#!folding 외부\r\n{{{#!folding 내부\r\n\r\n끝";
  const issues = diagnostics(text);
  assert.equal(issues.length, 1);
  const [{ start, end, fix }] = issues;
  assert.equal(start, prefix.length);
  assert.equal(end, text.length);
  assert.equal(fix, "\r\n}}}\r\n}}}");
  assert.deepEqual(diagnostics(text + fix), []);
});

test("an inner link cannot hide an unclosed outer link", () => {
  const prefix = "🌱 ";
  const line = prefix + "[[외부|[[내부]]";
  const suffix = "\n마지막";
  const issues = diagnostics(line + suffix);
  assert.equal(issues.length, 1);
  const [{ start, end, fix }] = issues;
  assert.equal(start, prefix.length);
  assert.equal(end, line.length);
  assert.equal(fix, "]]");
  assert.deepEqual(diagnostics(line + fix + suffix), []);
});

import { positionLookup, readSource } from "./source.ts";
test("UTF-8 .ispr import and export preserve untouched bytes", () => {
  for (const sep of ["\n", "\r", "\r\n", "\r\n\n"]) {
    const input = "\uFEFF---" + sep + "title: 봄" + sep + "---" + sep + "🌱";
    const file = readSource(new TextEncoder().encode(input).buffer);
    assert.equal(file.serialize(file.value), input);
    assert.ok(!file.value.includes("\r"));
    assert.equal(file.serialize(file.value + "!").endsWith("🌱!"), true);
  }
  assert.throws(() => readSource(new Uint8Array([255]).buffer));
});
test("diagnostic positions use one-based Unicode columns", () => {
  const text = "제목\n봄🌱[[오류";
  assert.equal(positionLookup(text)(text.indexOf("[[")), "2행 3열");
});
