import { test } from "node:test";
import assert from "node:assert/strict";
import snapshot from "../../public/finance.json" with { type: "json" };
import { loadFinance } from "./finance.ts";
test("reviewed Korean series load from one local snapshot and expire", async (t) => {
  globalThis.location = new URL("https://example.org/OpenSpring/");
  globalThis.document = {
    head: { querySelector: () => ({ content: "./finance.json" }) },
  };
  const request = t.mock.method(globalThis, "fetch", async (url) => {
    assert.equal(String(url), "https://example.org/OpenSpring/finance.json");
    return Response.json(snapshot);
  });
  for (const key of ["stocks", "bank", "realty"]) {
    const rows = await loadFinance(key);
    const today = new Date().toISOString().slice(0, 10);
    const valid = snapshot[key].filter(
      (r) => r.reviewedAt <= today && r.validUntil >= today,
    );
    assert.ok(snapshot[key].length);
    assert.equal(rows.length, valid.length);
    for (const row of rows)
      assert.ok(
        ["https://data.worldbank.org", "https://www.ecb.europa.eu"].includes(
          row.sourceOrigin,
        ),
      );
  }
  assert.equal(request.mock.callCount(), 1);
});
