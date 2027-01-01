import assert from "node:assert/strict";
import { test } from "node:test";
import { lesson, assess, completionText } from "./education.ts";
test("parse mixed lesson and quiz", () => {
  const result = lesson("내용\r\n  시험|수도|2|부산|서울\r\n끝");
  assert.equal(result.body, "내용\n끝");
  assert.equal(result.quiz[0].answer, 1);
});
test("reject invalid quiz with line numbers", () => {
  for (const row of [
    "||1|A|B",
    "|Q|0|A|B",
    "|Q|1|A",
    "|Q|1|A|",
    "|Q|1|가|가",
    "|Q|3|A|B",
    "|Q|01|A|B",
    "|Q|1|" + Array.from({ length: 31 }, (_, i) => i).join("|"),
  ]) {
    assert.throws(() => lesson("자료\n시험" + row), /2행/);
  }
});
test("requires reading and every correct selection", () => {
  const { quiz } = lesson("시험|Q|2|A|B\n시험|R|1|C|D");
  const report = assess(quiz, [0, 0], true);
  assert.equal(report.score, 1);
  assert.deepEqual(report.results[0], {
    title: "Q",
    selected: "A",
    expected: "B",
    correct: false,
  });
  assert.equal(report.passed, false);
  assert.equal(assess(quiz, [1], true).passed, false);
  assert.equal(assess(quiz, [1, 0], false).passed, false);
  assert.equal(assess(quiz, [1, 0], true).passed, true);
  assert.equal(assess([], [], true).passed, true);
  assert.equal(assess([], [], false).passed, false);
});
test("local record has no fabricated date on legacy progress", () => {
  assert.match(
    completionText("학습\n자료", 0, null),
    /학습 자료\n수료일 이전 기록 · 날짜 없음/,
  );
  assert.match(completionText("자료", 2, Date.now()), /2문항 모두 정답/);
});
