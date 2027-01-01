import assert from "node:assert/strict";
import {gzipSync} from "node:zlib";
import {readFileSync} from "node:fs";
import {createLocale} from "./index.ts";

const date = new Date("2027-01-01T01:00:00Z");
const originals = {NumberFormat:Intl.NumberFormat, DateTimeFormat:Intl.DateTimeFormat};
const originalFetch = globalThis.fetch;
let requests = 0, reads = 0, builds = 0;
const storage = {getItem() { reads++; return "ko"; }};
const results = [];
function run(label, setup) {
  reads = builds = requests = 0;
  const render = setup();
  const output = Array.from({length:100},(_,i)=>render(i));
  results.push({label, reads, builds, requests});
  return output;
}
try {
  globalThis.fetch = () => {requests++; throw Error("unexpected fetch")};
  for (const [key, constructor] of Object.entries(originals)) {
    Intl[key] = new Proxy(constructor,{construct(target,args) {
      builds++;
      return Reflect.construct(target,args);
    }});
  }
  const baseline = run("uncached",()=>i=>{
    const locale = storage.getItem("osLanguage") + "-KR";
    return [
      new Intl.NumberFormat(locale).format(i),
      new Intl.NumberFormat(locale,{style:"currency",currency:"KRW"}).format(i),
      new Intl.DateTimeFormat(locale,{dateStyle:"medium",timeZone:"Asia/Seoul"}).format(date),
      new Intl.DateTimeFormat(locale,{timeStyle:"short",timeZone:"Asia/Seoul"}).format(date),
    ];
  });
  const optimized = run("shared",()=>{
    const locale = createLocale("en",storage);
    return i=>[locale.number(i),locale.currency(i,"KRW"),locale.date(date),locale.time(date)];
  });
  assert.deepEqual(optimized, baseline);
  assert.deepEqual(results.map(x=>[x.reads,x.builds,x.requests]),[[100,400,0],[1,4,0]]);
} finally {
  Object.assign(Intl, originals);
  globalThis.fetch = originalFetch;
}
console.table(results);
const source = readFileSync(new URL("./index.ts",import.meta.url));
console.log("TypeScript source bytes",source.length,"gzip",gzipSync(source).length);
