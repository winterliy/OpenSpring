import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
const src = stripTypeScriptTypes(
  readFileSync(new URL("./library.ts", import.meta.url), "utf8"),
)
  .replace(
    'import { client } from "../../cloud";',
    "const client=globalThis.fake;",
  )
  .replace(
    '"./model"',
    JSON.stringify(new URL("./model.ts", import.meta.url).href),
  );
const requests = [];
let failed = false;
globalThis.fake = {
  from(table) {
    assert.equal(table, "portal_entries");
    let ids;
    return {
      select(fields) {
        assert(!fields.includes("*"));
        return this;
      },
      eq(k, v) {
        assert.equal(k, "kind");
        assert.ok(["clip","live"].includes(v));
        return this;
      },
      order() {
        return this;
      },
      limit(n) {
        assert.equal(n, 100);
        return this;
      },
      in(k, values) {
        assert.equal(k, "id");
        ids = values;
        return this;
      },
      abortSignal() {
        requests.push(ids?.length ?? 0);
        return {
          error: failed ? new Error("offline") : null,
          data: (ids || [id(0)]).map((id) => ({ id, created_at: "2027" })),
        };
      },
    };
  },
};
const id = (n) => "00000000-0000-4000-8000-" + String(n).padStart(12, "0");
const saved = Array.from({ length: 82 }, (_, i) => id(i));
globalThis.localStorage = {
  getItem: (key) => {
    assert.equal(key, "os:videos:v1:member:u");
    return JSON.stringify({ playlist: saved, likes: [...saved, "bad"] });
  },
};
globalThis.sessionStorage = { getItem: () => null };
const { loadRows } = await import(
  "data:text/javascript;base64," + Buffer.from(src).toString("base64")
);
test("deduplicate 164 references into 81 missing IDs and batch 40/40/1", async () => {
  const rows = await loadRows("clip", "u", new AbortController().signal);
  assert.equal(rows.length, 82);
  assert.deepEqual(requests, [0, 40, 40, 1]);
});
test("guest never reads member records; cancelled requests never start; errors propagate", async () => {
  requests.length = 0;
  assert.equal(
    (await loadRows("clip", null, new AbortController().signal)).length,
    1,
  );
  await assert.rejects(loadRows("clip", "u", AbortSignal.abort()));
  assert.deepEqual(requests, [0]);
  failed = true;
  await assert.rejects(
    loadRows("clip", "u", new AbortController().signal),
    /offline/,
  );
});
test("direct live link outside latest page survives blocked storage", async () => {
  failed = false;
  requests.length = 0;
  globalThis.sessionStorage = {getItem(){throw Error("blocked")}};
  const signal = new AbortController().signal;
  const rows = await loadRows("live", null, signal, id(101));
  assert.ok(rows.some(row => row.id === id(101)));
  await loadRows("live", null, signal, id(0));
  await loadRows("live", null, signal, "invalid");
  assert.deepEqual(requests, [0, 1, 0, 0]);
});
