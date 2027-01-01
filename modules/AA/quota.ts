// Fetch per signed-in batch. Never cache across users or infer bucket-wide free space.
type QuotaClient = {
  rpc(name: "wiki_media_usage"): PromiseLike<{ data: unknown; error: unknown }>;
};
export type Quota = Readonly<{
  usedBytes: number | null;
  objects: number | null;
  remainingUploads: number | null;
  canUpload: boolean | null;
}>;
const unavailable: Quota = Object.freeze({
  usedBytes: null,
  objects: null,
  remainingUploads: null,
  canUpload: null,
});
function count(value: unknown) {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0
    ? value
    : null;
}

// When unavailable, keep local size checks and let the bucket policy enforce writes.
export async function readQuota(client: QuotaClient | null): Promise<Quota> {
  if (!client) return unavailable;
  try {
    const { data, error } = await client.rpc("wiki_media_usage");
    if (error || !data || typeof data !== "object") return unavailable;
    const row = data as Record<string, unknown>;
    const remaining = count(row.remainingUploads);
    return {
      usedBytes: count(row.usedBytes),
      objects: count(row.objects),
      remainingUploads:
        remaining !== null && remaining <= 10 ? remaining : null,
      canUpload: typeof row.canUpload === "boolean" ? row.canUpload : null,
    };
  } catch {
    return unavailable;
  }
}
