import { createAssets, type Bucket } from "./assets";
import { validateMedia, safePreview } from "./preview";
import { indexHistory } from "./references";
import { readQuota, type Quota } from "./quota";

// Bind once per Writer, never share a session across users.
export function writerAssets(options: {
  member: string;
  current: () => string | null;
  bucket: Bucket;
  rpc?: Parameters<typeof readQuota>[0];
  storage?: Pick<Storage, "getItem" | "setItem">;
}) {
  const { member, current, bucket, storage } = options;
  function guard() {
    if (!member || member !== current()) throw Error("SESSION_CHANGED");
  }
  guard();
  const origin = new URL(bucket.getPublicUrl("origin").data.publicUrl).origin;
  const key = JSON.stringify(["os-media-v1", origin, member]);
  let quota: Quota | null = null;
  let left: number | null = null;
  let busy = false;
  const store = createAssets(
    {
      getPublicUrl: (k) => bucket.getPublicUrl(k),
      async upload(k, f) {
        guard();
        if (!busy || quota?.canUpload === false || left === 0)
          throw Error("UPLOAD_DENIED");
        const response = await bucket.upload(k, f);
        if (!response.error && left !== null) left--;
        return response;
      },
    },
    Infinity,
    storage
      ? {
          read: () => storage.getItem(key),
          write: (v) => storage.setItem(key, v),
        }
      : undefined,
  );
  return {
    names() {
      guard();
      return store.names();
    },
    async send(batch: readonly (readonly [string, File])[]) {
      guard();
      if (busy) throw Error("BUSY");
      busy = true;
      try {
        for (const [, file] of batch) await validateMedia(file);
        quota = await readQuota(options.rpc ?? null);
        left = quota.remainingUploads;
        const replacements = new Map<string, string>();
        for (const [path, file] of batch) {
          guard();
          const version = await store.revise(
            file.name,
            store.revisions(file.name).length,
            file,
          );
          guard();
          replacements.set(path, version.asset!.url);
        }
        return {
          replacements,
          quotaBefore: quota,
          remainingUploads: left,
          persistence: store.persistence(),
        };
      } finally {
        busy = false;
      }
    },
    history(name: string) {
      guard();
      return store.revisions(name);
    },
    remove(name: string, revision: number) {
      guard();
      if (busy) throw Error("BUSY");
      return store.revise(name, revision, null);
    },
    index(title: string, rows: Parameters<typeof indexHistory>[3]) {
      guard();
      return indexHistory(store, origin, title, rows);
    },
    references(url: string) {
      guard();
      return store.referencedBy(url);
    },
    preview(file: Blob, signal?: AbortSignal) {
      guard();
      return safePreview(file, true, signal);
    },
  };
}
