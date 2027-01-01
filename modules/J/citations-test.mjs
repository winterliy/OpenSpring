import { test } from "node:test";
import assert from "node:assert/strict";
import { citationPages, citations } from "./citations.ts";
const refs = (urls) => ({
  query: {
    pages: {
      1: {
        title: "자료",
        index: 1,
        extlinks: urls.map((url) => ({ "*": url })),
      },
    },
  },
});
test("cited video links are canonical and deduplicated", () => {
  const urls = [
    "https://youtu.be/abcdefghijk",
    "https://www.youtube.com/watch?v=abcdefghijk&t=4",
    "https://example.com/watch?v=abcdefghijk",
    "javascript:alert(1)",
    "https://a:b@youtube.com/watch?v=abcdefghijk",
  ];
  assert.equal(citations(refs(urls), true).length, 1);
  assert.equal(citations(refs(urls), false).length, 3);
});
test("citation pages share one response and reject sensitive queries", async (t) => {
  const req = t.mock.method(globalThis, "fetch", async () =>
    Response.json(
      refs(Array.from({ length: 13 }, (_, i) => "https://example.org/" + i)),
    ),
  );
  const page = citationPages("봄");
  assert.equal((await page(1)).more, true);
  assert.equal((await page(2)).items.length, 3);
  await assert.rejects(citationPages("a@example.org")(1));
  assert.equal(req.mock.callCount(), 1);
});
