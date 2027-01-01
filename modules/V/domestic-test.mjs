import test from "node:test";
import assert from "node:assert/strict";
import data from "./domestic.json" with { type: "json" };
import { koreanSchedule } from "./domestic.ts";
test("Daejeon plans follow one train in both directions, including midnight", () => {
  for (const day of ["평일", "휴일"]) {
    assert.equal(data.train[day].length, 2);
    for (const [start, end] of [
      ["반석", "판암"],
      ["판암", "반석"],
    ]) {
      const results = koreanSchedule(data, "train", start, end, day);
      assert.ok(results.length > 90);
      assert.match(results[0], /^05:30 → 06:/);
      assert.match(results.at(-1), /다음 날/);
    }
  }
  assert.deepEqual(koreanSchedule(data, "train", "대전", "대전", "휴일"), []);
  assert.deepEqual(koreanSchedule(data, "train", "대전", "서울", "평일"), []);
});
test("Gwangyang departures keep service restrictions and omit unsupported return trips", () => {
  const rows = koreanSchedule(data, "bus", "중마(동광양)", "경주", "");
  assert.equal(rows.length, 4);
  assert.equal(rows[1], "12:00 출발 · 주말 · 우등");
  assert.deepEqual(koreanSchedule(data, "bus", "경주", "중마(동광양)", ""), []);
  assert.equal(
    Object.values(data.bus)
      .flatMap((o) => Object.values(o))
      .flat().length,
    286,
  );
});
