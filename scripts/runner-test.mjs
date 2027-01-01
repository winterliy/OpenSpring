import { measure } from "../modules/Z/report.mjs";
import assert from "node:assert/strict";
export async function runnerTest(page) {
  return measure(page, "runner", (reload) => checkRunner(page, reload));
}

async function checkRunner(page, reload) {
  const go = async (h) => page.evaluate((hash) => (location.hash = hash), h);
  await go("w/실행 코드박스");
  const js = page.locator("article .codebox").first(),
    sql = page.locator("article .codebox").last();
  const action = (root, name) =>
    root.getByRole("button", { name, exact: true }).click();
  const run = async (root) => {
    await action(root, "▶ 실행");
    // SQL rows live beside pre. The worker watchdog can also return plain text.
    return root.locator('.execution:has(pre), .execution:text-is("실행 시간 초과")').innerText();
  };
  await page.waitForSelector("article .dbBody");
  assert.match(await run(js), /6500/);
  await js.locator("textarea").fill("console.log(42)");
  await js.locator("select").selectOption("run-sql");
  assert.match(await run(js), /result[\s\S]*3/);
  await js.locator("select").selectOption("typescript");
  await js.locator("textarea").fill("const x:number=13;console.log(x*3)");
  assert.match(await run(js), /39/);
  await js.locator("select").selectOption("python");
  await js.locator("textarea").fill("print(sum(range(8)))");
  assert.match(await run(js), /28/);
  await js.locator("textarea").fill('print("hello")');
  await action(js, "구문 강조");
  await js.locator(".execution pre").waitFor();
  await js.locator("select").selectOption("run-js");
  assert.equal(await js.locator("textarea").inputValue(), "console.log(42)");
  assert.match(await run(js), /42/);
  await js.locator("textarea").fill("while(true){}");
  assert.match(await run(js), /시간 초과|interrupted/);
  assert.match(await run(sql), /180[\s\S]*90/);
  const db = page.locator("[data-widget=database]");
  await action(db, "＋ 행 추가");
  await page.locator(".dbEdit input").first().fill("새 작업");
  await page.locator(".dbEdit input").nth(1).fill("검토 중");
  await page.locator(".dbEdit input").nth(2).fill("2027-01-12");
  await action(page.locator("dialog[open]"), "행 저장");
  await reload();
  await db.getByText("새 작업", { exact: true }).waitFor();
  await db.locator("summary").click();
  assert.match(await run(db.locator(".codebox")), /검토 중/);
  await db
    .locator("tr")
    .filter({ hasText: "새 작업" })
    .getByText("삭제")
    .click();
  await action(page.locator(".osToast"), "실행 취소");
  await db.getByText("새 작업", { exact: true }).waitFor();
  await go("writer/코드박스 테스트");
  await action(page.locator("#tools"), "웹 플레이그라운드");
  await action(page.locator("dialog[open]"), "React 예시");
  await action(page.locator("dialog[open]"), "실행");
  await page
    .frameLocator("dialog iframe")
    .locator("h2")
    .getByText("OpenSpring")
    .waitFor();
  await page.keyboard.press("Escape");
  await action(page.locator("#tools"), "코드박스");
  const picker = page.locator("dialog[open]");
  await picker.locator("select").selectOption("rust");
  await picker.locator("textarea").fill('fn main() { println!("test"); }');
  await action(picker, "본문에 삽입");
  await page.waitForSelector(".editor article .codebox");
  assert.equal(
    await page.inputValue(".editor article .codebox select"),
    "rust",
  );
  console.log("runner OK");
}
