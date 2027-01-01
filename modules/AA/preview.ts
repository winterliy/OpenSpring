// Local preflight only. A valid header does not guarantee a decodable stream.
const checked = new WeakMap<Blob, Promise<void>>();

async function inspect(blob: Blob) {
  if (!blob.size || blob.size > 10485760) throw new Error("INVALID_MEDIA");
  const bytes = new Uint8Array(await blob.slice(0, 256).arrayBuffer());
  const header = String.fromCharCode(...bytes);
  const at = (value: string, offset = 0) => header.startsWith(value, offset);
  switch (blob.type) {
    case "image/png":
      if (at("\x89PNG\r\n\x1a\n")) return;
      break;
    case "image/jpeg":
      if (at("\xff\xd8\xff")) return;
      break;
    case "image/gif":
      if (at("GIF87a") || at("GIF89a")) return;
      break;
    case "image/webp":
      if (at("RIFF") && at("WEBP", 8)) return;
      break;
    case "audio/wav":
      if (at("RIFF") && at("WAVE", 8)) return;
      break;
    case "audio/ogg":
      if (at("OggS\0")) return;
      break;
    case "audio/mpeg":
      if (
        at("ID3") ||
        (bytes.length >= 4 &&
          bytes[0] === 255 &&
          (bytes[1] & 0xe0) === 0xe0 &&
          (bytes[1] & 6) !== 0 &&
          (bytes[1] & 24) !== 8 &&
          (bytes[2] & 12) !== 12 &&
          (bytes[2] & 240) !== 240)
      )
        return;
      break;
    case "video/mp4":
      if (
        at("ftyp", 4) &&
        /^(isom|iso[2-9]|mp4[12]|M4V |avc1|dash|MSNV)/.test(header.slice(8))
      )
        return;
      break;
    case "video/webm":
      if (at("\x1a\x45\xdf\xa3") && header.includes("webm")) return;
      break;
  }
  throw new Error("INVALID_MEDIA");
}

export function validateMedia(blob: Blob): Promise<void> {
  let promise = checked.get(blob);
  if (!promise) {
    promise = inspect(blob).catch((error) => {
      checked.delete(blob);
      throw error;
    });
    checked.set(blob, promise);
  }
  return promise;
}

export async function safePreview(
  blob: Blob,
  canRead: boolean,
  signal?: AbortSignal,
) {
  if (!canRead) throw new Error("READ_DENIED");
  signal?.throwIfAborted();
  await validateMedia(blob);
  signal?.throwIfAborted();
  const url = URL.createObjectURL(blob);
  let closed = false;
  function close() {
    if (closed) return;
    closed = true;
    signal?.removeEventListener("abort", close);
    URL.revokeObjectURL(url);
  }
  signal?.addEventListener("abort", close, { once: true });
  return { url, kind: blob.type.split("/")[0], close };
}
