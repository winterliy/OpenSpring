import assert from "node:assert/strict";
import test from "node:test";
import { createClient } from "./sdk.mjs";

const baseUrl = "https://wiki.example.invalid";
const summary = { title: "봄 & + #1", revision: 2, edited_at: "2026-01-01T00:00:00Z" };
const full = { ...summary, source: "본문".repeat(500) };

function fixture(...responses) {
  const calls = [];
  let bytes = 0;
  const client = createClient({
    baseUrl,
    fetch: async (input, options) => {
      const req = new Request(input, options);
      const url = new URL(req.url);
      calls.push(url.searchParams);
      assert.equal(req.method, "GET");
      assert.equal(url.origin, baseUrl);
      assert.equal(url.pathname, "/rest/v1/wiki_current");
      const data = responses.shift();
      if (typeof data === "number") return Response.json({}, { status: data });
      assert.ok(data, "Unexpected duplicate request");
      bytes += Buffer.byteLength(JSON.stringify(data));
      return Response.json(data);
    },
  });
  return { client, calls, bytes: () => bytes };
}

test("identical simultaneous list calls share one metadata request", async () => {
  const { client, calls, bytes } = fixture([summary]);
  const results = await Promise.all([client.list(), client.list({limit:20, offset:0})]);
  assert.deepEqual(results, [[summary], [summary]]);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].get("limit"), "20");
  assert.deepEqual(calls[0].get("select").split(",").sort(), Object.keys(summary).sort());
  assert.ok(bytes() < 2 * Buffer.byteLength(JSON.stringify([full])));
});

test("different pages remain separate", async () => {
  const { client, calls } = fixture([], []);
  await Promise.all([client.list({ limit: 50 }), client.list({ limit: 50, offset: 50 })]);
  assert.equal(calls.length, 2);
  assert.equal(calls[1].get("offset"), "50");
});

test("detail queries preserve special characters and distinguish missing titles", async () => {
  const { client, calls } = fixture([full], []);
  assert.deepEqual(await Promise.all([client.get(full.title), client.get(full.title)]), [full, full]);
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0].get("select").split(",").sort(), Object.keys(full).sort());
  assert.equal(calls[0].get("title"), "eq." + full.title);
  assert.equal(await client.get("없는 문서"), null);
});

test("invalid arguments never trigger a request", async () => {
  const { client, calls } = fixture();
  for (const args of [{ limit: 0 }, { limit: 51 }, { limit: 1.5 }, { offset: -1 }]) {
    await assert.rejects(async () => client.list(args), { code: "INVALID_ARGUMENT" });
  }
  await assert.rejects(async () => client.get(""), { code: "INVALID_ARGUMENT" });
  assert.equal(calls.length, 0);
});

test("failed request can be retried", async () => {
  const { client, calls } = fixture(500, []);
  await assert.rejects(client.list(), { code: "HTTP_ERROR" });
  assert.deepEqual(await client.list(), []);
  assert.equal(calls.length, 2);
});

test("HTTP 429 is a rate limit", async () => {
  const { client } = fixture(429);
  await assert.rejects(client.list(), { code: "RATE_LIMIT" });
});

test("60 requests per minute per client, deduplicated calls do not count twice", async () => {
  const { client, calls } = fixture(...Array(60).fill([]));
  await Promise.all([client.list(), client.list()]);
  for (let offset = 1; offset < 60; offset++) await client.list({ offset });
  await assert.rejects(client.list(), { code: "RATE_LIMIT" });
  assert.equal(calls.length, 60);
});

test("extra fields stay private and malformed payloads are rejected", async () => {
  const { client } = fixture([{ ...full, email: "example.invalid" }], {});
  assert.deepEqual(await client.list(), [summary]);
  await assert.rejects(client.list(), { code: "INVALID_RESPONSE" });
});

test("transport failures are isolated", async () => {
  const client = createClient({ baseUrl, fetch: async () => { throw new Error("offline"); } });
  await assert.rejects(client.list(), { code: "NETWORK_ERROR" });
});
