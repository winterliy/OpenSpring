// In-memory bundle, synthetic account and PostgREST responses. Block all other requests.
import { build } from "vite";
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { monthBounds } from "./records.ts";
const origin = "https://records.invalid";
const result = await build({
  configFile: false,
  logLevel: "error",
  publicDir: false,
  plugins: [
    {
      name: "private-fixture",
      enforce: "pre",
      resolveId(s) {
        if (s === "records-fixture" || /\/(cloud|runner|wiki)$/.test(s))
          return "\0" + s.split("/").pop();
      },
      load(id) {
        if (id === "\0records-fixture")
          return (
            'import {personal} from "' +
            resolve("my.ts") +
            '";import {planner} from "' +
            resolve("planner.ts") +
            '";window.openMode=mode=>personal(document.querySelector("main"),mode);window.trip=()=>planner(document.querySelector("main"),"train");'
          );
        if (id === "\0cloud")
          return 'import {createClient} from "@supabase/supabase-js";export const client=createClient(location.origin,"test",{auth:{persistSession:false,autoRefreshToken:false}}),currentMember=()=>({id:"member"}),account=()=>{};';
        if (id === "\0runner") return "export const codebox=()=>{}";
        if (id === "\0wiki") return "export const esc=x=>x;";
      },
    },
  ],
  build: {
    write: false,
    minify: false,
    rolldownOptions: { input: "records-fixture" },
  },
});
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    timezoneId: "UTC",
  });
  page.setDefaultTimeout(5000);
  page.on("pageerror", (e) => console.error(e.message));
  const month = new Date().toISOString().slice(0, 7);
  const [start, end] = monthBounds(month);
  const prior = Array.from({ length: 1500 }, (_, i) => ({
    id: String(i),
    title: "기록 " + i,
    body: "내용".repeat(20),
    amount: -1,
    day: i < 1000 ? "1999-01-01" : start,
  }));
  prior.push({
    id: "1500",
    title: "오래된 내역",
    body: "추가",
    amount: 1000,
    day: start,
  });
  let requests = 0,
    bytes = 0;
  const all = [],
    rpc = [],
    writes = [];
  await page.route("**/*", (r) => {
    const req = r.request(),
      u = new URL(req.url()),
      q = u.searchParams;
    if (u.origin !== origin) return r.abort();
    if (u.pathname === "/")
      return r.fulfill({ contentType: "text/html", body: "<main></main>" });
    if (u.pathname === "/rest/v1/rpc/notebook") {
      const args = req.postDataJSON();
      rpc.push(args);
      return r.fulfill({
        json:
          args.action === "list"
            ? [
                {
                  id: "copy",
                  guest: "friend",
                  mine: true,
                  label: "[일정 사본] 회의",
                  rev: 2,
                },
              ]
            : { id: "copy" },
      });
    }
    if (u.pathname !== "/rest/v1/personal_items") return r.abort();
    if (req.method() === "POST") {
      writes.push(req.postDataJSON());
      return r.fulfill({ json: [{ id: "new" }] });
    }
    const kind = q.get("kind");
    all.push(kind);
    if (kind === "eq.ledger") {
      assert.deepEqual(q.getAll("day"), ["lte." + end, "gte." + start]);
      const offset = Number(q.get("offset"));
      const eligible = prior.filter((row) => row.day >= start && row.day <= end);
      const data = eligible.slice(offset, offset + Math.min(250, Number(q.get("limit"))));
      const exact = req.headers().prefer?.includes("count=exact") ?? false;
      assert.equal(exact, offset === 0);
      requests++;
      bytes += Buffer.byteLength(JSON.stringify(data));
      return r.fulfill({
        json: data,
        headers: {
          "Content-Range": `${offset}-${offset + data.length - 1}/${exact ? eligible.length : "*"}`,
        },
      });
    }
    if (kind === "eq.calendar") {
      assert.match(q.get("or"), /day.gte/);
      return r.fulfill({
        json: [
          {
            id: "recurring",
            title: "반복",
            day: "2020-01-01",
            body: '[OS-cal-v1]{"rule":"daily"}\n회의',
          },
        ],
      });
    }
    if (kind === "eq.diary" && !q.has("day"))
      return r.fulfill({
        json: [
          { id: "old", title: "오래전", body: "물놀이", day: "2001-04-03" },
        ],
      });
    if (kind === "eq.memo") assert.equal(q.get("select"), "id,title,body");
    return r.fulfill({ json: [] });
  });
  await page.goto(origin);
  await page.addScriptTag({
    content: result.output.find((x) => x.isEntry).code,
    type: "module",
  });
  await page.waitForFunction(() => window.openMode);
  const mode = (name) => page.evaluate((s) => window.openMode(s), name);
  await mode("ledger");
  await page.getByText("1,000원", { exact: true }).waitFor();
  assert.equal(requests, 3);
  assert.equal(await page.locator(".item").count(), 50);
  const before = Buffer.byteLength(JSON.stringify(prior.slice(0, 1000)));
  assert.ok(bytes < before);
  console.log({ before, bytes, requests });
  await page.getByLabel("기간 예산", { exact: false }).fill("600");
  await page.getByLabel("기간 예산", { exact: false }).blur();
  await page.getByText("남은 예산 100원").waitFor();
  await page.locator("input[type=search]").fill("오래된");
  await page.getByText("오래된 내역").waitFor();
  assert.equal(requests, 3);
  await mode("calendar");
  await page.getByText("반복", { exact: true }).waitFor();
  assert.equal(await page.locator(".scheduled").count(), Number(end.slice(-2)));
  page.on("dialog", (dialog) => dialog.accept());
  await page.getByText("사본 공유", { exact: true }).click();
  await page.locator("dialog input").fill("friend");
  await page.locator("dialog .cloudPrimary").click();
  await page.locator("dialog").waitFor({ state: "hidden" });
  await page.getByText("공유 관리", { exact: true }).click();
  await page.getByText("공유 취소", { exact: true }).click();
  await page.getByText(/공유 취소됨/).waitFor();
  assert.deepEqual(
    rpc.map((x) => x.action),
    ["create", "list", "revoke"],
  );
  assert.equal(rpc[0].collaborator, "friend");
  assert.equal(rpc[2].book, "copy");
  await page.keyboard.press("Escape");
  await mode("diary");
  await page.getByText("이날 적은 내용이 없습니다.").waitFor();
  await page.getByText("전체 기간", { exact: true }).click();
  await page.locator("input[type=search]").fill("물놀이");
  await page.getByText("오래전", { exact: true }).waitFor();
  await mode("memo");
  await page.getByText("아직 저장한 항목이 없습니다.").waitFor();
  await page.getByText("＋ 메모 추가").click();
  await page.locator("dialog input").fill("메모 내용");
  await page.getByText("저장", { exact: true }).click();
  await page.getByText("메모 내용").waitFor();
  assert.equal(all.filter((k) => k === "eq.memo").length, 1);
  await page.evaluate(() => window.trip());
  await page.locator(".planner input").first().fill("서울");
  await page.locator(".planner input[type=date]").fill(start);
  await page.getByText("여행 수첩에 저장", { exact: true }).click();
  await page.getByText("내 계정에 저장했습니다.").waitFor();
  assert.equal(writes.at(-1).kind, "trip");
  assert.equal(writes.at(-1).day, start);
  console.log("offline browser checks OK");
} finally {
  await browser.close();
}
