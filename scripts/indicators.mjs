// Publish reviewed series only, honoring each source’s terms and attribution.
import {
  euroQuotes,
  fxSource,
  refresh,
  euroDeposit,
  depositSource,
  depositApi,
} from "../modules/W/market.mjs";
import { readFile, writeFile } from "node:fs/promises";
const path = "public/finance.json";
const data = JSON.parse(
  await readFile(path, "utf8").catch((e) => {
    if (e.code !== "ENOENT") throw e;
    return "{}";
  }),
);
const reviewedAt = "2027-01-01",
  validUntil = "2027-07-01";
const today = new Date().toISOString().slice(0, 10);
const policy = { redistribution: true, reviewedAt, validUntil };
if (today > validUntil) throw Error("지표 이용 조건 재검토 필요");
for (const [kind, id, title, unit] of [
  ["stocks", "CM.MKT.LCAP.GD.ZS", "한국 상장기업 시가총액 / GDP · WFE", "%"],
  ["bank", "FR.INR.LEND", "한국 대출금리 · IMF IFS", "%"],
  [
    "realty",
    "AG.LND.TOTL.UR.K2",
    "한국 도시 토지 면적 · CIESIN LECZ (가격 정보 제외)",
    "km²",
  ],
]) {
  try {
    const url =
      "https://api.worldbank.org/v2/country/KOR/indicator/" +
      id +
      "?format=json&per_page=6&mrnev=6";
    const r = await fetch(url, {
      signal: AbortSignal.timeout(15000),
      redirect: "error",
    });
    if (!r.ok) throw Error("HTTP " + r.status);
    const [, rows] = await r.json();
    const source = "https://data.worldbank.org/indicator/" + id;
    const next = rows
      .filter(
        (x) =>
          x?.indicator?.id === id &&
          x.countryiso3code === "KOR" &&
          /^\d{4}$/.test(x.date) &&
          Number.isFinite(x.value),
      )
      .slice(0, 6)
      .map((x) => ({
        title: title + " · World Bank CC BY 4.0",
        value:
          new Intl.NumberFormat("ko-KR", { maximumFractionDigits: 3 }).format(
            x.value,
          ) +
          " " +
          unit,
        asOf: x.date + "-12-31",
        source,
        terms: source,
      }));
    await refresh(data, kind, source, async () => next, policy);
  } catch (e) {
    console.warn(id, e.message);
    if (!data[kind]) throw e;
  }
}
for (const [source, endpoint, parse] of [
  [depositSource, depositApi, euroDeposit],
  [fxSource, fxSource, euroQuotes],
]) {
  try {
    await refresh(
      data,
      "bank",
      source,
      async () => {
        const response = await fetch(endpoint, {
          signal: AbortSignal.timeout(10000),
          redirect: "error",
        });
        if (!response.ok) throw Error("HTTP " + response.status);
        return parse(await response.text(), today);
      },
      policy,
    );
  } catch (error) {
    console.warn(source, error.message);
  }
}
await writeFile(path, JSON.stringify(data, null, 2) + "\n");
