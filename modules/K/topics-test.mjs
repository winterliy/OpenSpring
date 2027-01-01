import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
import vm from 'node:vm';
const source=readFileSync('topics.ts','utf8').replace(/^import .*$/gm,'').replaceAll('export function','function');
const nodes=new Map();
const timers=new Map();
let time=0, reads=0,writes=[],panel;
const storage=new Map();
const context=vm.createContext({
  currentMember:()=>({id:'a'}),
  localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},
  document:{querySelector:()=>panel,hidden:false,addEventListener(){},removeEventListener(){}},
  Date:{now:()=>time},
  window:{addEventListener:(k,f)=>context[k]=f,removeEventListener:k=>delete context[k],setTimeout:(fn,ms)=>{timers.set(fn,ms);return fn}},
  setInterval:()=>1,clearInterval(){},clearTimeout:fn=>timers.delete(fn),
  client:{rpc:async (name,args)=>{
    if(name==='hot_topics'){reads++;return {data:[]}}
    writes.push(args.topic_name);return {};
  }},
});
vm.runInContext(stripTypeScriptTypes(source),context);
const flush=()=>new Promise(resolve=>setImmediate(resolve));
function open(){
 if(panel)panel.isConnected=false;
 nodes.clear();
 panel={isConnected:true,querySelector:key=>{
  if(!nodes.has(key))nodes.set(key,{replaceChildren(){},childElementCount:0});
  return nodes.get(key);
 }};
 context.trends();
}
open();open();open();await flush();
time=30000;open();await flush();
console.log('four mounts, hot_topics requests:',reads);
if(process.argv.includes('--baseline'))process.exit(0);
assert.equal(reads,1);
assert.equal([...timers.values()].at(-1),30000);
time=60000;open();await flush();
assert.equal(reads,2);
const toggle=nodes.get('input');
storage.set("os:trends:a","on");
context.storage({key:"os:trends:a"});
assert.equal(toggle.checked,true);
storage.clear();
context.storage({key:null});
assert.equal(toggle.checked,false);
context.vote('미동의');
toggle.checked=true;await toggle.onchange();
context.vote('문법');context.vote('문법');await flush();
toggle.checked=false;await toggle.onchange();await flush();
context.vote('중지');await flush();
assert.deepEqual(writes,['문법',null]);
assert.equal(reads,3);
context.document.hidden=true;time+=60000;open();await flush();
assert.equal(reads,3);
console.log('expiry, duplicate votes, consent withdrawal, hidden tab OK');
