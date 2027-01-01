import assert from "node:assert/strict";
import { createLookup, directions } from "./lookup.ts";
const body = JSON.stringify({
  features: [
    { geometry: { coordinates: [127, 37] }, properties: { name: "서울" } },
  ],
});
let now = 0,
  calls = 0,
  fail = false;
const lookup = createLookup(
  async (url) => {
    calls++;
    assert.equal(url.searchParams.get("q"), "서울 역");
    if (calls === 2)
      assert.equal(url.searchParams.get("osm_tag"), "amenity:restaurant");
    return new Response(body, { status: fail ? 503 : 200 });
  },
  () => now,
);
const find = (food = false) =>
  lookup("https://example.invalid/", " 서울  역 ", food);
const first = find();
assert.equal(first, find());
assert.equal((await first).length, 1);
for (let i = 0; i < 4; i++) {
  now += 1200;
  assert.deepEqual(await find(), await first);
}
assert.equal(calls, 1);
console.log(
  "5 repeated queries:",
  5,
  "->",
  calls,
  "requests;",
  5 * Buffer.byteLength(body),
  "->",
  Buffer.byteLength(body),
  "bytes",
);
await find(true);
assert.equal(calls, 2);
assert.equal(find(false) instanceof Promise, true);
now += 300001;
fail = true;
await assert.rejects(find());
now += 1200;
fail = false;
await find();
assert.equal(calls, 4);
assert.equal(
  new URL(directions("37,127", "38,126")).searchParams.get("route"),
  "37,127;38,126",
);

const endpoint = "https://example.invalid";
const point = {
  geometry: { coordinates: [127, 37] },
  properties: { name: " 서울 ", city: { bad: true } },
};
const malformed = [
  null,
  {},
  { ...point, properties: [] },
  { ...point, geometry: { coordinates: [181, 37] } },
  { ...point, geometry: { coordinates: [127, 91] } },
];
let tries = 0;
const recover = createLookup(
  async () => {
    tries++;
    if (tries === 1) throw new TypeError("offline");
    if (tries === 2) return new Response("invalid JSON");
    if (tries === 3) return Response.json({ features: malformed });
    if (tries === 4) return Response.json({ features: null });
    return Response.json({ features: [...malformed, ...Array(8).fill(point)] });
  },
  () => now,
);
assert.deepEqual(await recover(endpoint, "   ", false), []);
for (let i = 0; i < 4; i++) {
  await assert.rejects(recover(endpoint, "서울", false));
  now += 1200;
}
const results = await recover(endpoint, "서울", false);
assert.equal(tries, 5);
assert.equal(results.length, 6);
assert.deepEqual(results[0].properties, { name: "서울" });
for (const bad of [
  "91,0",
  "-91,0",
  "1,181",
  "1,-181",
  "0,",
  "NaN,1",
  "0,0;1,1",
  "1,2,3",
]) {
  assert.throws(() => directions("0,0", bad), RangeError);
  assert.throws(() => directions(bad, "0,0"), RangeError);
}
assert.equal(
  new URL(directions("-90,-180", "90,180")).searchParams.get("route"),
  "-90,-180;90,180",
);
console.log("Malformed places, offline retry and coordinate limits OK");
