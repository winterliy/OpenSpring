import assert from "node:assert/strict";
import { test } from "node:test";
import { parseInclude } from "./arguments.ts";
import { sectionBody } from "./sections.ts";

test("include keeps escaped commas and splits only at the first equals", () => {
  const { name, args } = parseInclude("틀,설명=봄\\,여름,수식=A=B=C,빈값=");
  assert.equal(name, "틀");
  assert.deepEqual(args, new Map([
    ["설명", "봄,여름"],
    ["수식", "A=B=C"],
    ["빈값", ""],
  ]));
});

test("commas and equals in wiki links stay inside the argument", () => {
  const link = "[[문서,목록|가,나=다]]";
  const { args } = parseInclude("틀,링크=" + link + ",끝=값");
  assert.deepEqual(args, new Map([["링크", link], ["끝", "값"]]));
});

for (const [style, heading, child, next] of [
  ["Markdown", "## 선택", "### 상세", "## 다음"],
  ["namumark", "== 선택 ==", "=== 상세 ===", "== 다음 =="],
]) {
  test(style + " skips fenced headings and retains subsections", () => {
    const section = [heading, "본문", "```", next, "```", child, "하위"].join("\n");
    const body = ["```text", heading, "가짜", "```", section, next, "제외"].join("\n");
    assert.equal(sectionBody(body, "선택")?.trimEnd(), section);
    assert.equal(sectionBody(body, "없는 문단"), undefined);
  });
}
