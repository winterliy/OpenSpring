// Keep ambiguous normalized names unresolved rather than jumping to a random page.
export function resolveTitles<T extends { p: { Title: string }; t: string[] }>(
  docs: T[],
  normalize: (raw: string) => string,
) {
  const exact = new Map<string, T>();
  const titles = new Map<string, T | undefined>();
  const aliases = new Map<string, T | undefined>();
  for (const doc of docs) {
    exact.set(doc.p.Title, doc);
    doc.t.forEach((key, i) => {
      const map = i === 0 ? titles : aliases;
      map.set(key, map.has(key) && map.get(key) !== doc ? undefined : doc);
    });
  }
  return (raw: string) => {
    const key = normalize(raw);
    if (!key) return;
    return (
      exact.get(raw) ?? (titles.has(key) ? titles.get(key) : aliases.get(key))
    );
  };
}

type Result = {
  score: number;
  tier: number;
  inbound: number;
  p: { Title: string; Date: string };
};
export function orderResults(order: string) {
  return (a: Result, b: Result) => {
    if (order === "date") return b.p.Date.localeCompare(a.p.Date);
    if (order === "name") return a.p.Title.localeCompare(b.p.Title, "ko");
    return (
      (order === "links" ? b.inbound - a.inbound : 0) ||
      b.tier - a.tier ||
      b.score - a.score ||
      a.p.Title.localeCompare(b.p.Title, "ko")
    );
  };
}
