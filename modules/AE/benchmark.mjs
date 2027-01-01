import assert from "node:assert/strict";
import { createClient } from "./sdk.mjs";
import { firstDocument } from "./example.mjs";
const baseUrl = "https://fixture.invalid";
const docs = Array.from({length:20}, (_,i)=>({
  title:"문서 "+i, revision:1, edited_at:"2027-01-01T00:00:00Z",
  source:"가".repeat(1024), author:"필명", summary:"요약",
}));
let bytes=0, requests=0;
async function mock(url) {
  const q=new URL(url).searchParams;
  const columns=q.get("select");
  const rows=docs.slice(0,Number(q.get("limit")||20));
  const json=JSON.stringify(columns==="*" ? rows : rows.map(row=>
    Object.fromEntries(columns.split(",").map(k=>[k,row[k]]))));
  requests++;
  bytes+=Buffer.byteLength(json);
  return new Response(json);
}
const run=fn=>Promise.all(Array.from({length:4},fn));
await run(()=>mock(baseUrl+"/rest/v1/wiki_current?select=*"));
const before={bytes,requests};
bytes=requests=0;
const wiki=createClient({baseUrl,fetch:mock});
const lists=await run(()=>wiki.list());
assert.equal(requests,1);
assert.equal(lists[0].length,20);
assert.ok(bytes<before.bytes);
console.log({before,after:{bytes,requests}});
assert.deepEqual(await firstDocument(baseUrl,"sb_publishable_fixture",mock),{
 title:docs[0].title, revision:1, edited_at:docs[0].edited_at, source:docs[0].source,
});
for(let i=1;i<60;i++) await wiki.list();
await assert.rejects(wiki.list(),{code:"RATE_LIMIT"});
