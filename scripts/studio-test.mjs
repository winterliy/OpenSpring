import { measure } from "../modules/Z/report.mjs";
import assert from "node:assert/strict";
export async function studioTest(page) {
  const errors = [];
  const viewport = page.viewportSize();
  const record = (e) => errors.push(e.message);
  page.on("pageerror", record);
  try {
    await measure(page, "studio", async (reload) => {
      await checkStudio(page, reload);
      assert.deepEqual(errors, []);
    });
  } finally {
    page.off("pageerror", record);
    if (viewport && page.viewportSize()?.width === 360)
      await page.setViewportSize(viewport);
  }
}

async function checkStudio(page, reload) {
  const go = async (route) => page.evaluate((r) => (location.hash = r), route);
  const button = (scope, name) =>
    page.locator(scope).getByRole("button", { name, exact: true }).click();
  await go("components");
  await page.waitForSelector(".picker");
  const choices = page.locator(".picker>div:first-child button");
  const count = await choices.count();
  assert(count >= 40);
  for (let i = 0; i < count; i++) {
    await choices.nth(i).click();
    assert.equal(
      await page.locator(".picker fieldset").count(),
      1,
      "컴포넌트 " + (i + 1),
    );
  }
  await button(".picker", "범위");
  await page
    .locator(".picker textarea")
    .fill("range | 테스트 | 10 | 100 | 20 | 55");
  await page.locator(".picker input[type=range]").first().press("End");
  assert.equal(await page.innerText(".picker output"), "55 – 55");
  await button(".picker", "Writer에서 열기");
  await page.waitForSelector(".editor article [data-widget=range]");
  const area = page.locator(".editor>textarea");
  const original = await area.inputValue();
  assert(original.includes("range | 테스트"));
  await button("#tools", "초안 기록");
  await button("dialog[open]", "현재 버전 보관");
  await page.keyboard.press("Escape");
  await area.fill("교체 테스트");
  await button("#tools", "초안 기록");
  await page.click("dialog[open] summary");
  await button("dialog[open]", "이 버전으로 복원");
  assert.equal(await area.inputValue(), original);
  await area.evaluate((el) => el.setSelectionRange(el.value.length, el.value.length));
  await area.press("Enter");
  await area.press("/");
  await page.fill("dialog[open] input", "아코디언");
  await page.press("dialog[open] input", "Enter");
  await page.waitForSelector(".editor article [data-widget=accordion]");
  await area.press("[");
  await area.press("[");
  await page.fill("dialog[open] input", "문법 안내");
  await page.press("dialog[open] input", "Enter");
  assert((await area.inputValue()).includes("[[문법 안내]]"));
  await page.keyboard.press("ControlOrMeta+k");
  await page.fill("dialog[open] input", "작업공간");
  await page.press("dialog[open] input", "Enter");
  await page.waitForSelector(".desk .filters");
  await button(".desk", "따라하기");
  await page.waitForSelector(".osSpotlight");
  await button("dialog[open]", "다음");
  await page.waitForSelector(".filters.osSpotlight");
  await page.keyboard.press("Escape");
  await button(".desk", "알림 센터");
  await page.waitForSelector("dialog[open].side");
  await page.keyboard.press("Escape");
  await page.fill(".filters input[type=search]", "인터랙션 가이드");
  await button(".modes", "표");
  await page.locator(".results table select").first().selectOption("진행 중");
  await button(".modes", "보드");
  await page.waitForSelector(".lanes>div:nth-child(3) .item");
  await button(".lanes>div:nth-child(3) .item", "진행 중");
  await page.fill("dialog[open] [name=memo]", "내 메모 884");
  await page.keyboard.press("Escape");
  await page.fill(".filters input[type=search]", "내 메모 884");
  await reload();
  await page.waitForSelector(".lanes .item");
  assert.equal(await page.locator(".lanes .item").count(), 1);
  for (const name of ["갤러리", "달력", "타임라인", "통계", "캔버스"])
    await button(".modes", name);
  const grip = page.locator(".grip").first();
  const x = await grip.evaluate((g) => g.parentElement.offsetLeft);
  await grip.press("ArrowRight");
  assert.equal(await grip.evaluate((g) => g.parentElement.offsetLeft), x + 15);
  await button(".modes", "초안");
  await page.waitForSelector(".results .item a");
  await go("w/인터랙션 가이드");
  await page.waitForSelector("article .dbBody");
  await button("article [data-widget=database]", "보드");
  await page.fill("article .widgets input[type=search]", "검수");
  assert.equal(await page.locator(".dbBody .item").count(), 1);
  await button("article [data-widget=side]", "입력한 값은 어디로 가나요?");
  await page.waitForSelector("dialog.side[open]");
  await page.keyboard.press("Escape");
  const active = page.locator('.pick[aria-selected="true"]');
  await page.click("#quickOpen");
  await page.keyboard.press("ArrowDown");
  assert.equal(await active.innerText(), "최근 변경");
  await page.keyboard.press("ArrowRight");
  assert.equal(await active.innerText(), "문서 구독");
  await page.keyboard.type("maple");
  assert.equal(await active.innerText(), "Maple");
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => location.hash === "#w/Maple");
  await page.waitForSelector("dialog.chooser", { state: "detached" });
  await page.setViewportSize({ width: 360, height: 820 });
  for (const [route, selector] of [
    ["components", ".picker"],
    ["space", ".desk .modes"],
    ["w/인터랙션 가이드", "article .dbBody"],
  ]) {
    await go(route);
    await page.waitForSelector(selector);
    assert(await page.evaluate(() => document.body.scrollWidth <= innerWidth));
  }
  console.log(count, "components OK");
}
