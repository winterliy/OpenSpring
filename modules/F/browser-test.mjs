import assert from "node:assert/strict";
import { chromium } from "playwright";
import { build, preview } from "vite";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { join } from "node:path";
const dir = await mkdtemp(join(process.cwd(), "modules/F/check-"));
let browser, server;
try {
  await writeFile(
    join(dir, "index.html"),
    '<main></main><script type="module">import {codebox} from "../../../runner.ts";import {playground} from "../../../playground.ts";window.openExample=()=>playground(()=>{});codebox(document.querySelector("main"),"run-js","console.log(twice(Number(stdin)),argv[0])");</script>',
  );
  await build({ root: dir, publicDir: false, logLevel: "error", base: "./" });
  server = await preview({
    root: dir,
    preview: { host: "127.0.0.1", port: 0 },
  });
  browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  page.setDefaultTimeout(15000);
  page.on("pageerror", (e) => console.error(e));
  let pythonRequests = 0;
  await page.addInitScript(() => {
    const post = Worker.prototype.postMessage;
    window.sources = [];
    Worker.prototype.postMessage = function (data, ...rest) {
      window.sources.push(data.source?.length || 0);
      return post.call(this, data, ...rest);
    };
  });
  await page.route("**/*", async (r) => {
    const url = new URL(r.request().url());
    if (url.hostname !== "127.0.0.1") return r.abort();
    if (url.pathname.includes("skulpt")) pythonRequests++;
    await r.continue();
  });
  await page.goto(server.resolvedUrls.local[0]);
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  const dialog = page.locator("dialog[open]");
  const file = (name, text) => ({
    name,
    mimeType: "text/plain",
    buffer: Buffer.from(text),
  });
  const run = async (n) => {
    await click("▶ 실행");
    await page
      .locator(".execution strong")
      .nth(n - 1)
      .waitFor();
    assert.deepEqual(
      await page.locator(".execution strong").allTextContents(),
      Array(n).fill("통과"),
    );
  };
  await click("입출력 설정");
  await dialog
    .getByLabel("보조 파일 추가")
    .setInputFiles(file("twice.js", "const twice=x=>2*x;"));
  await dialog.locator("ol textarea").waitFor();
  await click("테스트 추가");
  await click("테스트 추가");
  for (const [i, n] of [2, 3, 3].entries()) {
    const item = dialog.locator("fieldset").nth(i);
    await item.locator("textarea").nth(0).fill(String(n));
    await item.locator("textarea").nth(1).fill("hello");
    await item
      .getByLabel("예상 출력 파일")
      .setInputFiles(file("out.txt", 2 * n + " hello"));
    await page.waitForFunction(
      (i) =>
        document.querySelectorAll("fieldset")[i].querySelectorAll("textarea")[2]
          .value !== "",
      i,
    );
  }
  await click("설정 적용");
  await run(3);
  const lengths = await page.evaluate(() => window.sources);
  assert.equal(lengths.length, 2);
  assert.ok(lengths[0] > 0);
  assert.equal(lengths[1], 0);
  console.log("JS source lengths", lengths);
  const download = page.waitForEvent("download");
  await click("실행 기록 저장");
  const saved = await download;
  const savedPath = join(dir, "suite.json");
  await saved.saveAs(savedPath);
  await click("초기화");
  page.once("dialog", (d) => d.accept());
  await page.locator(".codebox input[type=file]").setInputFiles(savedPath);
  await page.getByText("테스트 3개 · 보조 파일 1개").waitFor();
  await run(3);
  console.log(
    "JS helper source, arguments and three file checks, project reload OK",
  );
  await page.locator(".codebox select").selectOption("python");
  await page
    .locator(".codebox textarea")
    .fill("import sys\nprint(sys.argv[1])");
  for (let i = 0; i < 2; i++) {
    await click("입출력 설정");
    await dialog
      .locator("textarea")
      .nth(1)
      .fill("arg" + i);
    await dialog
      .locator("textarea")
      .nth(2)
      .fill("arg" + i);
    await click("설정 적용");
    await run(1);
  }
  console.log("Python separate requests", pythonRequests);
  assert.equal(pythonRequests, 4);
  pythonRequests = 0;
  await click("입출력 설정");
  await click("테스트 추가");
  for (let i = 0; i < 2; i++) {
    const fields = dialog.locator("fieldset").nth(i).locator("textarea");
    await fields.nth(1).fill("arg" + i);
    await fields.nth(2).fill("arg" + i);
  }
  await click("설정 적용");
  await run(2);
  console.log("Python requests", pythonRequests);
  assert.equal(pythonRequests, 2);
  await page.locator(".codebox select").selectOption("typescript");
  await page.locator(".codebox textarea").fill("while(true){}");
  await click("▶ 실행");
  await click("■ 중지");
  assert.equal(await page.locator(".execution").textContent(), "실행 중지");
  await click("▶ 실행");
  await page.locator(".execution .failed").waitFor();
  assert.match(
    await page.locator(".execution").innerText(),
    /시간 초과|interrupted/,
  );
  await page.clock.install();
  await page.evaluate(() => window.openExample());
  await click("React 예시");
  await page.evaluate(() => {
    const buttons = Array.from(document.querySelectorAll("dialog button"));
    for (const label of ["실행", "실행 중지"])
      buttons.find((b) => b.textContent === label).click();
  });
  await page.waitForLoadState("networkidle");
  assert.equal(await dialog.locator("iframe").count(), 0);
  await click("실행");
  await page.frameLocator("dialog iframe").locator("h2").waitFor();
  assert.equal(
    await dialog.locator("iframe").getAttribute("sandbox"),
    "allow-scripts",
  );
  await page.clock.fastForward(61000);
  await dialog.getByText(/미리보기 시간 초과/).waitFor();
  assert.equal(await dialog.locator("iframe").count(), 0);
  console.log("TS stop, timeout, React cancel, sandbox and preview timeout OK");
} finally {
  await browser?.close();
  await server?.close();
  await rm(dir, { recursive: true, force: true });
}
