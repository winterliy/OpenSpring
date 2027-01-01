import test from "node:test";
import assert from "node:assert/strict";
import { createClient } from "./sdk.mjs";
import { explain, messages } from "./errors.ts";
const baseUrl = "https://example.invalid";
test("rejects accidental private credentials and invalid origins", () => {
  for (const options of [
    { baseUrl, publicKey: "private" },
    { baseUrl: "bad" },
    { baseUrl: "http://example.invalid" },
    null,
  ])
    assert.throws(() => createClient(options), { code: "INVALID_ARGUMENT" });
});
test("public document schema", async () => {
  const row = {
    title: "봄",
    revision: 1,
    edited_at: "2027-01-01T00:00:00Z",
    source: "봄",
  };
  for (const invalid of [
    { revision: "1" },
    { source: null },
    { edited_at: "bad" },
  ]) {
    const wiki = createClient({
      baseUrl,
      fetch: async () => Response.json([{ ...row, ...invalid }]),
    });
    await assert.rejects(wiki.get("봄"), { code: "INVALID_RESPONSE" });
  }
});
test("errors never echo arbitrary messages", () => {
  for (const [code, text] of Object.entries(messages))
    assert.equal(explain({ code }), text);
  for (const code of ["constructor", "__proto__", "private"])
    assert.ok(!explain({ code }).includes(code));
});
