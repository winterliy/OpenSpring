import assert from "node:assert/strict";
import {test} from "node:test";
import {createBookSearch} from "./search.ts";
import {createLibrary} from "./library.ts";
test("같은 공개 도서 질의의 동시 요청 병합, 만료 및 전송량",async()=>{
  let calls=0,bytes=0,now=0;
  const book={key:"/works/OL12W",title:"봄",author_name:["Kim"],first_publish_year:2026};
  const payload=JSON.stringify({docs:[book,book]});
  const mock=async()=>{
    calls++;
    bytes+=Buffer.byteLength(payload);
    return new Response(payload);
  };
  const terms=["Spring","spring"," Spring ","SPRING"];
  for(const term of terms)await (await mock(term)).json();
  const before={calls,bytes};
  calls=bytes=0;
  const search=createBookSearch(mock,()=>now);
  const rows=await Promise.all(terms.map(search));
  assert(rows.every(r=>r.docs.length===1));
  console.log({before,after:{calls,bytes}});
  assert.equal(calls,1);assert.equal(bytes*4,before.bytes);
  await search("spring");assert.equal(calls,1);
  now=300001;await search("spring");assert.equal(calls,2);
});
test("실패는 캐싱하지 않으며 잘못된 외부 링크는 제외",async()=>{
  let n=0;
  const query=createBookSearch(async()=>++n===1?new Response("",{status:503}):Response.json({docs:[{key:"//other.invalid",title:"x"}]}));
  await assert.rejects(query("a"));
  assert.deepEqual(await query("a"),{docs:[]});
  assert.equal(n,2);
});
test("계정별 독서 기록 분리와 중복 저장 생략",()=>{
  const values=new Map();let writes=0;
  const store={getItem:k=>values.get(k)??null,setItem(k,v){writes++;values.set(k,v)}};
  const shelf=createLibrary(store,"one");
  const book={id:"b",title:"봄",author:"Kim"};
  shelf.saveBook(book);shelf.record("b",45);shelf.record("b",45);shelf.saveBook(book);
  assert.equal(writes,2);
  assert.equal(createLibrary(store,"one").books()[0].percent,45);
  assert.deepEqual(createLibrary(store,"two").books(),[]);
});
