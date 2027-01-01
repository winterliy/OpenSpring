import { test } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

// Resolve Writer's extensionless Vite imports only while loading this fixture.
const writerURL = new URL("./writer.ts", import.meta.url).href;
const hooks = registerHooks({
  resolve(specifier, context, next) {
    return next(
      context.parentURL === writerURL && /^\.\/\w+$/.test(specifier)
        ? specifier + ".ts"
        : specifier,
      context,
    );
  },
});
const { writerAssets } = await import(writerURL).finally(() => hooks.deregister());
const png = new File(
  [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])],
  "x.png",
  { type: "image/png" },
);
function fixture() {
  const data = new Map();
  let member = "one",
    calls = 0,
    reads = 0;
  const options = {
    member,
    current: () => member,
    storage: { getItem: (k) => data.get(k), setItem: (k, v) => data.set(k, v) },
    rpc: {
      rpc: async () => {
        reads++;
        return { error: null, data: { remainingUploads: 1, canUpload: true } };
      },
    },
    bucket: {
      getPublicUrl: (k) => ({
        data: {
          publicUrl:
            "https://test.invalid/storage/v1/object/public/wiki-media/" + k,
        },
      }),
      upload: async () => {
        calls++;
        return { error: null };
      },
    },
  };
  return { options, stats: () => [calls, reads], exit: () => (member = null) };
}
test("single quota query, persisted dedup, tombstones and retained history", async () => {
  const f = fixture();
  const w = writerAssets(f.options);
  const result = await w.send([
    ["a", png],
    ["b", png],
  ]);
  assert.deepEqual(f.stats(), [1, 1]);
  const url = result.replacements.get("a");
  assert.equal(url, result.replacements.get("b"));
  await w.remove("x.png", 1);
  const next = writerAssets(f.options);
  assert.equal(next.history("x.png")[1].asset, null);
  await next.send([["c", png]]);
  assert.deepEqual(f.stats(), [1, 2]);
  next.index("article", [
    { Hash: "1", Text: url },
    { Hash: "2", Text: "" },
  ]);
  assert.equal(next.references(url).length, 1);
  f.exit();
  assert.throws(() => next.history("x.png"), /SESSION_CHANGED/);
  await assert.rejects(next.send([["d", png]]), /SESSION_CHANGED/);
});
test("invalid batch and refused quota stop transfer", async () => {
  const f = fixture();
  f.options.rpc.rpc = async () => ({ data: { canUpload: false }, error: null });
  const w = writerAssets(f.options);
  await assert.rejects(
    w.send([
      ["a", png],
      ["b", new File(["text"], "b", { type: "image/png" })],
    ]),
  );
  await assert.rejects(w.send([["a", png]]), /UPLOAD_DENIED/);
  assert.deepEqual(f.stats(), [0, 0]);
});
test("malformed journal and unavailable RPC fall back to server policies", async () => {
  const f = fixture();
  f.options.storage.getItem = () => "{";
  f.options.storage.setItem = () => {
    throw Error("quota");
  };
  f.options.rpc.rpc = async () => {
    throw Error("unconfigured");
  };
  const result = await writerAssets(f.options).send([["a", png]]);
  assert.equal(result.persistence.error, true);
  assert.equal(result.quotaBefore.usedBytes, null);
  assert.equal(f.stats()[0], 1);
});
