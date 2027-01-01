import assert from "node:assert/strict";
// Intercept all Supabase requests in this page. Never send test credentials or posts to production.
export async function memberTest(browser, base) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(9000);
  const title = "봄 실습",
    source = "---\ntitle: 봄 실습\ncategory: [위키]\n---\n# 기록\n단풍과 봄비";
  let row,
    conflict = true;
  await page.route("https://*.supabase.co/**", async (r) => {
    const request = r.request(),
      path = new URL(request.url()).pathname;
    if (path === "/rest/v1/wiki_current")
      return r.fulfill({
        json: row
          ? [row]
          : [
              {
                title: "체험",
                source: "---\ntitle: 체험\n---\n본문",
                revision: 1,
                edited_at: "2027-01-01",
              },
            ],
      });
    if (path === "/auth/v1/token")
      return r.fulfill({
        json: {
          access_token: "unit-test-token",
          refresh_token: "unit-test-refresh",
          expires_in: 3600,
          token_type: "bearer",
          user: {
            id: "test",
            email: "test@example.invalid",
            email_confirmed_at: "2027-01-01",
          },
        },
      });
    if (path === "/rest/v1/wiki_revisions" && request.method() === "POST") {
      assert.equal(request.headers().authorization, "Bearer unit-test-token");
      if (conflict)
        return r.fulfill({
          status: 409,
          json: { message: "STALE_REVISION", code: "23505" },
        });
      row = {
        ...request.postDataJSON(),
        author: "회원-test",
        edited_at: "2027-01-01",
      };
      return r.fulfill({ status: 201, body: "" });
    }
    if (path === "/rest/v1/wiki_revisions") return r.fulfill({ json: [row] });
    if (path === "/auth/v1/logout") return r.fulfill({ status: 204 });
    return r.abort();
  });
  try {
    await page.goto(base + "#writer");
    await page.fill(".editor>textarea", source);
    const publish = page.getByRole("button", { name: "사이트에 게시" });
    await publish.click();
    const dialog = page.locator("dialog.member[open]");
    await dialog.getByText("회원가입", { exact: true }).click();
    await dialog.getByText("가입 인증 메일 받기").waitFor();
    await dialog
      .locator("button[type=button]")
      .filter({ hasText: "로그인" })
      .click();
    await dialog.locator("[type=email]").fill("test@example.invalid");
    await dialog.locator("[type=password]").fill("test-only-password");
    await dialog.locator("[type=submit]").click();
    await dialog.waitFor({ state: "hidden" });
    await publish.click();
    await dialog.locator("input").fill("테스트 편집");
    await dialog.getByText("지금 공개하기").click();
    await dialog.getByText(/다른 편집/).waitFor();
    assert.equal(await page.inputValue(".editor>textarea"), source);
    conflict = false;
    await dialog.getByText("지금 공개하기").click();
    await page.waitForSelector("article[data-doc='봄 실습']");
    assert.equal(row.revision, 1);
    assert.equal(row.source, source);
    await page.click('a[href^="#history/"]');
    await page
      .getByText(/회원-test/)
      .first()
      .waitFor();
    await page.fill("header form input", "단풍과 봄비");
    await page.press("header form input", "Enter");
    await page
      .getByRole("heading", { name: title, exact: true })
      .first()
      .waitFor();
    await page.click(".top [data-account]");
    await dialog.getByText("로그아웃", { exact: true }).click();
    await page
      .locator(".top [data-account]")
      .getByText("로그인", { exact: true })
      .waitFor();
    assert.equal(await page.locator(".dock button").count(), 1);
    await page.click(".top #quickOpen");
    await page.waitForSelector("dialog.chooser[open]");
    await page.keyboard.press("Escape");
    await page.click(".top #settings");
    await page.selectOption('dialog [name="theme"]', "dark");
    await page.fill('dialog [name="reading"]', "21");
    await page.click('dialog [name="osSuggest"]');
    await page.keyboard.press("Escape");
    await page.reload();
    await page.waitForSelector(".top #settings");
    assert.deepEqual(
      await page.evaluate(() => [
        document.documentElement.dataset.theme,
        document.documentElement.style.getPropertyValue("--reading"),
        localStorage.osSuggest,
      ]),
      ["dark", "21px", "off"],
    );
    await page.click("#settings");
    await page.getByText("설정 초기화", { exact: true }).click();
    assert.equal(
      await page.evaluate(() => localStorage.getItem("reading")),
      null,
    );
    console.log("membership UI and settings OK");
  } finally {
    await page.close();
  }
}
