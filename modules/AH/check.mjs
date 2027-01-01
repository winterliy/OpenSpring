// Run from the worktree root with Node 24. This fixture has no service dependencies.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {stripTypeScriptTypes} from "node:module";
import {runInNewContext} from "node:vm";
const read = p => readFileSync(p,"utf8");
const source = read("shell.ts");
const css = read("portal.css");
assert.doesNotMatch(source+css,/github(?:usercontent)?\.(?:com|io)|\bfetch\(/i);
for (const [name, brand] of [["openspring","OpenSpring"],["spring-writer","Spring Writer"]]) {
  const [light,dark] = ["","-dark"].map(s=>read("public/brand/"+name+s+".svg"));
  const box = svg=>svg.match(/viewBox="([^"]+)"/)[1];
  assert.equal(box(light),box(dark));
  assert.ok(css.includes('alt="'+brand+'"'));
  assert.ok(css.includes(name+'-dark.svg'));
  assert.doesNotMatch(light+dark,/\bhref=/);
}
assert.ok(css.includes(':not([data-mode="special"] .top *)'));
assert.ok(read("portal.ts").includes('["카페", "#cafe"'));
assert.ok(read("portal.ts").includes('["블로그", "#blog"'));
assert.ok(read("catalog.ts").includes("INAZINA Workspace"));
let scans=0;
function element(tag) {
  return {
    tag, nodes:[], scrollLeft:0, scrollWidth:500, clientWidth:300,
    querySelector(){scans++;throw Error("unexpected query")},
    append(...items){this.nodes.push(...items)},
    setAttribute(key,val){this[key]=val},
    getBoundingClientRect(){return tag==="nav"?{left:30,width:300}:{left:410,width:80}}
  };
}
const js=stripTypeScriptTypes(source.replace(/^import .*;$/gm,"").replaceAll("export function","function"));
const shell=runInNewContext(js+"\nshell",{document:{createElement:element}});
const host=element("main");
for(let i=0;i<100;i++){
  const heading=shell(host,"업무",{a:"메모",b:"<b>메일</b>"},"b","문서"+i,"<img>");
  const tabs=host.nodes.at(-2);
  assert.equal(heading,host.nodes.at(-1));
  assert.equal(heading.nodes[0].nodes[0].textContent,"문서"+i);
  assert.equal(heading.nodes[0].nodes[1].textContent,"<img>");
  assert.equal(tabs.nodes[1]["aria-current"],"page");
  assert.equal(tabs.nodes[1].textContent,"<b>메일</b>");
  assert.equal(tabs.scrollLeft,270);
}
assert.equal(shell(host,"업무",{},"a"),null);
assert.equal(scans,0);
console.log("101 shell renders, 0 selector queries; logos and service labels OK");

// Exercise the actual delegated handler without a browser.
class Anchor {
  focus(){focused=this}
}
let focused, direction="ltr";
const nav=host.nodes[0];
const a=new Anchor(), b=new Anchor();
Object.assign(a,{parentElement:nav,nextElementSibling:b});
Object.assign(b,{parentElement:nav,previousElementSibling:a});
Object.assign(nav,{firstElementChild:a,lastElementChild:b});
const run=runInNewContext("("+nav.onkeydown.toString()+")",{
  tabs:nav,HTMLAnchorElement:Anchor,getComputedStyle:()=>({direction})
});
function key(target,key,expected,extra={}){
 focused=null;
 let prevented=false;
 run({target,key,preventDefault(){prevented=true},...extra});
 assert.equal(focused,expected);
 assert.equal(prevented,!!expected);
}
key(a,"ArrowLeft",b);
key(b,"ArrowRight",a);
key(a,"End",b);
key(b,"Home",a);
key(a,"Enter",null);
for(const flag of ["isComposing","altKey","ctrlKey","shiftKey","metaKey","defaultPrevented"])
 key(a,"End",null,{[flag]:true});
direction="rtl";
key(a,"ArrowRight",b);
console.log("Keyboard navigation OK");
