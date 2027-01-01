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
  await page.click('[href="#writer"]');
  await page.fill(
    "textarea",
    "---\ntitle: Media\n---\n# 첫 화면\n# 다음 화면\n",
  );
  await page.evaluate(async () => {
    const c = document.createElement("canvas"),
      ctx = c.getContext("2d");
    ctx.fillStyle = "green";
    ctx.fillRect(0, 0, 300, 150);
    const stream = c.captureStream(20);
    const rec = new MediaRecorder(stream, { mimeType: "video/webm" });
    const clip = new Promise(
      (resolve) => (rec.ondataavailable = (e) => resolve(e.data)),
    );
    rec.start();
    for (let i = 0; i < 10; i++) {
      ctx.fillRect(0, 0, i, 10);
      await new Promise((r) => setTimeout(r, 40));
    }
    rec.stop();
    const dt = new DataTransfer();
    dt.items.add(new File([await clip], "test.webm", { type: "video/webm" }));
    const blob = await new Promise((r) => c.toBlob(r));
    for (let i = 0; i < 2; i++)
      dt.items.add(new File([blob], i + ".png", { type: "image/png" }));
    document
      .querySelector("textarea")
      .dispatchEvent(new DragEvent("drop", { dataTransfer: dt }));
  });
  await page.waitForSelector(".gallery img");
  await page.locator("video").evaluate(async (v) => {
    v.muted = true;
    await v.play();
    v.pause();
  });
  await page.locator(".gallery img").first().click();
  await page.waitForSelector("dialog img");
  await page.keyboard.press("Escape");
  await page.getByText("발표 미리보기", { exact: true }).click();
  await page.keyboard.press("ArrowRight");
  await page.waitForSelector(".present nav");
  await page.keyboard.press("Escape");
  assert.equal(await page.locator(".present").count(), 0);
  await page.locator(".brand").click();
  await page.waitForSelector(".stand");
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    if (!process.env.TEST_URL)
      await page.screenshot({ path: "/tmp/check" + width + ".png" });
  }
  await page.click(".tabs button:nth-child(2)");
  await page.waitForSelector('#listing [href^="#cat/"]');
  await page.click('[href="#special"]');
  await page.click('main [href="#wanted"]');
  await page.waitForSelector(".panel h3");
  await page.click('[href="#recent"]');
  await page.getByRole("heading", { name: "표 만들기", exact: true }).click();
  await page.waitForSelector('td[colspan="2"]');
  await page.click('[href="#recent"]');
  await page.getByRole("heading", { name: "문법 안내", exact: true }).click();
  await page.click('[href^="#history/"]');
  await page.waitForSelector("select");
  await page.waitForSelector(".added");
  await page.click('[href="#writer"]');
  await page.getByText("변경 비교", { exact: true }).click();
  await page.waitForSelector("dialog .added");
  console.log("OK");
} finally {
  await browser.close();
  server.httpServer.close();
}
