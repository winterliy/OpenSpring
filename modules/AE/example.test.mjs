import assert from "node:assert/strict";
import test from "node:test";
import { createCompatibleClient, firstDocument } from "./example.mjs";

const baseUrl = "https://example.invalid";
const publicKey = "sb_publishable_fixture";
const unsupported = { code: "UNSUPPORTED_VERSION" };

test("stable SDK v1 clients, including releases with build metadata", () => {
  const client = { list() {}, get() {} };
  const options = { baseUrl, publicKey };
  for (const version of ["1.0.0", "1.23.5", "1.1.0+build.45"]) {
    assert.equal(createCompatibleClient(options, {
      version,
      createClient(actual) {
        assert.equal(actual, options);
        return client;
      },
    }), client);
  }
});

test("unsupported SDK versions fail before client creation", () => {
  for (const version of [null, undefined, 1, "1", "1.x", "1.02.0", "1.0.0-beta", "1.2.0+", "2.0.0", "0.9.9"]) {
    assert.throws(() => createCompatibleClient({}, {
      version,
      createClient() { assert.fail("incompatible SDK invoked"); },
    }), unsupported);
  }
});

test("missing factory or methods fail closed", () => {
  const version = "1.0.0";
  assert.throws(() => createCompatibleClient({}, { version }), unsupported);
  for (const client of [null, { list() {} }, { get() {} }, { list: true, get() {} }]) {
    assert.throws(() => createCompatibleClient({}, { version, createClient: () => client }), unsupported);
  }
});

test("firstDocument uses one metadata lookup and one matching detail lookup", async () => {
  const summary = { title: "한글 & #1", revision: 1, edited_at: "2027-01-01T00:00:00Z" };
  const full = { ...summary, source: "# 문서" };
  const requests = [];
  const result = await firstDocument(baseUrl, publicKey, async (url, init) => {
    requests.push(new Request(url, init));
    return Response.json([requests.length === 1 ? summary : full]);
  });
  assert.deepEqual(result, full);
  assert.equal(requests.length, 2);
  const first = new URL(requests[0].url).searchParams;
  assert.equal(first.get("limit"), "1");
  assert.equal(first.get("select"), "title,revision,edited_at");
  assert.equal(new URL(requests[1].url).searchParams.get("title"), "eq." + summary.title);
  for (const req of requests) assert.equal(req.headers.get("apikey"), publicKey);
});

test("an empty wiki needs no follow-up request", async () => {
  let count = 0;
  assert.equal(await firstDocument(baseUrl, publicKey, async () => {
    count++;
    return Response.json([]);
  }), null);
  assert.equal(count, 1);
});

test("API failures preserve the SDK error code", async () => {
  await assert.rejects(firstDocument(baseUrl, publicKey, async () =>
    new Response(null, { status: 429 })), { code: "RATE_LIMIT" });
});
