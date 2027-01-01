import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { chromium } from "playwright";
import {
  pack,
  unpack,
  contacts,
  mailboxKey,
  loadFlags,
  sameIds,
} from "./model.ts";
assert.equal(mailboxKey("a", "mail") === mailboxKey("b", "mail"), false);
assert.deepEqual(loadFlags("not-json").size, 0);
assert.equal(sameIds([{ id: "x" }], [{ id: "z" }]), false);
assert.equal(
  contacts("회원-test\t친구\n회원-test\t팀\n회원-old\n잘못된 형식", [
    "회원-old",
  ]).skipped,
  3,
);
const file = { name: "test.txt", text: "<img src=x>안녕" };
assert.deepEqual(unpack(pack("본문", file)), { message: "본문", file });
assert.throws(() => pack("본문", { ...file, text: "가".repeat(5000) }));
const code = (p) =>
  stripTypeScriptTypes(readFileSync(p, "utf8"))
    .replace(/^import [^;]+;/gm, "")
    .replace(/^export /gm, "");
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage();
  await page.route("**/*", (route) =>
    route.fulfill({ contentType: "text/html", body: "<main></main>" }),
  );
  await page.goto("https://fixture.invalid/");
  await page.addScriptTag({
    content:
      `
const currentMember=()=>({id:"test"});
const names={mail:"메일"},gate=()=>null,avatar=()=>"",esc=x=>x,toast=()=>{};
let tick,now=0;Date.now=()=>now;window.setInterval=fn=>tick=fn;
const btn=(label,fn)=>{const b=document.createElement("button"); b.textContent=label; b.onclick=fn;return b;};
const empty=label=>btn(label,()=>{});
const split=h=>{const a=document.createElement("div"),b=document.createElement("div"); h.append(a,b);return [a,b];};
const modal=()=>{const d=document.createElement("dialog");document.body.append(d);d.showModal();return d;};
const requests=[];
const rows=Array.from({length:100},(_,i)=>({id:String(i).padStart(36,"0"),sender:"회원-peer",recipient:"회원-test",channel:"chat",subject:"",body:"x".repeat(400),created_at:"2027-01-01T00:00:00Z"}));
const client={rpc:async name=>name==="portal_identity"?{data:"회원-test"}:{data:null,error:{code:"PGRST202"}},from:()=>({
select(fields){this.fields=fields;return this},eq(){return this},limit(){return this},order(){return this},or(){return this},
then(resolve){const data=rows.map(row=>Object.fromEntries(this.fields.split(",").map(k=>[k,row[k]])));requests.push(new TextEncoder().encode(JSON.stringify(data)).length);resolve({data})}
})};
` +
      code("modules/Q/model.ts") +
      "\n" +
      code("inbox.ts"),
  });
  const report = await page.evaluate(async () => {
    const flush = () => new Promise((r) => setTimeout(r, 0));
    const host = document.querySelector("main");
    await inbox(host, "chat", "회원-peer");
    await flush();
    for (now = 5000; now <= 60000; now += 5000) {
      tick();
      await flush();
    }
    const bytes = (x) => new TextEncoder().encode(JSON.stringify(x)).length;
    const result = {
      before: 13 * bytes(rows),
      after: requests.reduce((a, b) => a + b, 0),
      requests: requests.length,
    };
    rows.shift();
    now += 25000;
    tick();
    await flush();
    result.remaining = host.querySelectorAll(".bubble").length;
    return result;
  });
  assert.equal(report.remaining, 99);
  assert.ok(report.requests <= 6 && report.after < report.before / 4);
  console.log(report);
  await page.evaluate(
    async (msg) => {
      const host = document.querySelector("main");
      host.replaceChildren();
      rows.splice(1);
      rows[0].body = msg;
      await inbox(host, "mail", "");
    },
    pack("받은 메일", file),
  );
  await page
    .getByText("텍스트 첨부 열기", { exact: false })
    .click({ timeout: 3000 });
  assert.equal(await page.locator("dialog pre").textContent(), file.text);
  assert.equal(await page.locator("dialog img").count(), 0);
  await page.keyboard.press("Escape");
  await page.getByText("읽음으로 표시", { exact: true }).click();
  await page.getByText("보관", { exact: true }).click();
  assert.equal(await page.locator(".hubBody").count(), 0);
  await page.getByText("보관함", { exact: true }).click();
  await page
    .getByText("안 읽음으로 표시", { exact: true })
    .waitFor({ timeout: 3000 });
  console.log("offline inbox checks OK");
} finally {
  await browser.close();
}
