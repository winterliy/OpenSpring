// Run from repository root with Node 24, Playwright and headless Chromium (MAIN only).
// Intercept every request. Only the renderer and L modules execute.
import { createRequire, stripTypeScriptTypes } from "node:module";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const { chromium } = createRequire(import.meta.url)("playwright");
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(4500);
  const unexpected = [];
  const origin = "https://dataset.invalid";
  const files = {
    "/": [
      "text/html",
      '<meta charset="utf-8"><link rel="stylesheet" href="/style"><article class="addon dataset"></article>',
    ],
    "/style": [
      "text/css",
      ["features.css", "rich.css"]
        .map((p) => readFileSync(p, "utf8"))
        .join("\n"),
    ],
    "/wiki": ["text/javascript", "export const url=encodeURIComponent"],
    "/rich.css": ["text/javascript", ""],
  };
  for (const file of [
    "rich",
    "modules/L/model",
    "modules/L/views",
    "modules/L/source",
    "modules/L/links",
    "modules/L/writer",
  ]) {
    files["/" + file] = [
      "text/javascript",
      stripTypeScriptTypes(readFileSync(file + ".ts", "utf8")),
    ];
  }
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    const file = url.origin === origin && files[url.pathname];
    if (!file) {
      unexpected.push(url.href);
      return route.abort();
    }
    return route.fulfill({ contentType: file[0], body: file[1] });
  });
  await page.goto(origin);
  await page.evaluate(async () => {
    const { dataset, richExamples } = await import("/rich");
    const rows = richExamples["관계표"][1]
      .split("\n")
      .map((r) => r.split("|").map((v) => v.trim()));
    dataset(document.querySelector("article"), rows);
  });
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  const cell = () =>
    page
      .locator("tbody tr")
      .filter({ hasText: "출시" })
      .locator("td")
      .nth(3)
      .textContent();
  assert.equal(await cell(), "12");
  await click("시간 ↕");
  await page.getByLabel("그룹 열").selectOption("상태");
  assert.equal(await page.locator(".groupRow").count(), 3);
  await page.getByLabel("필터 열").selectOption("상태");
  await page.getByLabel("필터 값").selectOption("준비");
  assert.equal(await cell(), "12");
  assert.equal(await page.locator("tbody .datasetEdit").count(), 1);
  await click("초기화");
  for (const [tab, amount] of [
    ["칸반", "6"],
    ["갤러리", "7"],
    ["타임라인", "8"],
    ["표", "9"],
  ]) {
    await click(tab);
    if (tab === "타임라인")
      assert.equal(
        await page.locator(".datasetCard b").first().innerText(),
        "설계",
      );
    await click("설계 행 편집");
    await page.getByRole("dialog").getByLabel("시간").fill(amount);
    await click("변경 적용");
    await click("표");
    assert.equal(await cell(), String(+amount + 8));
  }
  await click("설계 행 편집");
  await page.getByRole("dialog").getByLabel("시간").fill("99|100");
  await click("변경 적용");
  assert.match(await page.locator("dialog output").innerText(), /세로줄/);
  await click("취소");
  assert.equal(await cell(), "17");
  await page.evaluate(() =>
    Object.defineProperty(navigator, "clipboard", { value: null }),
  );
  await click("블록 복사");
  const block = await page.getByLabel("복사할 데이터 표").inputValue();
  assert.match(block, /설계 \|  \| 9/);
  assert.match(block, /=ROLLUP\(B,C,SUM\)/);
  assert.deepEqual(unexpected, []);
  console.log(
    "Four synchronized views, grouping, filtering, rollup, editing, export OK. External requests: 0",
  );
} finally {
  await browser.close();
}
