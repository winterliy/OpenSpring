import {test} from "node:test";
import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {measure} from "./report.mjs";

function fixture(){
  return {
    context:()=>({browser:()=>({browserType:()=>({name:()=>"chromium"})})}),
    async evaluate(_,mark) {
      if(mark===undefined) return 123;
      return Array(2).fill({name:"https://example.org/a?private",transferSize:40});
    },
    async reload(){}
  };
}
test("aggregate both documents, redact URLs and preserve missing browsers", async()=>{
  const rows=[];
  await measure(fixture(),"studio",reload=>reload(),line=>rows.push(line));
  assert.equal(rows.length,1);
  assert.doesNotMatch(rows[0],/private/);
  const r=JSON.parse(rows[0].slice(6));
  assert.equal(r.duplicateBytes,80);
  assert.equal(r.transferBytes,160);
  const proc=spawnSync(process.execPath,["modules/Z/matrix.mjs"],{input:rows[0],encoding:"utf8"});
  assert.equal(proc.status,0);
  assert.match(proc.stdout,/chromium\/studio \| passed/);
  assert.match(proc.stdout,/webkit\/studio \| 미측정/);
});
test("closed page does not mask original failure",async()=>{
  const page=fixture();
  let line;
  await assert.rejects(measure(page,"runner",async()=>{
    page.evaluate=()=>{throw Error("closed")};
    throw Error("failure in test");
  },s=>line=s),/failure in test/);
  assert.match(line,/"incomplete":true/);
  assert.match(line,/"status":"failed"/);
});

test("initial timing failure still runs checks and emits an incomplete report", async () => {
  const page = fixture();
  page.evaluate = async () => { throw Error("navigation"); };
  let report;
  const result = await measure(page, "studio", () => 42, line => {
    report = JSON.parse(line.slice(6));
  });
  assert.equal(result, 42);
  assert.equal(report.incomplete, true);
  assert.equal(report.status, "passed");
});
