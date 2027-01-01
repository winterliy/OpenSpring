// Scan literal mentions conservatively, even in examples. Never infer that a
// remote object is safe to purge from an incomplete set of local revisions.
const bucket = "/storage/v1/object/public/wiki-media/";
const key =
  /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.(?:png|jpg|webp|gif|mp4|webm|mp3|ogg|wav)$/;

function projectOrigin(value: string) {
  const url = new URL(value);
  if (url.protocol !== "https:" || url.username || url.password)
    throw new Error("INVALID_PROJECT_ORIGIN");
  return url.origin;
}

function extract(source: string, origin: string): string[] {
  const urls = new Set<string>();
  const pattern = /(?:^|[\s(`"'<>\[|=])(https:\/\/[^\s`"'<>\[\]()|]+)/gi;
  for (const [, raw] of source.matchAll(pattern)) {
    if (!raw.includes(bucket)) continue;
    let url: URL;
    try {
      url = new URL(raw);
    } catch {
      continue;
    }
    if (url.origin !== origin || url.username || url.password) continue;
    if (!url.pathname.startsWith(bucket)) continue;
    const filename = url.pathname.slice(bucket.length);
    if (key.test(filename)) urls.add(origin + bucket + filename);
  }
  return [...urls];
}

export function mediaReferences(source: string, origin: string): string[] {
  return extract(source, projectOrigin(origin));
}

// A partial history refresh never removes previous revisions. JSON tuple keys
// keep titles containing punctuation separate from the revision identifier.
export function indexHistory(
  store: { setReferences(document: string, urls: Iterable<string>): void },
  origin: string,
  title: string,
  history: Iterable<{ Hash: string; Text: string }>,
): number {
  const project = projectOrigin(origin);
  const indexed = new Set<string>();
  for (const { Hash, Text } of history) {
    if (!Hash || indexed.has(Hash)) continue;
    indexed.add(Hash);
    store.setReferences(
      JSON.stringify([project, title, Hash]),
      extract(Text, project),
    );
  }
  return indexed.size;
}
