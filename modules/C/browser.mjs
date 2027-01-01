// Run from the project root. All responses, including notebook RPCs, stay in memory.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { readFile } from "node:fs/promises";
const req = createRequire(import.meta.url);
const { chromium } = req("playwright");
const { rolldown } = await import(req.resolve("rolldown"));
const mocks = {
  "./cloud":
    'export const client={rpc:(...args)=>window.rpc(...args)},currentMember=()=>({id:"mock"}),account=()=>{};',
  "./portal": "export const references=()=>[]",
  "./runner": "export const codebox=()=>{}",
  "./addons": "export const addon=()=>{}",
  "./media": "export const media=()=>{}, enhance=()=>{}",
  "./playground": "export const playground=()=>{}",
  "./studio.css": "",
  pptxgenjs: "export default class {}",
};
const bundle = await rolldown({
  input: resolve("authoring.ts"),
  platform: "browser",
  resolve: {
    modules: [
      dirname(dirname(req.resolve("playwright/package.json"))),
      "node_modules",
    ],
  },
  plugins: [
    {
      name: "mock-io",
      resolveId(id) {
        if (Object.hasOwn(mocks, id)) return "\0" + id + ".js";
      },
      load(id) {
        if (id === resolve("authoring.ts") && process.env.WRITER_BASELINE)
          return readFile(process.env.WRITER_BASELINE, "utf8");
        if (id.startsWith("\0")) return mocks[id.slice(1, -3)];
      },
    },
  ],
});
const { output } = await bundle.generate({
  format: "iife",
  name: "Writer",
  codeSplitting: false,
});
await bundle.close();
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(4000);
  page.on("pageerror", console.error);
  await page.route("**/*", (r) =>
    r.fulfill({
      contentType: "text/html",
      body: '<textarea id="draft"></textarea><div id="tools"></div>',
    }),
  );
  await page.goto("http://writer.invalid/");
  await page.addStyleTag({ content: await readFile("studio.css", "utf8") });
  await page.addScriptTag({
    content: output.find((o) => o.type === "chunk").code,
  });
  const text =
    "---\ntitle: 봄\n---\n첫째\n\n\n[[문서]]\n\n```js\n1\n\n2\n```\n";
  await page.evaluate((text) => {
    const area = document.querySelector("#draft");
    area.value = text;
    window.calls = [];
    text = "x".repeat(102400);
    window.rpc = async (_, arg) => {
      const op = arg.action || "save";
      window.calls.push(op);
      await new Promise((done) => setTimeout(done, 40));
      const row = { id: "c", rev: 1, label: "봄", mine: true };
      if (op === "list") return { data: [row] };
      if (op === "save" && window.forceConflict) {
        window.forceConflict = false;
        return { error: { message: "CONFLICT" } };
      }
      return {
        data: {
          ...row,
          body: op === "save" ? area.value : text,
          rev: op === "save" ? 2 : 1,
        },
      };
    };
    Writer.workshop(
      area,
      () => {},
      [],
      "test",
      document.querySelector("#tools"),
    );
  }, text);
  const draft = page.locator("#draft");
  const click = async (name) =>
    page.getByRole("button", { name, exact: true }).last().click();
  if (!process.env.WRITER_BASELINE) {
    await click("블록 이동");
    await click("1번 블록 아래로");
    await click("이동 취소");
    assert.equal(
      await page.getByRole("button", { name: "이동 적용" }).isDisabled(),
      true,
    );
    await click("1번 블록 아래로");
    await click("이동 적용");
    assert.equal(
      await draft.inputValue(),
      text.replace("첫째\n\n\n[[문서]]", "[[문서]]\n\n\n첫째"),
    );
    await draft.fill(text);
    await draft.evaluate((a) =>
      a.setSelectionRange(a.value.indexOf("첫째"), a.value.indexOf("첫째") + 2),
    );
    await click("시각 편집");
    await page.locator(".visualSheet").fill("수정");
    await page.locator(".writerPicker").selectOption("1");
    await page.locator(".writerRaw").fill("[[새 문서]]");
    await click("변환 결과 확인");
    await click("원문에 적용");
    assert.equal(
      await draft.inputValue(),
      text.replace("첫째", "수정").replace("[[문서]]", "[[새 문서]]"),
    );
    await draft.fill("본문\n[[열림");
    await click("게시 전 검사");
    await click("닫기 기호 추가 · ]]");
    assert.equal(await draft.inputValue(), "본문\n[[열림]]");
    await draft.fill("본문 /접");
    await draft.press("Control+Space");
    await click("접기");
    assert.match(await draft.inputValue(), /^본문 \{\{\{#!folding/);
  }
  async function load() {
    await click("클라우드 초안");
    const open = page.getByText("비교 및 열기", { exact: true });
    await open.evaluate((b) => {
      b.click();
      b.click();
    });
    await click("Writer로 불러오기");
  }
  await load();
  const previous = Boolean(process.env.WRITER_BASELINE);
  assert.deepEqual(
    await page.evaluate(() => window.calls),
    previous ? ["list", "read", "read"] : ["list", "read"],
  );
  console.log("double-click calls", await page.evaluate(() => window.calls));
  if (previous)
    await page.evaluate(() =>
      document.querySelectorAll("dialog[open]").forEach((d) => d.close()),
    );
  for (const conflict of previous ? [false] : [false, true]) {
    await draft.fill("x".repeat(102400) + "\n변경");
    await page.evaluate((v) => {
      window.forceConflict = v;
      window.calls = [];
    }, conflict);
    await click("클라우드 초안");
    await click("현재 내용 저장");
    await page.getByText(/변경 구간/).waitFor();
    assert.deepEqual(
      await page.evaluate(() => window.calls),
      previous
        ? ["list", "read", "save", "list"]
        : conflict
          ? ["list", "save", "read", "save", "list"]
          : ["list", "save", "list"],
    );
    console.log(
      conflict ? "conflict" : "regular save",
      await page.evaluate(() => window.calls),
      "100 KiB read bodies: ",
      await page.evaluate(
        () => window.calls.filter((c) => c === "read").length * 102400,
      ),
    );
    await click("닫기");
    if (!conflict && !previous) await load();
  }
  if (!previous)
    console.log(
      "Writer browser OK: block, visual, fix, completion, duplicate read, conditional save and conflict retry",
    );
} finally {
  await browser.close();
}
