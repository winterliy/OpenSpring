import { chromium } from "playwright";
import { preview } from "vite";
import assert from "node:assert/strict";
const server = await preview({
  preview: { host: "127.0.0.1", port: 4199, strictPort: true },
});
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(15000);
  page.on("pageerror", console.error);
  await page.goto(process.env.TEST_URL ?? "http://127.0.0.1:4199/");
  await page.fill("form input", "ㅅㄱㅎ");
  await page.press("form input", "Enter");
  await page.click(".card");
  await page.waitForSelector("canvas");
  await page.waitForSelector("article svg");
  assert.equal(await page.locator("canvas").count(), 2);
  await page.click('[href="#writer"]');
  await page.fill(
    "textarea",
    "---\ntitle: Test\n---\n= Sample =\n[[OpenSpring]] [* note]\n<script>alert(1)</script>\n",
  );
  await page.waitForSelector("article .wiki");
  assert.equal(await page.locator("article script").count(), 0);
  await page.click('[href="#recent"]');
  await page.getByRole("heading", { name: "문법 안내" }).click();
  await page.waitForSelector(".katex");
  await page.waitForSelector("td");
  await page.click('[href="#map"]');
  await page.waitForSelector("article svg");
  console.log("OK");
} finally {
  await browser.close();
  server.httpServer.close();
}
