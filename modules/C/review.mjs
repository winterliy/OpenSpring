// Run from the C worktree with Node 24: node --test modules/C/review.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import { blocks, diagnostics, moveBlock } from "./edit.ts";

const segments = (text) =>
  blocks(text).map(({ start, end }) => text.slice(start, end));

test("blank lines split paragraphs, not lines inside a fenced example", () => {
  const example = "```js\nconst a = 1;\n\nconst b = 2;\n```";
  const parts = ["봄🌱\n두 번째 줄", example, "[[본문|다음]]"];
  assert.deepEqual(segments(parts.join("\n\n")), parts);
  assert.deepEqual(segments(""), []);
  assert.deepEqual(segments("   \n\n\t\n"), []);
});

test("adjacent moves preserve uneven separators and reverse exactly", () => {
  for (const newline of ["\n", "\r\n"]) {
    const gap = newline.repeat(2);
    const space = newline.repeat(3);
    const source = "긴 제목🌱" + gap + "B" + space + "본문";
    const down = moveBlock(source, 0, 1);
    assert.equal(down, "B" + gap + "긴 제목🌱" + space + "본문");
    assert.equal(moveBlock(down, 1, -1), source);
    const up = moveBlock(source, 2, -1);
    assert.equal(up, "긴 제목🌱" + gap + "본문" + space + "B");
    assert.equal(moveBlock(up, 1, 1), source);
  }
});

test("no wrapping or source mutation outside block range", () => {
  const text = "첫째\n\n둘째\n";
  for (const [index, delta] of [[-1, 1], [0, -1], [1, 1], [2, -1]]) {
    assert.equal(moveBlock(text, index, delta), text);
  }
  assert.equal(moveBlock("", 0, 1), "");
});

test("closed links and literal code never request repairs", () => {
  const source = "[[문서|표시]]\n\n`[[미완성`\n\n```txt\n[[예시\n\n```";
  assert.deepEqual(diagnostics(source), []);
});

test("unclosed constructs have bounded, actionable diagnostic locations", () => {
  for (const broken of ["[[문서", "```js\nconst example = '[[literal';"]) {
    const prefix = "🌱 봄\n\n";
    const source = prefix + broken;
    const issues = diagnostics(source);
    assert.equal(issues.length, 1);
    const [{ start, end, message, fix }] = issues;
    assert.ok(start >= prefix.length && start <= end && end <= source.length);
    assert.ok(message.trim());
    assert.ok(fix);
  }
});

test("adding the proposed closing delimiter repairs only the target", () => {
  const source = "🌱\n[[열림\n\n마지막 줄";
  const [issue] = diagnostics(source);
  assert.equal(issue.start, source.indexOf("[["));
  const patch = (s, { end, fix }) => s.slice(0, end) + fix + s.slice(end);
  const fixed = patch(source, issue);
  assert.equal(fixed, "🌱\n[[열림]]\n\n마지막 줄");
  assert.deepEqual(diagnostics(fixed), []);
  const fence = "```js\n\nconst x = 0;";
  assert.deepEqual(diagnostics(patch(fence, diagnostics(fence)[0])), []);
});

test("an unterminated code block owns remaining blank lines until repaired", () => {
  const example = "```text\n예시\n\n[[열림";
  assert.deepEqual(segments("문단\n\n" + example), ["문단", example]);
  assert.equal(diagnostics(example).length, 1);
});
