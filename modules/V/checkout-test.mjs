import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pinsFor } from "./pins.ts";
import { transitRows, transitEndpoint } from "./transit.ts";
const read = (name) => readFileSync(new URL(name, import.meta.url), "utf8");
for (const file of ["wishes.ts", "../../planner.ts", "entry.ts"]) {
  assert.doesNotMatch(
    read(file),
    /\b(?:fetch|XMLHttpRequest|PaymentRequest|checkout|window\.open|location\.assign)\b/,
  );
}
assert.match(read("../../planner.ts"), /from\("personal_items"\)\s*\.insert/);
assert.match(read("wishes.ts"), /예매와 결제는 중지/);
assert.doesNotMatch(read("transit.ts"), /method:\s*["'](?:PUT|POST|DELETE)/i);
assert.equal(transitEndpoint("http://example.invalid"), undefined);
assert.equal(transitEndpoint("https://user@example.invalid"), undefined);
assert.equal(transitEndpoint("https://example.invalid")?.protocol, "https:");
assert.throws(() => transitRows({ services: [{}] }));
assert.deepEqual(
  transitRows({
    services: [
      { name: "기차", departure: "10:00", arrival: "12:00", payment: "ignore" },
    ],
  }),
  ["기차 · 10:00 → 12:00"],
);
let raw = '[{"label":"legacy","coords":"0,0"}]';
const store = () => ({
  getItem: () => raw,
  setItem: (_, v) => {
    raw = v;
  },
});
const a = pinsFor("a", store),
  b = pinsFor("b", store),
  guest = pinsFor(undefined, store);
const pin = { label: "서울", coords: "37,127" };
assert.deepEqual(a.list(), []);
assert(a.write([pin]));
assert.deepEqual(guest.list(), []);
assert.deepEqual(b.list(), []);
assert(b.write([]));
assert.equal(a.list()[0].label, "서울");
assert.equal(JSON.parse(raw)[0].label, "legacy");
raw = "broken";
assert.equal(a.write([]), false);
console.log("V booking source guards, schedules and pin isolation OK");
