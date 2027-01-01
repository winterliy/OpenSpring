// One instance per authenticated member and bucket. Server policies remain authoritative.
const extensions = new Map(
  Object.entries({
    "image/png": "png",
    "image/jpeg": "jpg",
    "image/webp": "webp",
    "image/gif": "gif",
    "video/webm": "webm",
    "video/mp4": "mp4",
    "audio/mpeg": "mp3",
    "audio/ogg": "ogg",
    "audio/wav": "wav",
  }),
);
export const maxBytes = 10 * 1024 * 1024;
export type Bucket = {
  upload(key: string, file: Blob): Promise<{ error: unknown }>;
  getPublicUrl(key: string): { data: { publicUrl: string } };
};
type Asset = Readonly<{ key: string; url: string; size: number; mime: string }>;
type Version = Readonly<{ revision: number; asset: Asset | null }>;

function check(file: Blob) {
  const ext = extensions.get(file.type);
  if (!ext || !file.size || file.size > maxBytes)
    throw new Error("INVALID_MEDIA");
  return ext;
}

// This is a UI capability check, not an access control mechanism for public URLs.
export function localPreview(file: Blob, canRead: boolean) {
  if (!canRead) throw new Error("READ_DENIED");
  check(file);
  const url = URL.createObjectURL(file);
  return {
    url,
    kind: file.type.split("/")[0],
    close: () => URL.revokeObjectURL(url),
  };
}

export function createAssets(
  bucket: Bucket,
  availableBytes = Infinity,
  journal?: { read(): string | null; write(json: string): void },
) {
  if (!(
    availableBytes === Infinity ||
    (Number.isSafeInteger(availableBytes) && availableBytes >= 0)
  ))
    throw new RangeError("INVALID_CAPACITY");
  const objects = new Map<string, Promise<Asset>>();
  const hashes = new WeakMap<Blob, Promise<string>>();
  const history = new Map<string, Version[]>();
  const references = new Map<string, Set<string>>();
  const documents = new Map<string, Set<string>>();
  let used = 0,
    reserved = 0;

  const saved = new Map<string, Asset>();
  let persistenceError = false;
  function persist() {
    if (!journal) return;
    try {
      journal.write(
        JSON.stringify({
          files: [...saved].map(([id, a]) => [id, a.key, a.size, a.mime]),
          versions: [...history].map(([name, list]) => [
            name,
            list.map((v) => v.asset?.key ?? null),
          ]),
        }),
      );
      persistenceError = false;
    } catch {
      persistenceError = true;
    }
  }
  if (journal) {
    try {
      const json = journal.read();
      if (json) {
        const data = JSON.parse(json);
        const byKey = new Map<string, Asset>();
        for (const [id, key, size, mime] of data.files) {
          const ext = extensions.get(mime);
          if (
            !ext ||
            typeof id !== "string" ||
            !id.startsWith(ext + ":") ||
            !/^[a-z0-9]+:[a-f0-9]{64}$/.test(id) ||
            typeof key !== "string" ||
            !/^[a-f0-9-]{36}\.[a-z0-9]+$/.test(key) ||
            !key.endsWith("." + ext) ||
            !Number.isSafeInteger(size) ||
            size < 1 ||
            size > maxBytes
          )
            throw Error();
          const url = bucket.getPublicUrl(key).data.publicUrl;
          if (new URL(url).protocol !== "https:") throw Error();
          const asset = Object.freeze({ key, url, size, mime });
          saved.set(id, asset);
          objects.set(id, Promise.resolve(asset));
          byKey.set(key, asset);
        }
        for (const [name, list] of data.versions) {
          if (typeof name !== "string" || !Array.isArray(list)) throw Error();
          history.set(
            name,
            list.map((key, i) => {
              const asset = key === null ? null : byKey.get(key);
              if (asset === undefined) throw Error();
              return Object.freeze({ revision: i + 1, asset });
            }),
          );
        }
      }
    } catch {
      saved.clear();
      objects.clear();
      history.clear();
      persistenceError = true;
    }
  }

  async function upload(file: Blob) {
    const ext = check(file);
    let hash = hashes.get(file);
    if (!hash) {
      hash = file
        .arrayBuffer()
        .then((bytes) => crypto.subtle.digest("SHA-256", bytes))
        .then(
          (bytes) =>
            ext +
            ":" +
            Array.from(new Uint8Array(bytes), (b) =>
              b.toString(16).padStart(2, "0"),
            ).join(""),
        )
        .catch((error) => {
          hashes.delete(file);
          throw error;
        });
      hashes.set(file, hash);
    }
    const id = await hash;
    const existing = objects.get(id);
    if (existing) return existing;
    if (used + reserved + file.size > availableBytes)
      throw new Error("CAPACITY_EXCEEDED");
    const key = crypto.randomUUID() + "." + ext;
    const url = bucket.getPublicUrl(key).data.publicUrl;
    if (new URL(url).protocol !== "https:")
      throw new Error("INVALID_PUBLIC_URL");
    reserved += file.size;
    const result = Promise.resolve()
      .then(async () => {
        const { error } = await bucket.upload(key, file);
        if (error) throw error;
        used += file.size;
        const asset = Object.freeze({
          key,
          url,
          size: file.size,
          mime: file.type,
        });
        saved.set(id, asset);
        persist();
        return asset;
      })
      .catch((error) => {
        objects.delete(id);
        throw error;
      })
      .finally(() => {
        reserved -= file.size;
      });
    objects.set(id, result);
    return result;
  }

  // Null appends a tombstone. Neither old revisions nor physical objects are removed.
  async function revise(name: string, expected: number, file: Blob | null) {
    if (!name.trim()) throw new Error("INVALID_NAME");
    const versions = () => {
      const list = history.get(name) ?? [];
      if (list.length !== expected) throw new Error("REVISION_CONFLICT");
      return list;
    };
    versions();
    const asset = file ? await upload(file) : null;
    const list = versions();
    const latest = list.at(-1);
    if (!latest && !asset) throw new Error("NOT_FOUND");
    if (latest && latest.asset === asset) return latest;
    const version = Object.freeze({ revision: expected + 1, asset });
    list.push(version);
    history.set(name, list);
    persist();
    return version;
  }

  // Feed exact resolved URLs from the document parser, including old revisions if retained.
  function setReferences(document: string, urls: Iterable<string>) {
    const next = new Set(urls);
    for (const url of documents.get(document) ?? []) {
      if (next.has(url)) continue;
      const refs = references.get(url);
      refs?.delete(document);
      if (!refs?.size) references.delete(url);
    }
    for (const url of next) {
      let refs = references.get(url);
      if (!refs) references.set(url, (refs = new Set()));
      refs.add(document);
    }
    if (next.size) documents.set(document, next);
    else documents.delete(document);
  }
  return {
    upload,
    revise,
    setReferences,
    persistence: () => ({ enabled: !!journal, error: persistenceError }),
    names: () => [...history.keys()],
    async uploadBatch(files: readonly Blob[]) {
      files.forEach(check);
      const results: Asset[] = [];
      // Bound peak hash memory to a single file during batch uploads.
      for (const file of files) results.push(await upload(file));
      return results;
    },
    revisions: (name: string) => [...(history.get(name) ?? [])],
    referencedBy: (url: string) => [...(references.get(url) ?? [])],
    capacity: () => ({
      used,
      reserved,
      remaining: availableBytes - used - reserved,
    }),
  };
}
