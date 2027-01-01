import { resolveObjectURL } from "node:buffer";
import { test } from "node:test";
import assert from "node:assert/strict";
import { createAssets, localPreview, maxBytes } from "./assets.ts";

const sample = (n = 1, type = "image/png") =>
  new Blob([new Uint8Array(n)], { type });
function fixture(bytes = Infinity) {
  const stats = { calls: 0, bytes: 0, urls: 0, fail: false };
  const store = createAssets(
    {
      async upload(key, file) {
        assert.match(key, /^[0-9a-f-]{36}\.(png|jpg)$/);
        stats.calls++;
        stats.bytes += file.size;
        return { error: stats.fail ? new Error("offline") : null };
      },
      getPublicUrl(key) {
        stats.urls++;
        return { data: { publicUrl: "https://storage.invalid/" + key } };
      },
    },
    bytes,
  );
  return { stats, store };
}

test("same content across file instances, concurrent and repeated requests", async () => {
  const { stats, store } = fixture();
  const files = Array.from({ length: 3 }, () => sample(1048576));
  const results = await Promise.all(files.map(store.upload));
  assert.equal(new Set(results).size, 1);
  await store.uploadBatch(files);
  assert.deepEqual([stats.calls, stats.urls, stats.bytes], [1, 1, 1048576]);
  console.log(
    "first batch baseline 3 uploads / 3145728 bytes; deduplicated 1 upload /",
    stats.bytes,
    "bytes",
  );
  await store.upload(sample(1048576, "image/jpeg"));
  assert.equal(stats.calls, 2);
  assert.notEqual((await fixture().store.upload(files[0])).url, results[0].url);
});

test("preflight rejects empty, oversized and unsupported files before uploading", async () => {
  const { stats, store } = fixture();
  for (const bad of [
    sample(0),
    sample(maxBytes + 1),
    sample(2, "image/svg+xml"),
  ])
    await assert.rejects(store.uploadBatch([sample(), bad]), /INVALID_MEDIA/);
  assert.equal(stats.calls, 0);
  await store.upload(sample(maxBytes));
  assert.equal(stats.calls, 1);
});

test("capacity counts unique bytes, rejected uploads release reservations", async () => {
  const { stats, store } = fixture(2);
  stats.fail = true;
  await assert.rejects(store.upload(sample(2)), /offline/);
  assert.deepEqual(store.capacity(), { used: 0, reserved: 0, remaining: 2 });
  stats.fail = false;
  await store.upload(sample(2));
  await store.upload(sample(2));
  await assert.rejects(store.upload(sample()), /CAPACITY_EXCEEDED/);
  assert.equal(stats.calls, 2);
  assert.equal(store.capacity().remaining, 0);
});

test("tombstones retain historical references and restore without transfer", async () => {
  const { store, stats } = fixture();
  const first = await store.revise("logo", 0, sample());
  const url = first.asset.url;
  assert.equal(await store.revise("logo", 1, sample()), first);
  store.setReferences("doc@1", [url, url]);
  store.setReferences("doc", [url]);
  const second = await store.revise("logo", 1, sample(2));
  store.setReferences("doc", [second.asset.url]);
  await store.revise("logo", 2, null);
  assert.deepEqual(store.referencedBy(url), ["doc@1"]);
  assert.deepEqual(store.referencedBy(second.asset.url), ["doc"]);
  store.setReferences("doc", []);
  assert.deepEqual(store.referencedBy(second.asset.url), []);
  await assert.rejects(store.revise("logo", 1, sample(3)), /REVISION_CONFLICT/);
  await assert.rejects(store.revise("missing", 0, null), /NOT_FOUND/);
  assert.equal((await store.revise("logo", 3, sample())).asset.url, url);
  assert.equal(store.revisions("logo").length, 4);
  assert.equal(stats.calls, 2);
});

test("preview requires permission and releases its object URL", () => {
  assert.throws(() => localPreview(sample(), false), /READ_DENIED/);
  const preview = localPreview(sample(), true);
  assert.equal(preview.kind, "image");
  assert.equal(resolveObjectURL(preview.url).size, 1);
  preview.close();
  assert.equal(resolveObjectURL(preview.url), undefined);
  preview.close();
  assert.equal(resolveObjectURL(preview.url), undefined);
});

test("concurrent distinct uploads cannot overbook the same bytes", async () => {
  const { store, stats } = fixture(2);
  const results = await Promise.allSettled([
    store.upload(sample(2)),
    store.upload(sample(1)),
  ]);
  assert.equal(stats.calls, 1);
  assert.equal(
    results.filter(
      (r) =>
        r.status === "rejected" && r.reason.message === "CAPACITY_EXCEEDED",
    ).length,
    1,
  );
});
