import { test } from "node:test";
import assert from "node:assert/strict";
import { createBookSearch } from "./search.ts";

const book = { key: "/works/OL1W", title: " 봄 ", author_name: [" Kim ", null, "Kim"] };

test("동시 검색과 캐시 결과는 수정해도 다른 화면에 전파되지 않는다", async () => {
  let calls = 0;
  const search = createBookSearch(async () => {
    calls++;
    return Response.json({docs:[book]});
  });
  const [a,b] = await Promise.all([search("봄"),search("봄".normalize("NFD"))]);
  a.docs[0].author_name.push("x");
  assert.deepEqual(b.docs[0].author_name, ["Kim"]);
  b.docs.length = 0;
  assert.equal((await search("봄")).docs[0].title,"봄");
  assert.equal(calls,1);
});

test("잘못된 응답은 재조회하고 빈 결과는 캐시한다", async () => {
  const pages = [{}, {docs:[null,{...book,title:"  "}]}, {docs:[]}];
  const search = createBookSearch(async () => Response.json(pages.shift()));
  await assert.rejects(search("a"),/응답/);
  for(let i=0;i<3;i++) assert.deepEqual(await search("a"),{docs:[]});
  assert.equal(pages.length,0);
});

test("최근 조회한 검색어는 32개 캐시 교체 후에도 유지한다", async () => {
  let calls=0;
  const search=createBookSearch(async()=>{ calls++; return Response.json({docs:[book]}); });
  await search(" ");
  await assert.rejects(search("a".repeat(501)));
  for(let i=0;i<32;i++) await search(String(i));
  await search("0");
  await search("32");
  await search("0");
  assert.equal(calls,33);
  await search("1");
  assert.equal(calls,34);
});
