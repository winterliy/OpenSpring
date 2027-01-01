import { changes, merge } from "../merge-core.ts";
import assert from "node:assert/strict";
const check = (base, mine, other, wanted) =>
  assert.deepEqual(merge(base, mine, other).flat().join("\n"), wanted);
check("a\nb\nc", "A\nb\nc", "a\nB\nc", "A\nB\nc");
check("a\nb\nc", "a\nc", "a\nb\nC", "a\nC");
check("a\nb", "x\na\nb", "a\nb\ny", "x\na\nb\ny");
check("a", "b", "b", "b");
check("가\n나\n", "가\n두\n나\n", "가\n세\n", "가\n두\n세\n");
assert.deepEqual(changes("a\nb\n", "a\n한글\n"), [
  { start: 1, end: 2, lines: ["한글"] },
]);
for (const [a, b, c] of [
  ["a", "x", "y"],
  ["a", "A\na", "B\na"],
  ["a\nb", "a", "a\nB"],
])
  assert.ok(merge(a, b, c).some((p) => !Array.isArray(p)));
console.log("line edits and three-way merges OK");
