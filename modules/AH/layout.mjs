// MAIN supplies its dedicated Playwright Chromium page. No browser launch here.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
export async function checkLayout(page){
const read = path => readFileSync(new URL("../../" + path, import.meta.url), "utf8");
// A blank page has no site base URL. Use local SVGs under the fixture's data-only CSP.
const asset = name => "data:image/svg+xml;base64," +
  Buffer.from(read("public/brand/" + name)).toString("base64") + "#" + name;
const styles = ["style","cloud","my","hub","portal"]
  .map(s => read(s + ".css")).join("\n")
  .replace(/"\/brand\/([a-z-]+\.svg)"/g, (_, name) => JSON.stringify(asset(name)));
const logo = `<img src="${asset("openspring.svg")}" class="wordmark" alt="OpenSpring">`;
const glyph='<svg></svg>';
const html=`<!doctype html><meta charset=utf-8><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:"><style>${styles}</style>
<header><div class=top><a>${glyph}</a><a class=brand>${logo}</a><a class=help>고객센터</a><a href="#stars">${glyph}</a><button id=quickOpen>${glyph}</button><button id=settings>${glyph}</button><button data-account>내 계정</button></div></header>
<main><div class="directory"><div><h1>전체서비스</h1><button>가나다순</button><button>주제별</button><input type="search"></div><div class="directoryList"><div><a>INAZINA Workspace ↗</a><a>게시판 · 광장</a></div></div></div><div class="panel login signedIn"><div class=profileRow><button class=initial>A</button><div><small>longaccountname@example.invalid</small><div class=profileLinks><a>즐겨찾기 123</a><a>구독 45</a></div></div><button class=signOut>로그아웃</button></div></div>
<h1 class=writerTitle><img class=wordmark alt="Spring Writer" src="${asset("spring-writer.svg")}"></h1></main>
<script>
{
let failures=[];
const check=(ok,msg)=>{if(!ok) failures.push(msg)};
for(const theme of ['dark','light'])for(const mode of ['special','home']){
 document.documentElement.dataset.theme=theme;
 document.body.dataset.mode=mode;
 for(const id of ['.directory','.directoryList a','.top','.profileRow','.profileLinks','#quickOpen','#settings','[data-account]']){
 const el=document.querySelector(id);
 check(el.scrollWidth<=el.clientWidth+1 && el.clientWidth>0,id+' '+mode+' overflow');
 }
 const dark=sel=>getComputedStyle(document.querySelector(sel)).content.includes('-dark.svg');
 check(dark('.brand img')===(theme==='dark'&&mode==='home'),'header logo');
 check(dark('.writerTitle img')===(theme==='dark'),'writer logo');
 check(document.body.scrollWidth<=innerWidth,'body overflow');
}
document.title=innerWidth+" "+(failures.length?failures.join(", "):"PASS");
}
</script>`;
for(const width of [320,365,366,390,430,768,1280]){
 await page.setViewportSize({width,height:860});
 await page.setContent(html);
 if (width === 320) {
   const images = [...html.matchAll(/data:image\/svg\+xml;base64,[A-Za-z0-9+/=]+#[a-z-]+\.svg/g)].map(m => m[0]);
   assert.equal(new Set(images).size, 4);
   await page.evaluate(async sources => {
     await Promise.all(sources.map(async src => {
       const image = new Image();
       image.src = src;
       await image.decode();
     }));
   }, images);
 }
 assert.equal(await page.title(),width+" PASS");
}
}
