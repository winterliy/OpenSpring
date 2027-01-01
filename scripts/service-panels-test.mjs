import { chromium } from "playwright";
import { preview } from "vite";
import assert from "node:assert/strict";
const server = await preview({preview:{host:"127.0.0.1",port:4203,strictPort:true}});
const browser = await chromium.launch({headless:true});
try {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", e=>errors.push(e.message));
  await page.route("**/*", r=>new URL(r.request().url()).hostname==="127.0.0.1" ? r.continue() : r.fulfill({json:[]}));
  await page.route("**/rest/v1/wiki_current**",r=>r.fulfill({json:[{title:"체험",source:"---\ntitle: 체험\n---\n본문",revision:1,edited_at:"2027-01-01"}]}));
  await page.goto("http://127.0.0.1:4203/");
  await page.waitForSelector("body[data-post-count]",{timeout:3000});
  for(const mode of "notifications language developers series clip live webtoon novel books shop market ads membership donate news stocks bank realty translate travel trip hotel tickets flight ship train bus food".split(" ")){
    await page.evaluate(m=>location.hash=m,mode);
    const panel = page.locator('[data-panel="'+mode+'"]');
    try {
      await panel.locator(":scope > *").first().waitFor({state:"attached",timeout:1800});
      assert.doesNotMatch(await panel.innerText({timeout:1000}),/추가 도구를 불러오지/);
    } catch { errors.push(mode); }
  }
  assert.deepEqual(errors,[]);
  console.log("Service panels OK");
} finally {await browser.close();server.httpServer.close();}
