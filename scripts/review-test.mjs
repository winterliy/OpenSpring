import PptxGenJS from "pptxgenjs";
import { unzipSync, strFromU8 } from "fflate";
import { readFile } from "node:fs/promises";
import { chromium } from "playwright";
import { preview } from "vite";
import assert from "node:assert/strict";
import { checkLayout } from "../modules/AH/layout.mjs";
const server = await preview({
  preview: { host: "127.0.0.1", port: 4216, strictPort: true },
});
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    forcedColors: "active",
  });
  page.setDefaultTimeout(8000);
  await checkLayout(await browser.newPage());
  const base = "http://127.0.0.1:4216/";
  await page.goto(base + "#w/" + encodeURIComponent("문법 안내"));
  const anchor = page.locator("article details a[href^='#section']").last();
  await anchor.waitFor({ state: "attached" });
  const target = await anchor.getAttribute("href");
  await anchor.click();
  await page.waitForFunction((id) => {
    const r = document.querySelector(id).getBoundingClientRect();
    return r.top >= -2 && r.top < innerHeight;
  }, target);
  console.log("mobile TOC OK");
  await page.goto(base + "#space");
  async function canvas() {
    await page.locator(".modes").getByText("캔버스", { exact: true }).click();
    await page
      .locator(".boardArea .grip")
      .first()
      .waitFor({ state: "attached" });
  }
  await canvas();
  await page.getByRole("button", { name: "확대", exact: true }).click();
  const view = await page.evaluate(() =>
    localStorage.getItem("os:canvas-view"),
  );
  assert.ok(view);
  await page.reload();
  await canvas();
  assert.equal(
    await page.evaluate(() => localStorage.getItem("os:canvas-view")),
    view,
  );
  assert.match(await page.locator(".boardArea").innerHTML(), /scale\(1.25\)/);
  console.log("canvas OK");
  await page.goto(base + "#writer");
  await page.getByText("PPTX 레이아웃 편집", { exact: true }).click();
  const ppt = new PptxGenJS();
  for (const title of ["원문", "다음"])
    ppt.addSlide().addText(title, { x: 1.25, y: 1.5, w: 3, h: 1 });
  const original = await ppt.write({ outputType: "nodebuffer" });
  await page
    .locator("dialog[open] input[type=file]")
    .setInputFiles({
      name: "sample.pptx",
      mimeType:
        "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      buffer: original,
    });
  await page.getByLabel("텍스트 조각 1", { exact: true }).fill("새 제목");
  const waitFile = page.waitForEvent("download");
  await page.getByText("수정한 PPTX 다운로드").click();
  const next = unzipSync(await readFile(await (await waitFile).path()));
  for (const [name, data] of Object.entries(unzipSync(original))) {
    if (name.endsWith("/")) continue;
    if (name === "ppt/slides/slide1.xml") {
      const xml = strFromU8(next[name]);
      assert.match(xml, /새 제목/);
      for (const anchor of strFromU8(data).match(/<a:(?:off|ext) [^>]+>/g) ??
        [])
        assert.ok(xml.includes(anchor));
    } else assert.deepEqual(next[name], data);
  }
  await page.keyboard.press("Escape");
  await page
    .locator(".editor>textarea")
    .fill("---\ntitle: 인쇄\n---\n# 앞장\n본문\n# 뒷장\n두번째");
  await page.getByText("발표 미리보기", { exact: true }).click();
  await page.getByLabel("인쇄 방식").selectOption("slides");
  await page.evaluate(() => {
    window.print = () => {};
  });
  await page.getByText("인쇄 / PDF", { exact: true }).click();
  const pdf = await page.pdf({ preferCSSPageSize: true });
  assert.ok(
    (pdf.toString("latin1").match(/\/Type\s*\/Page\b/g) || []).length >= 2,
  );
  console.log("PPTX roundtrip and slide PDF OK");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  const stored = await page.evaluate(async () =>
    (
      await Promise.all(
        (await caches.keys()).map(async (k) =>
          (await (await caches.open(k)).keys()).map((r) => r.url),
        ),
      )
    ).flat(),
  );
  assert.ok(stored.some((u) => u.endsWith("/index.html")));
  assert.ok(stored.every((u) => u.startsWith(base)));
  await page.context().setOffline(true);
  const response = await page.goto(base, { waitUntil: "commit" });
  assert.ok(response.fromServiceWorker());
  assert.equal(response.status(), 200);
  console.log("offline shell OK");
} finally {
  await browser.close();
  server.httpServer.close();
}
