import assert from "node:assert/strict";
import { test } from "node:test";
import { findTitles } from "../../bulk.ts";

test("a retired shard refreshes the catalog and the eight-entry LRU retains recently read rows", async (t) => {
  const keys = [..."abcdefghi"];
  const calls = new Map();
  const hits = (path) => calls.get(path) ?? 0;
  t.mock.method(globalThis, "fetch", async (path, options) => {
    assert.equal(options.credentials, "omit");
    calls.set(path, hits(path) + 1);
    if (path === "./web/catalog.json") {
      const stale = hits(path) === 1;
      const blocks = keys.map((key, i) => [
        key, key, "wiki-" + (stale && !i ? "ff" : i) + ".txt", 1,
      ]);
      return Response.json({ wiki: { count: keys.length, blocks } });
    }
    if (path === "./web/wiki-ff.txt") return new Response(null, { status: 404 });
    const match = /^\.\/web\/wiki-([0-8])\.txt$/.exec(path);
    assert.ok(match, "Unexpected request " + path);
    const key = keys[Number(match[1])];
    return new Response(key + "\t" + key.toUpperCase());
  });
  const read = async (key) => {
    const rows = await findTitles("wiki", key, 1);
    assert.deepEqual(rows.map((row) => row.title), [key.toUpperCase()]);
  };
  await assert.rejects(read("a"), /index/);
  await Promise.all([read("a"), read("a")]);
  assert.equal(hits("./web/wiki-ff.txt"), 1);
  assert.equal(hits("./web/catalog.json"), 2);
  for (const key of "bcdefgh") await read(key);
  await read("a"); // Promote the oldest entry before inserting shard nine.
  await read("i");
  await read("a");
  assert.equal(hits("./web/wiki-0.txt"), 1);
  await Promise.all([read("b"), read("b")]);
  assert.equal(hits("./web/wiki-1.txt"), 2);
  assert.equal(hits("./web/catalog.json"), 2);
});
