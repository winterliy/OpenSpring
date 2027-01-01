import assert from "node:assert/strict";

export async function checkIncludes(page) {
  const result = await page.evaluate(async () => {
    const { render } = await import("/wiki.ts");
    const root = document.querySelector("article");
    const pages = new Map([
      ["틀", "**@값=기본@**[br]--끝--"],
      ["중첩", "[include(틀,값=@이름=손님@)]"],
      ["순환", "[include(순환)]"],
      ["문서", "# 앞\n## 선택\n내용\n### 하위\n상세\n## 다음\n제외"],
    ]);
    const calls = [];
    const lookup = (name) => {
      calls.push(name);
      return pages.has(name) ? { body: pages.get(name) } : undefined;
    };
    await render(root, "[include(틀)]\n" + "[[틀]] ".repeat(100), lookup);
    const repeated = calls.length;
    calls.length = 0;
    await render(
      root,
      "[include(중첩)]\n[include(중첩,이름=A=B)]\n[[없음]] [[없음]]\n[include(순환)]\n![[문서#선택]]\n```\n[include(무시)]\n```",
      lookup,
    );
    const text = root.textContent;
    const bold = [...root.querySelectorAll("strong")].map((x) => x.textContent);
    const strike = root.querySelectorAll("del").length;
    const missing = calls.filter((n) => n === "없음").length;
    calls.length = 0;
    await render(
      root,
      "[include(틀)]\n".repeat(32) + "[include(초과)]",
      lookup,
    );
    return { repeated, text, bold, strike, missing, calls };
  });
  console.log("include + 100 links lookup calls", result.repeated);
  assert.deepEqual(result.bold, ["손님", "A=B"]);
  assert.equal(result.strike, 2);
  assert.match(result.text, /포함 오류 순환/);
  assert.match(result.text, /상세/);
  assert.doesNotMatch(result.text, /제외/);
  assert.match(result.text, /\[include\(무시\)\]/);
  assert.equal(result.repeated, 1);
  assert.equal(result.missing, 1);
  assert.deepEqual(result.calls, ["틀"]);
}
