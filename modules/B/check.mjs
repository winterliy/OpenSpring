import assert from "node:assert/strict";
import { changes, merge } from "../../merge-core.ts";

let seed = 910212;
const pick = (n) => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) % n;
const samples = ["", "가", "나", "나", "a\r", "🙂", " ", "== 문단 =="];
const text = () =>
  Array.from({ length: pick(18) }, () => samples[pick(samples.length)]).join(
    "\n",
  );
function clean(base, mine, theirs, expected) {
  const result = merge(base, mine, theirs);
  assert.ok(result.every(Array.isArray));
  assert.equal(result.flat().join("\n"), expected);
}

for (let i = 0; i < 1000; i++) {
  const base = text(),
    next = text();
  const lines = base.split("\n");
  let pos = 0;
  const output = [];
  for (const edit of changes(base, next)) {
    assert.ok(
      pos <= edit.start && edit.start <= edit.end && edit.end <= lines.length,
    );
    output.push(...lines.slice(pos, edit.start), ...edit.lines);
    pos = edit.end;
  }
  assert.equal(output.concat(lines.slice(pos)).join("\n"), next);
  clean(base, base, next, next);
  clean(base, next, base, next);
  clean(base, next, next, next);
}
clean("a\nb\n", "A\nb\n", "a\nB\n", "A\nB\n");
clean("가\n나\n", "가\n추가\n나\n", "가\n변경\n", "가\n추가\n변경\n");
for (const [base, mine, theirs, line] of [
  ["a\nb", "a\nA", "a\nB", 2],
  ["a\nb", "a\nA\nb", "a\nB\nb", 2],
  ["a\nb", "a", "a\nB", 2],
  ["", "A", "B", 1],
]) {
  const chunks = merge(base, mine, theirs);
  assert.deepEqual(
    chunks.filter((c) => !Array.isArray(c)).map((c) => c.line),
    [line],
  );
  for (const [side, expected] of [
    ["old", base],
    ["mine", mine],
    ["theirs", theirs],
  ]) {
    assert.equal(
      chunks.flatMap((c) => (Array.isArray(c) ? c : c[side])).join("\n"),
      expected,
    );
  }
}
console.log("1000 deterministic patches and 3-way merge cases OK");
