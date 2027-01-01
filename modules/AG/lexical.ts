// BM25 over literal substrings. Substrings preserve Korean particles and compounds.
const normalize = (value: string) =>
  value.normalize("NFC").toLowerCase().replace(/\s+/g, " ");
export function lexicalScores(texts: readonly string[], query: string) {
  const terms = [
    ...new Set(normalize(query).trim().split(" ").filter(Boolean)),
  ].slice(0, 12);
  const result = new Float64Array(texts.length);
  if (!terms.length || !texts.length) return result;
  const avg = texts.reduce((n, s) => n + s.length, 0) / texts.length || 1;
  const counts = new Uint8Array(texts.length);
  const first = new Int32Array(texts.length).fill(-1);
  const last = new Int32Array(texts.length).fill(-1);
  const ordered = new Uint8Array(texts.length).fill(1);
  for (const term of terms) {
    let df = 0;
    for (let i = 0; i < texts.length; i++) {
      const s = texts[i];
      let n = 0,
        pos = s.indexOf(term);
      if (pos >= 0) {
        df++;
        if (first[i] < 0) first[i] = pos;
        const after = s.indexOf(term, last[i] + 1);
        if (after < 0) ordered[i] = 0;
        else last[i] = after;
        while (pos >= 0 && n < 16) {
          n++;
          pos = s.indexOf(term, pos + term.length);
        }
      } else ordered[i] = 0;
      counts[i] = n;
    }
    const idf = Math.log(1 + (texts.length - df + 0.5) / (df + 0.5));
    for (let i = 0; i < texts.length; i++) {
      const tf = counts[i];
      if (tf)
        result[i] +=
          (idf * tf * 2.2) /
          (tf + 1.2 * (0.25 + (0.75 * texts[i].length) / avg));
    }
  }
  if (terms.length > 1)
    for (let i = 0; i < texts.length; i++) {
      if (ordered[i]) result[i] += 6 / (1 + (last[i] - first[i]) / 32);
    }
  return result;
}

export function prepareCorpus(
  fields: readonly { title: string; body: string }[],
) {
  const titles = fields.map((d) => normalize(d.title));
  const bodies = fields.map((d) => normalize(d.body));
  return (q: string, scope: string) => {
    const a = scope === "body" ? null : lexicalScores(titles, q);
    const b = scope === "title" ? null : lexicalScores(bodies, q);
    return titles.map((_, i) =>
      Math.min(35, 4 * (a?.[i] ?? 0) + (b?.[i] ?? 0)),
    );
  };
}
