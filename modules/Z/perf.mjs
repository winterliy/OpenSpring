const githubHost = /(?:^|\.)(?:github\.com|githubusercontent\.com|githubassets\.com)\.?$/i;
const bytes = (n) => Number.isSafeInteger(n) && n > 0 ? n : 0;

// Resource Timing can report zero for cached and cross-origin resources.
// Count only observed transfers as duplicates. Never expose raw URLs.
export function summarize(resources) {
  const seen = new Set();
  const result = {
    requests: 0,
    transferBytes: 0,
    encodedBytes: 0,
    duplicateTransfers: 0,
    duplicateBytes: 0,
    githubRequests: 0,
  };
  for (const entry of resources) {
    if (typeof entry?.name !== "string") continue;
    const url = URL.parse(entry.name);
    if (!url || !["http:", "https:"].includes(url.protocol)) continue;
    result.requests++;
    if (githubHost.test(url.hostname)) result.githubRequests++;
    result.encodedBytes += bytes(entry.encodedBodySize);
    const size = bytes(entry.transferSize);
    if (!size) continue;
    result.transferBytes += size;
    url.hash = "";
    if (seen.has(url.href)) {
      result.duplicateTransfers++;
      result.duplicateBytes += size;
    } else {
      seen.add(url.href);
    }
  }
  return result;
}
