// Preserve the first position of each group and retain the winning row intact.
export function dedupe(rows) {
  const result = [];
  const positions = new Map();
  for (const row of rows) {
    const { url, digest } = row;
    const parsed =
      typeof digest === "string" && digest.trim() && URL.parse(url);
    if (!parsed || !["http:", "https:"].includes(parsed.protocol)) {
      result.push(row);
      continue;
    }
    const key = parsed.origin + "\n" + digest;
    const index = positions.get(key);
    if (index === undefined) {
      positions.set(key, result.length);
      result.push(row);
      continue;
    }
    const previous = result[index].url;
    if (
      url.length < previous.length ||
      (url.length === previous.length && url < previous)
    ) {
      result[index] = row;
    }
  }
  return result;
}
