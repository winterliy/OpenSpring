// Estimate only the decoded response bytes collected by the crawler.
// Cached body bytes are a storage snapshot, not additional traffic.
export function estimate(statsArray, rate = 0) {
  if (!Array.isArray(statsArray)) throw new TypeError("Expected crawl statistics");
  if (!Number.isFinite(rate) || rate < 0) throw new RangeError("Invalid USD/GiB");
  const totals = { requests: 0, bytes: 0, bodyBytes: 0, rows: 0 };
  const fields = Object.keys(totals);
  for (const stats of statsArray) {
    for (const key of fields) {
      const count = stats?.[key];
      if (!Number.isSafeInteger(count) || count < 0)
        throw new RangeError(`Invalid crawl counter: ${key}`);
      totals[key] += count;
      if (!Number.isSafeInteger(totals[key])) throw new RangeError("Counter overflow");
    }
  }
  const transferGiB = totals.bytes / 2 ** 30;
  const estimatedUsd = transferGiB * rate;
  if (!Number.isFinite(estimatedUsd)) throw new RangeError("Cost overflow");
  return { ...totals, transferGiB, usdPerGiB: rate, estimatedUsd };
}
