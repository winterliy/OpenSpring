import { checkIncludes } from "../modules/A/fixtures.mjs";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { createServer } from "vite";

const server = await createServer({
  configFile: false,
  server: { host: "127.0.0.1", port: 0, watch: null },
  optimizeDeps: { noDiscovery: true },
});
let browser;
try {
  await server.listen();
  browser = await chromium.launch({ channel: "chrome" });
  const page = await browser.newPage();
  await page.route("**/wiki-inline-test", (route) =>
    route.fulfill({ contentType: "text/html", body: "<article></article>" }),
  );
  await page.goto(server.resolvedUrls.local[0] + "wiki-inline-test");
  const result = await page.evaluate(async () => {
    const { render } = await import("/wiki.ts");
    const article = document.querySelector("article");
    await render(
      article,
      [
        "앞 --한글 **강조**-- 뒤 --다음-- ~~마크다운~~",
        "\\--그대로--",
        "`--코드--`",
        "[링크](https://example.org/--slug--)",
        "--1 < 2 & 3 > 2--",
        "--공백 없음--",
        "-- 띄운 대시 --",
        "--미완성",
        "",
        "---",
        "",
        "```",
        "--블록--",
        "```",
      ].join("\n"),
      () => null,
    );
    return {
      deleted: Array.from(
        article.querySelectorAll("del"),
        (el) => el.textContent,
      ),
      bold: article.querySelector("del strong")?.textContent,
      code: Array.from(article.querySelectorAll("code"), (el) =>
        el.textContent.trim(),
      ),
      link: article.querySelector("a")?.href,
      separators: article.querySelectorAll("hr").length,
    };
  });
  assert.deepEqual(result, {
    deleted: ["한글 강조", "다음", "마크다운", "1 < 2 & 3 > 2", "공백 없음"],
    bold: "강조",
    code: ["--코드--", "--블록--"],
    link: "https://example.org/--slug--",
    separators: 1,
  });
  await checkIncludes(page);
  console.log("wiki inline renderer OK");
} finally {
  await browser?.close();
  await server.close();
}
