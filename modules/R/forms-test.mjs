import { test } from "node:test";
import assert from "node:assert/strict";
import { parseForm, encodeAnswers, summarize } from "./forms.ts";
test("legacy multiline and embedded arrows", () => {
  const qs = parseForm("이름\n설명");
  const [name, desc] = summarize(qs, [
    { body: "이름 → 봄\r\n설명 → 첫 줄\r\n방향 → 다음\n\n마지막" },
  ]);
  assert.equal(name.get("봄"), 1);
  assert.equal(desc.get("첫 줄\n방향 → 다음\n\n마지막"), 1);
});
test("multiline answer cannot impersonate a subsequent field", () => {
  const qs = parseForm("설명\n동의");
  const values = [["첫 줄\n동의 → 예\n\t들여쓰기"], ["아니요"]];
  const [text, choice] = summarize(qs, [{ body: encodeAnswers(qs, values) }]);
  assert.equal(text.get(values[0][0]), 1);
  assert.deepEqual([...choice], [["아니요", 1]]);
});
test("combined conditions, hidden descendants and duplicate choices", () => {
  const qs = parseForm(
    "단일|참석|예|아니요\n?1=예|복수|요일|월|화\n?2=월|?2=화|설명",
  );
  const rows = [
    ["예", ["월", "화", "월"]],
    ["예", ["월"]],
    ["아니요", ["월", "화"]],
  ].map(([status, days]) => ({
    body: encodeAnswers(qs, [[status], days, ["내용"]]),
  }));
  assert.equal(rows[2].body, "단일|참석|예|아니요 → 아니요");
  const [, days, detail] = summarize(qs, rows);
  assert.deepEqual(
    [...days],
    [
      ["월", 2],
      ["화", 1],
    ],
  );
  assert.deepEqual([...detail], [["내용", 1]]);
});
test("malformed, ambiguous and missing answers rejected", () => {
  const title = "단일|참석|예|아니요";
  for (const line of [
    "?1=예",
    "?1=미정|왜",
    "?1=예|?1=아니요|왜",
    "?2=예|왜",
    "?1=예|",
  ])
    assert.throws(() => parseForm(title + "\n" + line));
  for (const answers of [[], ["예", "아니요"], ["모름"]])
    assert.throws(() => encodeAnswers(parseForm(title), [answers]));
  assert.throws(() => encodeAnswers(parseForm("설명"), [["가".repeat(32000)]]));
});

test("non-owners can only see their own latest response even with unfiltered rows", async () => {
  const { visibleResponses } = await import("./forms.ts");
  const rows = [{ sender: "other" }, { sender: "me" }, { sender: "me" }];
  assert.deepEqual(visibleResponses(rows, "me", "author"), [rows[1]]);
  assert.deepEqual(visibleResponses(rows, "guest", "author"), []);
  assert.deepEqual(visibleResponses(rows, "", "author"), []);
  assert.deepEqual(
    visibleResponses(rows, "author", "author"),
    [...rows].reverse(),
  );
});
