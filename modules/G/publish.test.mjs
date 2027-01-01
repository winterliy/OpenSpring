import test from "node:test";
import assert from "node:assert/strict";
import { crawl, policy } from "./crawler.mjs";
import { publishRows } from "./publish.mjs";
const seed = "https://example.org/docs/";
const state = { queue: [seed, seed + "duplicate"], rows: [] };
function run(control = "public") {
  return crawl(seed, state, [], policy([]), {
    sleep: async () => {},
    request: async (url) =>
      new Response(
        url.endsWith("robots.txt")
          ? "User-agent: *\nAllow: /"
          : "<title>A</title><main><p>본문</p></main>",
        {
          headers: {
            "cache-control": control,
            "content-type": "text/html",
            etag: "opaque",
          },
        },
      ),
  });
}
test("public scope authorizes only body, leaves duplicate sources in cache", async () => {
  const data = await run();
  assert.equal(data.rows.length, 2);
  const rows = publishRows(data.rows, data.cache);
  assert.deepEqual(rows, [{ url: seed, title: "A", summary: "" }]);
  assert.equal(publishRows(data.rows, data.cache, [seed])[0].body, "본문");
  assert.equal(
    publishRows(data.rows, data.cache, [seed + "else"])[0].body,
    undefined,
  );
});
test("private and no-store not indexed", async () => {
  for (const c of ["private", "no-store"])
    assert.deepEqual((await run(c)).rows, []);
});

test("invalid scopes never authorize a whole subtree", () => {
  const url = seed + "private";
  const cache = { [url]: { body: "sample" } };
  for (const scope of [seed + "?public=1", seed + "#public", seed + "../", "https://user@example.org/docs/", "bad", null]) {
    assert.equal(publishRows([{ url }], cache, [scope])[0].body, undefined);
  }
});
