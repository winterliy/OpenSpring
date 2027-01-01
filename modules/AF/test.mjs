import assert from "node:assert/strict";
import { test } from "node:test";
import { createLocale } from "./index.ts";

test("OS-AF-001 resolves regional language tags and falls back safely", () => {
  const locale = createLocale("en-US");
  assert.equal(locale.language, "en");
  assert.equal(locale.t("settings.language"), "Language");
  assert.equal(locale.t("wiki.history"), "문서 역사");
  for (const key of ["missing.label", "constructor", "__proto__", "toString"]) {
    assert.equal(locale.t(key), key);
  }
  locale.setLanguage("ko-KR");
  assert.equal(locale.language, "ko");
  assert.equal(locale.t("settings.language"), "언어");
  locale.setLanguage("en");
  assert.equal(locale.t("settings.language"), "Language");
  assert.equal(createLocale("zz-ZZ").language, "ko");
});

test("OS-AF-001 settings still work if browser storage is denied", () => {
  const deny = () => { throw new Error("storage disabled"); };
  const locale = createLocale("ko", { getItem: deny, setItem: deny });
  locale.setLanguage("en");
  assert.equal(locale.t("settings.language"), "Language");
});

test("OS-AF-002 currency precision, amounts and locale changes", () => {
  const locale = createLocale("ko");
  for (const language of ["ko-KR", "en-US"]) {
    locale.setLanguage(language);
    for (const value of [0, 123456.78, -43.5]) {
      assert.equal(locale.number(value), new Intl.NumberFormat(language).format(value));
      for (const currency of ["KRW", "USD", "JPY"]) {
        const expected = new Intl.NumberFormat(language, { style: "currency", currency });
        assert.equal(locale.currency(value, currency), expected.format(value));
      }
    }
  }
});

test("OS-AF-002 date rollover and daylight saving use the requested zone", () => {
  const locale = createLocale("en");
  const midnight = new Date("2026-12-31T15:00:00Z");
  assert.match(locale.date(midnight, "Asia/Seoul"), /2027/);
  assert.match(locale.date(midnight, "UTC"), /2026/);
  assert.notEqual(locale.time(midnight, "UTC"), locale.time(midnight, "Asia/Seoul"));
  const before = new Date("2026-03-08T06:30:00Z");
  const after = new Date("2026-03-08T07:30:00Z");
  assert.match(locale.time(before, "America/New_York"), /01:30|1:30/);
  assert.match(locale.time(after, "America/New_York"), /03:30|3:30/);
});

test("warm renders require no extra formatters, network or storage I/O", (t) => {
  const requests = t.mock.method(globalThis, "fetch", () => {
    throw new Error("localization should be offline");
  });
  const number = t.mock.method(Intl, "NumberFormat");
  const date = t.mock.method(Intl, "DateTimeFormat");
  const read = t.mock.fn(() => null);
  const write = t.mock.fn();
  const locale = createLocale("ko", { getItem: read, setItem: write });
  locale.setLanguage("en");
  const sample = (i) => {
    locale.t("settings.language");
    locale.number(i);
    locale.currency(i, "EUR");
    locale.time(new Date(i), "Asia/Tokyo");
    locale.date(new Date(i), "Asia/Tokyo");
  };
  sample(0);
  const counters = () => [number, date, read, write].map((fn) => fn.mock.callCount());
  const first = counters();
  for (let i = 1; i <= 100; i++) {
    locale.setLanguage("en");
    sample(i);
  }
  assert.deepEqual(counters(), first);
  assert.equal(requests.mock.callCount(), 0);
  assert.equal(write.mock.callCount(), 1);
  t.diagnostic("Intl.NumberFormat, Intl.DateTimeFormat, reads, writes after 1 and 101 renders = " + first.join(", "));
});

test("OS-AF-001 the saved preference overrides browser locale and ignores stale values", () => {
  const values = new Map([["osLanguage", "obsolete"]]);
  const storage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
  const locale = createLocale("en", storage);
  assert.equal(locale.language, "en");
  locale.setLanguage("ko");
  assert.equal(values.get("osLanguage"), "ko");
  assert.equal(createLocale("en", storage).language, "ko");
});

test("OS-AF-002 changing locale invalidates cached date and time formatters", () => {
  const locale = createLocale("ko");
  const value = new Date("2026-05-31T20:37:00Z");
  for (const id of ["ko-KR", "en-US", "ko-KR"]) {
    locale.setLanguage(id);
    for (const [kind, style] of [["date", "medium"], ["time", "short"]]) {
      const expected = new Intl.DateTimeFormat(id, {
        timeZone: "Asia/Seoul",
        [kind + "Style"]: style,
      }).format(value);
      assert.equal(locale[kind](value), expected);
    }
  }
  assert.throws(() => locale.time(value, "Invalid/Zone"), RangeError);
  assert.throws(() => locale.currency(1, "12"), RangeError);
});
