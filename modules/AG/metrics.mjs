// Independent judgments use a document id, not the URL key used by the ranker.
function checkId(id) {
  if (typeof id === "string" ? !id.trim() : !Number.isSafeInteger(id))
    throw TypeError("invalid document id");
}

export function evaluate(ranking, judgments, k) {
  if (!Number.isSafeInteger(k) || k < 1) throw RangeError("invalid cutoff");
  if (!Array.isArray(ranking) || !(judgments instanceof Map))
    throw TypeError("expected a ranking array and a judgment map");

  // Validate even off-page labels: they affect recall and ideal DCG.
  const frequencies = new Map();
  let positives = 0;
  for (const [id, label] of judgments) {
    checkId(id);
    if (
      !Number.isFinite(label?.grade) ||
      label.grade < 0 ||
      label.grade >= 1024
    )
      throw RangeError("invalid relevance grade");
    if (label.spam !== undefined && typeof label.spam !== "boolean")
      throw TypeError("invalid spam label");
    if (!label.spam && label.grade > 0) {
      positives++;
      frequencies.set(label.grade, (frequencies.get(label.grade) ?? 0) + 1);
    }
  }

  // Sort distinct grades only. Slot counts stop at the requested cutoff.
  const gain = (grade, i) => Math.expm1(grade * Math.LN2) / Math.log2(i + 2);
  let ideal = 0,
    slot = 0;
  for (const grade of [...frequencies.keys()].sort((a, b) => b - a)) {
    const end = Math.min(k, slot + frequencies.get(grade));
    while (slot < end) ideal += gain(grade, slot++);
    if (slot === k) break;
  }
  if (!Number.isFinite(ideal)) throw RangeError("ideal gain overflow");

  const seen = new Set();
  const length = Math.min(ranking.length, k);
  let duplicates = 0,
    spam = 0,
    dcg = 0,
    relevant = 0,
    rr = 0;
  for (let i = 0; i < length; i++) {
    const id = ranking[i]?.id;
    checkId(id);
    const label = judgments.get(id);
    if (!label) throw Error("Unjudged result " + id);
    // Spam occupies a slot even if repeated. Relevance is credited only once.
    if (label.spam) spam++;
    if (seen.has(id)) {
      duplicates++;
      continue;
    }
    seen.add(id);
    if (!label.spam && label.grade > 0) {
      relevant++;
      if (!rr) rr = 1 / (i + 1);
      dcg += gain(label.grade, i);
    }
  }
  return {
    recall: positives ? relevant / positives : 0,
    precision: relevant / k,
    rr,
    ndcg: ideal ? dcg / ideal : 0,
    spamRate: spam / (length || 1),
    duplicateRate: duplicates / (length || 1),
  };
}
