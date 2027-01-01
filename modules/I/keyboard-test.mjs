import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { homedir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { koreanKeys } from "./ranking.ts";

// Prefer dependencies in this checkout, then the shared MAIN installation.
const require = createRequire(import.meta.url);
const Hangul = require(require.resolve("hangul-js", {
  paths: [import.meta.dirname, join(homedir(), "OpenSpring")],
}));

for (const [keys, expected] of [
  ["ansqjq", "문법"],
  ["Tmrl", "쓰기"],
  ["dhvmstmvmfld", "오픈스프링"],
  ["gksrmf rjator", "한글 검색"],
  ["Rhc", "꽃"],
  ["rhk", "과"],
  ["dkssudgktpdy", "안녕하세요"],
]) {
  test("두벌식 " + keys, () => {
    assert.equal(Hangul.assemble(koreanKeys(keys)), expected);
  });
}
