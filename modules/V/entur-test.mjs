import test from "node:test";
import assert from "node:assert/strict";
import { osloTime, departures } from "./entur.ts";
test("Oslo queries handle both offsets and reject clock jumps", () => {
  assert.equal(osloTime("2027-01-02T08:00"), "2027-01-02T08:00:00+01:00");
  assert.equal(osloTime("2027-06-01T08:00"), "2027-06-01T08:00:00+02:00");
  assert.throws(() => osloTime("2027-03-28T02:15"));
  assert.throws(() => osloTime("2027-10-31T02:15"));
});
test("Only anonymous read queries and mode-matched legs; no ticket mutations", async (t) => {
  let mode = "air",
    bad = false;
  const request = t.mock.method(globalThis, "fetch", async (url, init) => {
    const addr = new URL(url);
    assert.equal(addr.origin, "https://api.entur.io");
    assert.equal(init.headers["ET-Client-Name"], "winterliy-openspring");
    assert.equal(init.credentials, "omit");
    if (addr.pathname.includes("geocoder")) {
      const name = addr.searchParams.get("text");
      return Response.json({
        features: [
          {
            properties: {
              name,
              id: "NSR:StopPlace:" + (name === "Oslo" ? 1 : 2),
              country_a: "NOR",
              mode: [{ [mode]: null }],
            },
          },
        ],
      });
    }
    const { variables, query } = JSON.parse(init.body);
    assert.match(query, /^query Journeys/);
    assert.ok(query.includes("transportMode:" + mode));
    assert.deepEqual(variables, {
      from: "NSR:StopPlace:1",
      to: "NSR:StopPlace:2",
      dateTime: "2027-01-02T08:00:00+01:00",
    });
    if (bad)
      return Response.json({ errors: [{ message: "provider unavailable" }] });
    const leg = {
      mode,
      expectedStartTime: variables.dateTime,
      expectedEndTime: "2027-01-02T09:15:00+01:00",
      realtime: true,
      fromPlace: { name: "Oslo" },
      toPlace: { name: "Bergen" },
    };
    return Response.json({
      data: {
        trip: {
          tripPatterns: [
            { legs: [{ mode: "foot" }, leg] },
            { legs: [{ mode: "tram" }] },
            { legs: [{ ...leg, realtime: false }] },
          ],
        },
      },
    });
  });
  const run = (key, from = "Oslo") =>
    departures(
      key,
      from,
      "Bergen",
      "2027-01-02T08:00",
      AbortSignal.timeout(2000),
    );
  await assert.rejects(run("bus", "test@example.com"));
  await assert.rejects(run("unknown"));
  assert.equal(request.mock.callCount(), 0);
  for (const [key, value] of Object.entries({
    train: "rail",
    ship: "water",
    flight: "air",
    bus: "bus",
  })) {
    mode = value;
    const { rows } = await run(key);
    assert.equal(rows.length, 2);
    assert.match(rows[0], /08:00.*09:15.*실시간 예상/);
    assert.match(rows[1], /계획 시각/);
  }
  bad = true;
  await assert.rejects(run("bus"), /Invalid response/);
});
