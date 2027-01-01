// Run from the project root with Node 24 and Playwright Chromium (MAIN only).
// No app bootstrap, SQL worker, network requests or real clipboard writes.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { chromium } from "playwright";

const source = stripTypeScriptTypes(readFileSync("blocks.ts", "utf8"))
  .replace(/^import .*from ["']\.\/(runner|wiki)["'];?$/gm, "")
  .replace(/^import ["']\.\/studio\.css["'];?$/gm, "")
  .replace(/^export /gm, "");
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.route("**/*", r => r.abort());
  await page.setContent('<button id="before">시작</button><main></main><button id="after">끝</button>');
  for (const path of ["style.css", "studio.css", "features.css"])
    await page.addStyleTag({ path });
  await page.addScriptTag({ content: `
    Object.defineProperty(navigator, "clipboard", { value: { writeText: async () => {} } });
    const codebox = () => {};
    const esc = text => {
      const span = document.createElement("span");
      span.textContent = text;
      return span.innerHTML;
    };
    ${source}
    window.examples = Object.values(samples);
    window.renderExample = line => {
      const box = document.querySelector("main");
      box.replaceChildren();
      components(box, line);
      document.getElementById("before").focus();
    };
  ` });
  const examples = await page.evaluate(() => window.examples);
  assert.equal(new Set(examples.map(s => s.split("|")[0].trim())).size, 42);
  const press = key => page.keyboard.press(key);
  const focus = selector => page.evaluate(s => document.activeElement.matches(s), selector);
  const group = page.locator("main fieldset");
  const output = group.locator("output").first();
  const inputs = group.locator("input");
  const first = inputs.first();
  for (const line of examples) {
    const kind = line.split("|")[0].trim();
    await page.evaluate(s => window.renderExample(s), line);
    await press("Tab");
    if (["meter", "alert", "badge", "empty"].includes(kind)) {
      assert(await focus("#after"), kind + " should skip static content");
      assert((await group.innerText()).trim());
      continue;
    }
    assert(await focus("main *"), kind + " should be reachable via Tab");
    switch (kind) {
      case "database":
        await press("Tab");
        await press("Enter");
        assert(await focus("button[aria-pressed=true]"));
        assert(await group.locator(".lanes").isVisible());
        break;
      case "slider":
      case "split":
        await press("End");
        assert.equal(await first.inputValue(), kind === "slider" ? "200" : "85");
        break;
      case "range":
        await press("End");
        await press("Tab");
        await press("Home");
        assert.equal(await output.textContent(), "300 – 300");
        break;
      case "stepper":
        await press("Enter");
        assert.equal(await first.inputValue(), "1");
        await press("Tab");
        await press("ArrowUp");
        assert.equal(await first.inputValue(), "2");
        break;
      case "date":
      case "dates":
      case "color":
        assert(await focus("input[type=" + (kind === "dates" ? "date" : kind) + "]"));
        await press("Shift+Tab");
        assert(await focus("#before"), kind);
        break;
      case "text":
      case "textarea":
      case "combo":
        await page.keyboard.type("spring");
        assert.equal(await group.locator("input,textarea").inputValue(), "spring");
        break;
      case "file": {
        await first.evaluate(input => input.addEventListener("click", e => {
          e.preventDefault();
          input.dataset.activated = String(e.isTrusted);
        }, { once: true }));
        await press("Enter");
        assert.equal(await first.getAttribute("data-activated"), "true");
        await first.setInputFiles({name:"test.txt",mimeType:"text/plain",buffer:Buffer.from("abc")});
        assert.match(await output.textContent(), /test.txt.*3 B/);
        break;
      }
      case "radio":
      case "check":
      case "switch":
        await press("Space");
        assert(await first.isChecked(), kind);
        if (kind === "radio") {
          await press("ArrowRight");
          assert(await inputs.nth(1).isChecked());
        }
        break;
      case "select":
        await press("e");
        assert.equal(await group.locator("select").inputValue(), "English");
        break;
      case "tags":
        await press("Space");
        assert(await focus("[aria-pressed=true]"));
        break;
      case "tabs":
      case "segment": {
        const initial = await output.textContent();
        await press("ArrowRight");
        assert.notEqual(await output.textContent(), initial, kind);
        await press("Home");
        assert.equal(await output.textContent(), initial);
        await press("End");
        await press("ArrowRight");
        assert.equal(await output.textContent(), initial);
        break;
      }
      case "accordion":
        await press("Enter");
        assert.equal(await group.locator("details[open]").count(), 1);
        break;
      case "steps":
      case "tour":
      case "carousel":
      case "pages":
        await press("Enter");
        assert.match(await output.textContent(), /^2 /);
        if (kind === "steps" || kind === "tour") await press("Enter");
        assert.equal(await page.evaluate(() => document.activeElement.textContent), "이전");
        break;
      case "bottom":
      case "side":
      case "dialog":
      case "coach":
      case "splash":
        await press("Enter");
        assert(await focus("dialog[open] *"), kind);
        await press("Escape");
        assert(await focus("main button"), kind + " should restore focus");
        break;
      case "hint":
      case "tooltip":
      case "popover":
      case "menu":
        if (kind !== "tooltip") await press("Enter");
        if (kind !== "tooltip") await group.locator("[aria-expanded=true]").waitFor();
        assert(await group.locator(":popover-open").count(), kind);
        await press("Escape");
        assert.equal(await group.locator(":popover-open").count(), 0);
        break;
      case "toast":
      case "snack":
        await press("Enter");
        assert(await page.locator(".osToast[role=status]").isVisible(), kind);
        if (kind === "snack") {
          assert(await focus(".osToast button"));
          await press("Enter");
          assert(await focus("main button"));
          assert.equal(await output.textContent(), "");
        }
        break;
      case "spinner":
        await press("Enter");
        assert(await focus("[aria-disabled=true]"));
        await page.waitForFunction(() => document.querySelector("main output").textContent === "완료");
        assert(await focus("main button"));
        break;
      case "crumbs":
      case "rail":
        await press("Enter");
        assert.equal(await page.evaluate(() => location.hash), "#w/OpenSpring");
        await page.evaluate(() => { location.hash = ""; });
        break;
      default: assert.fail("Missing keyboard scenario for " + kind);
    }
  }
  assert.deepEqual(errors, []);
  console.log("Keyboard checks OK · 38 interactive and 4 static examples · 390px");
} finally {
  await browser.close();
}
