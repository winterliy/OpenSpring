import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveObjectURL } from "node:buffer";
import { safePreview, validateMedia } from "./preview.ts";

const media = (type, head) => new Blob([Buffer.from(head, "latin1")], { type });
const headers = {
  "image/jpeg": "\xff\xd8\xff",
  "image/png": "\x89PNG\r\n\x1a\n",
  "image/gif": "GIF89a",
  "image/webp": "RIFF....WEBP",
  "audio/wav": "RIFF....WAVE",
  "audio/ogg": "OggS\0",
  "audio/mpeg": "\xff\xfb\x90\x64",
  "video/mp4": "....ftypisom",
  "video/webm": "\x1a\x45\xdf\xa3...webm",
};
test("all nine MIME types accept matching signatures and reject mismatches", async () => {
  for (const [mime, header] of Object.entries(headers)) {
    await validateMedia(media(mime, header));
    await assert.rejects(validateMedia(media(mime, "<html>")), /INVALID_MEDIA/);
  }
  await assert.rejects(
    validateMedia(media("audio/wav", headers["image/webp"])),
    /INVALID_MEDIA/,
  );
  await assert.rejects(
    validateMedia(media("image/svg+xml", "<svg/>")),
    /INVALID_MEDIA/,
  );
  await assert.rejects(
    validateMedia(new Blob([new Uint8Array(10485761)], { type: "image/png" })),
    /INVALID_MEDIA/,
  );
});
test("permission precedes reads, checks reuse one prefix read and cleanup is idempotent", async () => {
  const file = media("image/gif", "GIF87a");
  let reads = 0;
  file.slice = (a, b) => {
    reads++;
    assert.equal(b, 256);
    return Blob.prototype.slice.call(file, a, b);
  };
  await assert.rejects(safePreview(file, false), /READ_DENIED/);
  assert.equal(reads, 0);
  const ctrl = new AbortController();
  const [view] = await Promise.all([
    safePreview(file, true, ctrl.signal),
    validateMedia(file),
  ]);
  assert.equal(reads, 1);
  assert.equal(resolveObjectURL(view.url).type, file.type);
  ctrl.abort();
  view.close();
  assert.equal(resolveObjectURL(view.url), undefined);
  await assert.rejects(safePreview(file, true, ctrl.signal), {
    name: "AbortError",
  });
});
