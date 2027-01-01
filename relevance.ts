type Page = { Title: string; aliases: string[]; body: string };
const key = (s: string) => s.normalize("NFC").toLowerCase().replace(/\s+/g, "");

export function linkStats<T extends Page>(
  posts: T[],
  references: (p: T) => string[],
) {
  const exact = new Set(posts.map((p) => p.Title));
  // Empty resolution marks ambiguity. Never let a later alias claim that key.
  const titles = new Map<string, string>();
  for (const title of exact) {
    const k = key(title);
    titles.set(k, titles.has(k) ? "" : title);
  }
  const names = new Map(titles);
  for (const p of posts)
    for (const a of p.aliases) {
      const k = key(a);
      if (!k || titles.has(k)) continue;
      names.set(k, names.has(k) && names.get(k) !== p.Title ? "" : p.Title);
    }
  const counts = new Map<string, number>();
  for (const p of posts) {
    const targets = new Set(
      references(p).map((s) => (exact.has(s) ? s : names.get(key(s)))),
    );
    for (const t of targets)
      if (t && t !== p.Title) counts.set(t, (counts.get(t) || 0) + 1);
  }
  return {
    counts,
    root: (word: string) => {
      const q = key(word);
      if (names.has(q)) return "";
      const stem = q.replace(
        /(?:으로부터|에게서|에서도|에서는|으로|에서|에게|까지|부터|처럼|보다|와|과|은|는|이|가|을|를|에|의|도|로)$/u,
        "",
      );
      return stem.length >= 2 && stem !== q && names.get(stem) ? stem : "";
    },
  };
}

// Each occurrence owns its root, even if its text repeats under another operator.
export function queryTokens(
  query: string,
  scope: string,
  resolve: (word: string) => string,
) {
  const tokens: {
    raw: string;
    negative: boolean;
    phrase: boolean;
    required: boolean;
    root: string;
  }[] = [];
  for (const m of query.matchAll(/(-?)"([^"]+)"|(-?)(\S+)/g)) {
    const negative = !!(m[1] || m[3]);
    const phrase = !!m[2];
    const required = !phrase && m[4].startsWith("+");
    const raw = m[2] || m[4].replace(/^\+(?=.)/, "");
    const root =
      (scope === "all" || scope === "title") &&
      !negative &&
      !required &&
      !phrase &&
      !raw.includes(":")
        ? resolve(raw)
        : "";
    tokens.push({ negative, phrase, required, raw, root });
    if (tokens.length === 30) break;
  }
  return tokens;
}
