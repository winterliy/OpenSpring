// Build a comparison key only. Keep the original URL intact for navigation.
function identity(value) {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password) return;
    // Serialize all query keys consistently, including untracked URLs. Deleting
    // a single parameter in-place otherwise changes %20 to + for only one hit.
    if (url.search) {
      const params = new URLSearchParams();
      for (const [key, val] of url.searchParams) {
        if (
          !/^(utm_(source|medium|campaign|content|term|id)|gclid|fbclid|msclkid)$/i.test(
            key,
          )
        )
          params.append(key, val);
      }
      url.search = params.toString();
    }
    // Hash routes can designate separate articles.
    return url.href;
  } catch {
    return;
  }
}

const words = (s) =>
  s
    .normalize("NFKC")
    .replace(/[\u200B\uFEFF]/g, "")
    .toLowerCase()
    .match(/[\p{L}\p{N}]+/gu) ?? [];

// Apply to already matched, ranked web documents BEFORE slicing a page.
// Repetition is only a weak signal. Demote rather than remove suspect titles.
export function refineWebHits(hits, query) {
  const parts = words(query);
  const terms = new Set(parts);
  const phrase = parts.join("");
  const stuffing = phrase.length >= 2 ? phrase.repeat(4) : "";
  const regular = new Map();
  const repeated = new Map();
  for (const hit of hits) {
    if (
      typeof hit?.url !== "string" ||
      typeof hit.title !== "string" ||
      !hit.title.trim()
    )
      continue;
    const id = identity(hit.url);
    if (!id || regular.has(id)) continue;
    const tokens = words(hit.title);
    const counts = new Map();
    // Detect joined Korean keyword stuffing and punctuation between repeats.
    const compact = tokens.join("");
    const suspect =
      (stuffing.length > 0 &&
        compact.length <= stuffing.length * 2 &&
        compact.includes(stuffing)) ||
      tokens.some((token) => {
        if (!terms.has(token)) return false;
        const n = (counts.get(token) ?? 0) + 1;
        counts.set(token, n);
        return n >= 4 && n * 2 >= tokens.length;
      });
    if (suspect) {
      if (!repeated.has(id)) repeated.set(id, hit);
    } else {
      repeated.delete(id);
      regular.set(id, hit);
    }
  }
  return [...regular.values(), ...repeated.values()];
}
