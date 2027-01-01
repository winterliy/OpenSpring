import { test } from "node:test";
import assert from "node:assert/strict";
import { euroQuotes, euroDeposit, refresh, fxSource } from "./market.mjs";
const xml = `<Cube><Cube time="2026-12-31"><Cube currency="KRW" rate="1500"/><Cube currency="USD" rate="1.2"/><Cube currency="JPY" rate="150"/><Cube currency="CNY" rate="7.5"/></Cube></Cube>`;
const today = "2027-01-01";
test("유로 기준환율 및 원화 환산, 100엔 단위, 오류 응답 거절", () => {
  assert.deepEqual(
    euroQuotes(xml, today).map((r) => r.value),
    ["1,500.00원", "1,250.00원", "1,000.00원", "200.00원"],
  );
  for (const source of [
    xml.replace("1.2", "0"),
    xml.replace("KRW", "XXX"),
    xml.replace("2026", "2030"),
    xml.replace("2026-12-31", "2026-02-30"),
    xml + xml,
  ])
    assert.throws(() => euroQuotes(source, today));
});
test("정상 공개 유로존 예금금리만 허용", () => {
  const csv =
    "KEY,FREQ,REF_AREA,CURRENCY,PROVIDER_FM,INSTRUMENT_FM,PROVIDER_FM_ID,DATA_TYPE_FM,TIME_PERIOD,OBS_VALUE,OBS_STATUS,OBS_CONF,OTHER\r\nFM.D.U2.EUR.4F.KR.DFR.LEV,D,U2,EUR,4F,KR,DFR,LEV,2027-01-01,2.75,A,F,";
  assert.equal(euroDeposit(csv, today)[0].value, "2.75 %");
  for (const bad of [
    csv.replace("DFR", "XXX"),
    csv.replace(",A,F,", ",A,C,"),
    csv.replace("2.75", "bad"),
  ])
    assert.throws(() => euroDeposit(bad, today));
});
test("갱신 실패와 과거 응답은 이전 자료와 타 기관 통계를 보존", async () => {
  const original = { source: "worldbank", asOf: "2025-12-31" };
  const data = { bank: [original] };
  await refresh(data, "bank", fxSource, () => euroQuotes(xml, today), {
    redistribution: true,
  });
  assert.equal(data.bank.length, 5);
  await assert.rejects(
    refresh(
      data,
      "bank",
      fxSource,
      () => euroQuotes(xml.replace("2026", "2025"), today),
      {},
    ),
  );
  assert.equal(data.bank[0].asOf, "2026-12-31");
  assert.equal(data.bank.at(-1), original);
});
