import assert from "node:assert/strict";
import { test } from "node:test";
import { preferences } from "./preferences.ts";

function mockStorage(t, descriptor) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", { configurable: true, ...descriptor });
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, "localStorage", previous);
    else delete globalThis.localStorage;
  });
}
const values = p => [p.language, p.zone, p.currency];
const defaults = ["ko", "Asia/Seoul", "KRW"];
const selected = ["en", "UTC", "USD"];

test("preferences persist across instances and skip unchanged keys", t => {
  const data = new Map();
  const writes = [];
  mockStorage(t, {value: {
    getItem: key => data.get(key) ?? null,
    setItem(key, value) { writes.push(key); data.set(key, value); },
  }});
  const p = preferences();
  assert.deepEqual(values(p), defaults);
  assert.equal(p.save(...selected), true);
  assert.deepEqual(values(preferences()), selected);
  assert.equal(p.save(...selected), true);
  assert.equal(p.save("en", "UTC", "JPY"), true);
  assert.deepEqual(writes, ["osLanguage", "osZone", "osCurrency", "osCurrency"]);
});

test("inaccessible localStorage leaves a usable temporary selection", t => {
  mockStorage(t, { get() { throw new Error("denied"); } });
  const p = preferences();
  assert.deepEqual(values(p), defaults);
  assert.equal(p.save(...selected), false);
  assert.deepEqual(values(p), selected);
  assert.deepEqual(values(preferences()), defaults);
});

test("invalid settings are ignored, partial writes retry only missing keys", t => {
  const data = new Map([["osLanguage", "xx"], ["osZone", "Moon"], ["osCurrency", "?"]]);
  const writes = [];
  mockStorage(t, {value: {
    getItem: key => data.get(key),
    setItem(key, value) {
      writes.push(key);
      if (writes.length === 2) throw new Error("quota");
      data.set(key, value);
    },
  }});
  const p = preferences();
  assert.deepEqual(values(p), defaults);
  assert.equal(p.save("en", "Mars", "USD"), false);
  assert.deepEqual(values(p), defaults);
  assert.equal(p.save(...selected), false);
  assert.equal(p.save(...selected), true);
  assert.deepEqual(writes, ["osLanguage", "osZone", "osZone", "osCurrency"]);
  assert.deepEqual(values(preferences()), selected);
});
