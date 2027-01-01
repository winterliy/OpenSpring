import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { exactTier, koreanKeys, linkBoost, norm, synonyms, titleIndex, titleMatch } from "./ranking.ts";
import { publicSearchJSON } from "./requests.ts";

test("제목과 같은 별칭보다 실제 제목을 먼저 표시하고 역링크 보너스는 12점으로 제한한다", () => {
  const candidates = [
    ["가 나", [], 3],
    ["다른 글", ["가나"], 5000],
    ["가나", [], 0],
  ].map(([title, aliases, n]) => ({
    title,
    score: titleMatch(titleIndex(title, aliases), "가나", [], "", false) + linkBoost(n),
    tier: exactTier(title, "가나", "가나"),
  }));
  assert.equal([...candidates].sort((a,b)=>b.score-a.score)[0].title,"다른 글");
  assert.deepEqual(candidates.sort((a,b)=>b.tier-a.tier || b.score-a.score).map(r=>r.title),
    ["가나","가 나","다른 글"]);
  assert.deepEqual([0,1,3,15,5000].map(linkBoost),[0,3,6,12,12]);
});

test("초성·한영 키·유의어·오타와 비대상 비교", () => {
  const hit = (q, title, converted = "", expand = true) =>
    titleMatch(titleIndex(title, []), norm(q), expand ? synonyms(norm(q)) : [], converted, expand);
  assert.equal(hit("ㅇㅍㅅㅍㄹ","오픈스프링"),420);
  assert.equal(koreanKeys("ansqjq").join(""),"ㅁㅜㄴㅂㅓㅂ");
  assert.equal(hit("ansqjq","문법","문법"),380);
  assert.equal(hit("달력","개인 캘린더"),160);
  assert.equal(hit("달력","캘린더", "", false),0);
  assert.equal(hit("메일","메일함"),200);
  assert.equal(hit("메일","이메일주소"),200);
  assert.equal(hit("달력","캘린더용지"),0);
  assert.equal(hit("오픈스프링","오픈스프린"),60);
  assert.equal(hit("opnespring","OpenSpring"),60);
  assert.equal(hit("opensprng","OpenSpring"),60);
  assert.equal(hit("오픈스프링","오픈스프린","",false),0);
  assert.equal(hit("비디오","비비오"),0);
  assert.equal(hit("오픈스프링","오픈튜토리얼"),0);
});

test("동일 요청을 합치고 다음 페이지·실패·강제 재조회는 분리한다",async()=>{
  const text=readFileSync(new URL("../../public/web-index.json",import.meta.url),"utf8");
  const bytes=Buffer.byteLength(text);
  let requests=0;
  const read=publicSearchJSON(async (path,init)=>{
    assert.equal(init.credentials,"omit");
    requests++;
    return new Response(text);
  });
  const path="./web-index.json";
  const results=await Promise.all([read(path),read(path),read(path)]);
  assert.equal(results[0],results[1]);
  await read(path);
  assert.equal(requests,1);
  console.log("4 local index reads, mocked bytes", 4*bytes, "→", requests*bytes);
  await read(path,true);
  assert.equal(requests,2);
  await read("https://example.invalid/?q=1");
  await read("https://example.invalid/?q=2");
  assert.equal(requests,4);
  let runs=0;
  const transient=publicSearchJSON(async()=>++runs===1?new Response(null,{status:503}):
    Response.json([1],{headers:{"Cache-Control":"no-store"}}));
  await assert.rejects(transient(path));
  await transient(path);await transient(path);
  assert.equal(runs,3);
});

test("같은 출처의 쿼리는 최대 12건만 유지하고 만료 또는 잘못된 JSON은 다시 읽는다", async () => {
  let calls = 0;
  const read = publicSearchJSON(async () => Response.json(++calls));
  for (let i = 0; i < 13; i++) await read("page" + i);
  assert.equal(await read("page12"), 13);
  assert.equal(await read("page0"), 14);
  const stale = publicSearchJSON(async () =>
    Response.json(++calls, { headers: { "Cache-Control": "max-age=0" } }),
  );
  assert.notEqual(await stale("stale"), await stale("stale"));
  let failed = false;
  const parse = publicSearchJSON(async () => {
    if (failed) return Response.json("ok");
    failed = true;
    return new Response("{");
  });
  await assert.rejects(parse("bad"), SyntaxError);
  assert.equal(await parse("bad"), "ok");
});
