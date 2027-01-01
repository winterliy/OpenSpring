// ECB publishes direct quotes per EUR, not transactable prices.
// Currency conversion below is our own calculation from the same dated observations.
import { load } from "cheerio";

export const fxSource =
  "https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml";
const ecbTerms =
  "https://www.ecb.europa.eu/services/disclaimer/html/index.en.html";

function checkedDay(day, today) {
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(day) ||
    !Number.isFinite(Date.parse(day)) ||
    new Date(day).toISOString().slice(0, 10) !== day ||
    day > today
  )
    throw Error("invalid reporting date");
  return day;
}

export function euroQuotes(xml, today) {
  if (xml.length > 50000 || /<!DOCTYPE|<!ENTITY/i.test(xml))
    throw Error("invalid ECB report");
  const $ = load(xml, { xml: true });
  const day = $("Cube[time]");
  if (day.length !== 1) throw Error("expected one reference day");
  const asOf = checkedDay(day.attr("time"), today);
  const rate = (currency) => {
    const node = day.children('Cube[currency="' + currency + '"]');
    const raw = node.attr("rate");
    if (
      node.length !== 1 ||
      !/^\d{1,7}(?:\.\d{1,9})?$/.test(raw) ||
      !(Number(raw) > 0)
    )
      throw Error("invalid ECB rate " + currency);
    return Number(raw);
  };
  const won = rate("KRW");
  return [
    ["유로", "EUR", 1],
    ["미국 달러", "USD", 1],
    ["일본 엔", "JPY", 100],
    ["중국 위안", "CNY", 1],
  ].map(([name, code, amount]) => {
    const value = code === "EUR" ? won : (won * amount) / rate(code);
    return {
      title:
        name +
        " 환율 · " +
        amount +
        " " +
        code +
        " · ECB" +
        (code === "EUR" ? " 기준환율" : " 기준환율로 환산"),
      value:
        new Intl.NumberFormat("ko-KR", {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        }).format(value) + "원",
      asOf,
      source: fxSource,
      terms: ecbTerms,
    };
  });
}

// Update each reviewed series independently; retain last verified measurements on errors.
export async function refresh(data, kind, source, read, policy) {
  const series = data[kind] ?? [];
  const previous = series.filter((row) => row.source === source);
  const next = await read();
  if (!next.length || next[0].asOf < (previous[0]?.asOf ?? ""))
    throw Error("missing or older series");
  data[kind] = [
    ...next.map((row) => ({ ...row, ...policy })),
    ...series.filter((row) => row.source !== source),
  ];
}

export const depositSource =
  "https://www.ecb.europa.eu/stats/policy_and_exchange_rates/key_ecb_interest_rates/html/index.en.html";
export const depositApi =
  "https://data-api.ecb.europa.eu/service/data/FM/D.U2.EUR.4F.KR.DFR.LEV?format=csvdata&lastNObservations=1";
export function euroDeposit(csv, today) {
  const lines = csv.trim().split(/\r?\n/);
  const header =
    "KEY,FREQ,REF_AREA,CURRENCY,PROVIDER_FM,INSTRUMENT_FM,PROVIDER_FM_ID,DATA_TYPE_FM,TIME_PERIOD,OBS_VALUE,OBS_STATUS,OBS_CONF,";
  if (lines.length !== 2 || !lines[0].startsWith(header))
    throw Error("unexpected SDMX data");
  const row = lines[1].split(",");
  if (
    row[0] !== "FM.D.U2.EUR.4F.KR.DFR.LEV" ||
    row[10] !== "A" ||
    row[11] !== "F" ||
    !/^-?\d{1,2}(?:\.\d{1,4})?$/.test(row[9])
  )
    throw Error("unexpected ECB observation");
  return [
    {
      title: "유로존 중앙은행 예금금리 · ECB",
      value: row[9] + " %",
      asOf: checkedDay(row[8], today),
      source: depositSource,
      terms: ecbTerms,
    },
  ];
}
