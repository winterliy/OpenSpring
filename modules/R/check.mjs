import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { stripTypeScriptTypes } from "node:module";
import { parseForm, summarize } from "./forms.ts";
import { lesson } from "./education.ts";

const source = "단일|참석|예|아니요\n?1=예|복수|요일|월|화\n?2=월|설명";
const qs = parseForm(source);
assert.throws(() => parseForm("?1=예|자기 참조"));
assert.throws(() => parseForm("단일|질문|가|가"));
assert.throws(() => lesson("시험|제목|3|예|아니요"));
const [first, second, last] = summarize(qs, [
  {
    body:
      qs[0].raw +
      " → 예\n" +
      qs[1].raw +
      " → 월, 화\n" +
      qs[2].raw +
      " → A → B",
  },
  { body: qs[0].raw + " → 아니요\n" + qs[1].raw + " → 월" },
]);
assert.equal(first.size, 2);
assert.equal(second.get("월"), 1);
assert.equal(second.get("화"), 1);
assert.equal(last.get("A → B"), 1);
const rows = Array.from({ length: 300 }, (_, i) => ({
  id: String(i),
  sender: "회원" + i,
  created_at: "2027-01-01T00:00:00Z",
  body: "희망 도서 → 책 한 권",
  recipient: "등록자",
  channel: "response",
  subject: "",
  entry: "01234567-0123-0123-0123-012345678901",
}));
const bytes = (data) => Buffer.byteLength(JSON.stringify(data));
const selected = rows.map(({ id, sender, created_at, body }) => ({
  id,
  sender,
  created_at,
  body,
}));
assert(bytes(selected) < bytes(rows));
console.log("300 responses, UTF-8 JSON bytes", bytes(rows), bytes(selected));
const compiled = [
  "modules/R/knowledge",
  "modules/R/forms",
  "modules/R/education",
  "publish",
  "forum",
]
  .map((path) => {
    const js = stripTypeScriptTypes(readFileSync(path + ".ts", "utf8"));
    const exposed = Array.from(
      js.matchAll(/^export (?:async )?(?:function|const) (\w+)/gm),
      (m) => m[1],
    );
    return (
      "(()=>{" +
      js
        .replace(/^import (\{[^}]+\}) from [^;]+;/gm, "const $1=window.app;")
        .replace(/^export /gm, "") +
      "\nObject.assign(window.app,{" +
      exposed.join(",") +
      "})})() ;"
    );
  })
  .join("\n");
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(3000);
  await page.route("**/*", (r) => r.abort());
  await page.route("https://example.invalid/", (r) =>
    r.fulfill({ contentType: "text/html", body: "<main></main>" }),
  );
  await page.goto("https://example.invalid/");
  await page.evaluate(
    ({ source, rows }) => {
      window.logs = [];
      window.posts = [];
      window.app = {
        btn: (text, fn) => {
          let b = document.createElement("button");
          b.textContent = text;
          b.onclick = fn;
          return b;
        },
        esc: String,
        url: encodeURIComponent,
        avatar: () => "",
        names: { forms: "폼", qa: "궁금해" },
        empty: String,
        gate: String,
        saveButton: () => "",
        toast: (text) => (window.message = text),
        currentMember: () => (window.me ? { id: window.me } : null),
        client: {
          rpc: async (name) => {
            logs.push([name]);
            return { data: window.me, error: name === "wiki_admin" };
          },
          from: (table) => {
            const log = [table];
            logs.push(log);
            const q = {
              select(fields) {
                log.push(fields);
                return q;
              },
              eq(k, v) {
                log.push(k + "=" + v);
                return q;
              },
              order() {
                return q;
              },
              limit(n) {
                log.push(n);
                return q;
              },
              overrideTypes() {
                return q;
              },
              single() {
                return q;
              },
              is(k, v) {
                log.push(k + "=" + v);
                return q;
              },
              insert(x) {
                posts.push(x);
                return { error: null };
              },
              then(done) {
                const topic = {
                  id: "abc",
                  title: "독서",
                  body: source,
                  author: "등록자",
                  created_at: "2027-01-01",
                  resource: "",
                };
                done({
                  data:
                    table === "portal_entries"
                      ? log.includes("id=abc")
                        ? topic
                        : [topic]
                      : table === "wiki_posts"
                        ? log.includes("parent=null")
                          ? { ...topic, category: "help", subject: "문의" }
                          : [{ author: "회원", body: "답변" }]
                        : rows,
                  error: null,
                });
              },
            };
            return q;
          },
        },
      };
      window.render = async (me, kind = "forms", id = "abc") => {
        window.logs = [];
        window.me = me;
        const host = document.createElement("main");
        document.querySelector("main").replaceWith(host);
        await app.publish(host, kind, id);
        return logs;
      };
    },
    { source, rows: selected },
  );
  await page.addScriptTag({ content: compiled });
  const calls = await page.evaluate(() => render("등록자"));
  assert.equal(calls.filter((x) => x[0] === "portal_letters").length, 1);
  await page.getByText("응답 내려받기", { exact: true }).click();
  assert.equal(await page.evaluate(() => logs.length), calls.length);
  const form = page.locator("main form");
  await form.getByLabel("예", { exact: true }).check();
  await form.getByLabel("월", { exact: true }).check();
  await form.locator("textarea").fill("숨김");
  await form.getByLabel("아니요", { exact: true }).check();
  assert.equal(await form.locator("textarea").inputValue(), "");
  await form.getByText("비공개 응답 제출").click();
  assert.equal(
    await page.evaluate(() => posts[0].body),
    qs[0].raw + " → 아니요",
  );
  const member = await page.evaluate(() => render("참여자"));
  assert(member.some((r) => r.includes("sender=참여자") && r.includes(1)));
  assert.equal(await page.getByText("응답 내려받기").count(), 0);
  assert.equal(await page.locator(".replies .hubBody").count(), 0);
  await page.evaluate(() => render("회원7"));
  assert.deepEqual(
    await page.locator(".replies .hubBody strong").allTextContents(),
    ["회원7"],
  );
  const guest = await page.evaluate(() => render(null));
  assert.equal(guest.length, 1);
  const list = await page.evaluate(() => render("등록자", "forms", ""));
  assert.equal(list.length, 1);
  const qa = await page.evaluate(() => render(null, "qa"));
  assert.equal(qa.length, 2);
  assert(qa.some((row) => row[1]?.includes("accepted_replies(question)")));
  await page.evaluate(() =>
    app.community(
      document.querySelector("main"),
      "thread",
      "01234567-0123-0123-0123-012345678901",
    ),
  );
  await page
    .getByText("회원 답변 1건", { exact: false })
    .waitFor({ timeout: 2000 });
  await page.evaluate(() =>
    app.learn(
      document.querySelector("main"),
      "본문\n시험|질문|2|오답|정답",
      "test",
    ),
  );
  await page.getByLabel("학습 자료를 읽었습니다.").check();
  await page.getByLabel("오답", { exact: true }).check();
  await page.getByText("시험 채점").click();
  assert.match(
    await page.locator("form output").last().innerText(),
    /다시 도전/,
  );
  await page.getByLabel("정답", { exact: true }).check();
  await page.getByText("시험 채점").click();
  assert.match(
    await page.locator("form output").last().innerText(),
    /수료 완료/,
  );
  await page.evaluate(() =>
    app.learn(
      document.querySelector("main"),
      "본문\n시험|질문|2|오답|정답",
      "test",
    ),
  );
  assert.match(
    await page.locator("form output").last().innerText(),
    /수료 완료/,
  );
  console.log(
    "Mocked DOM OK; calls list 2→1, guest form 2→1, owner with export 4→3, guest QA 3→2",
  );
} finally {
  await browser.close();
}
