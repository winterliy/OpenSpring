// Run from the project root. Pass an older blocks.ts path for a baseline.
import { chromium } from "playwright";
import { existsSync, readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import assert from "node:assert/strict";

const source = file => stripTypeScriptTypes(readFileSync(file,"utf8"))
  .replace(/^import .+$/gm,"").replace(/^export /gm,"");
// L's integrated dataset imports are absent in the isolated D worktree.
const deps = existsSync("modules/L/model.ts")
  ? `const {computeTable,number,projection}=(()=>{ ${source("modules/L/model.ts")}; return {computeTable,number,projection}; })();
     const {cards,editRow,groupsOf,modes}=(()=>{ ${source("modules/L/views.ts")}; return {cards,editRow,groupsOf,modes}; })();`
  : "";
const browser = await chromium.launch({headless:true});
try {
  for (const width of [320,390,760]) {
    const page = await browser.newPage({viewport:{width,height:844}});
    let requests=0;
    const errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    await page.route("**/*", r=>{requests++;return r.abort()});
    await page.setContent('<article><details open><summary>목차</summary><a href="#section0">1. 개요</a></details><blockquote id="section0">인용</blockquote></article>');
    for(const path of ["style.css","studio.css","rich.css","features.css"]) await page.addStyleTag({path});
    await page.addScriptTag({content:`
      const esc=s=>s,codebox=box=>{box.appendChild(document.createElement("div")).className="execution"};
      ${source(process.argv[2]||"blocks.ts")}
      window.drawRich=(()=>{${deps}${source("modules/D/cells.ts")}
${source("modules/D/cells.ts")}
${source("rich.ts")}; return richBlock;})();
    `});
    const stats=await page.evaluate(()=>{
      const article=document.querySelector("article");
      const add=()=>article.appendChild(document.createElement("div"));
      const long="OpenSpring".repeat(10);
      for(const kind of ["columns","callout","badges","faq","tabs","checklist"]) {
        const box=add();
        box.className="addon "+kind;
        drawRich(box,kind,[[long,long],["두번째","내용"]],"");
      }
      const table=add();
      table.className="addon dataset";
      drawRich(table,"dataset",[["점수:score(20,50)","추이"],["",""],["0","spark(1,,3)"],["75","spark(2,2,2)"],["","spark()"],["","spark(  )"]],"");
      const widget=add();
      components(widget,"meter | 진도 | 0 | 100 | 50\naccordion | 추가 | 항목:내용");
      let reads=0,groups=0,writes=0,deletes=0;
      const data=Array.from({length:60},(_,i)=>({name:"행"+i,state:"팀"+i,day:"2027-01-01"}));
      Object.defineProperty(window,"localStorage",{value:{
        getItem:()=>{reads++;return JSON.stringify(data)},
        setItem:()=>writes++, removeItem:()=>deletes++
      }});
      const parse=JSON.parse;
      JSON.parse=(raw)=>{
        const rows=parse(raw);
        for(const row of rows){
          const value=row.state;
          Object.defineProperty(row,"state",{get(){groups++;return value}});
        }
        return rows;
      };
      const db=add();
      components(db,"database | 목록 | 원본;대기;2027-01-01","sample");
      JSON.parse=parse;
      groups=0;
      const action=label=>[...db.querySelectorAll("button")].find(b=>b.textContent===label).click();
      action("보드");
      const visits=groups, cards=db.querySelectorAll(".item").length;
      window.confirm=()=>true;
      action("원본 복원");
      return {reads,visits,cards,writes,deletes,overflow:document.documentElement.scrollWidth-innerWidth};
    });
    assert.deepEqual(errors,[]);
    console.log({width,requests,...stats});
    if(!process.argv[2]){
      assert.deepEqual(stats,{reads:1,visits:60,cards:60,writes:0,deletes:1,overflow:0});
      assert.equal(requests,0);
      const cells=page.locator(".addon.dataset tbody tr td:nth-child(-n+2)");
      assert.equal(await cells.nth(0).evaluate(el=>el.className),"");
      assert.equal(await cells.nth(1).textContent(),"");
      assert.equal(await cells.nth(2).evaluate(el=>el.className),"bad");
      assert.equal(await cells.nth(3).textContent(),"잘못된 추이 값");
      assert.equal(await cells.nth(4).evaluate(el=>el.className),"ok");
      assert.equal(await cells.nth(5).locator("svg").getAttribute("aria-label"),"2 → 2 → 2");
      // Verify the integrated renderer actually calls the empty-cell handler.
      for (const i of [7, 9]) {
        assert.equal(await cells.nth(i).textContent(), "—");
        assert.equal(await cells.nth(i).getAttribute("aria-label"), "추이 데이터 없음");
      }
      await page.locator(".addon.tabs button").last().click();
      assert.equal(await page.locator(".addon.tabs p").textContent(),"내용");
      for(const sel of ["article > details",".addon.faq details",".widgets details"]){
        const details=page.locator(sel).first();
        const before=await details.evaluate(el=>el.open);
        await details.locator("summary").press("Enter");
        assert.equal(await details.evaluate(el=>el.open),!before);
      }
      assert.equal(await page.locator("meter").evaluate(el=>el.value),50);
    }
    await page.close();
  }
} finally {await browser.close()}
