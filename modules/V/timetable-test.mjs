import test from "node:test";
import assert from "node:assert/strict";
import { timetableHeader, routeKey, timetable } from "./timetable.ts";
const row = 'train,서울,부산,2028-02-29,23:55,02:30,"심야, ""급행"""';
test("UTF-8 BOM, quoted fields, overnight arrival and local departure date", () => {
  const index = timetable("\uFEFF" + timetableHeader + "\r\n" + row + "\r\n" + row.replace("23:55","11:00"));
  const list = index.get(routeKey("train"," 서울 ","부산","2028-02-29"));
  assert.deepEqual(list.map(s=>s.departure),["11:00","23:55"]);
  assert.equal(list[1].name,'심야, "급행"');
  assert.equal(index.get(routeKey("bus","서울","부산","2028-02-29")),undefined);
  assert.equal(index.get(routeKey("train","서울","부산","2028-03-01")),undefined);
});
test("all modes and strict validation including malformed quotes", () => {
  for(const mode of ["train","flight","bus","ship"])
    assert.equal(timetable(timetableHeader+"\n"+row.replace("train",mode)).size,1);
  for (const bad of [row.replace("2028","2027"),row.replace("23:55","24:00"),row.replace("부산","서울"),row.replace("train","car"),row.slice(0,-1),row+",extra"])
    assert.throws(()=>timetable(timetableHeader+"\n"+bad),/2행/);
  assert.throws(()=>timetable("not-a-header\n"+row));
  assert.throws(()=>timetable(timetableHeader));
});
