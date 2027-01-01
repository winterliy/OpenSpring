// Only patch unique, top-level, canonical dataset fences. Ambiguous sources
// (including duplicate blocks) require the author to choose where to paste.
export function datasetRange(source: string, original: string[][]) {
  const expected = JSON.stringify(original);
  let match: { start: number; end: number } | undefined;
  let canonical = false;
  let fence = "",
    start = -1;
  for (const line of source.matchAll(/^([^\n]*)$/gm)) {
    const text = line[1].trimEnd();
    if (!fence) {
      const open = /^ {0,3}(`{3,}|~{3,})/.exec(text);
      if (!open) continue;
      fence = open[1];
      canonical = text === "```dataset";
      const info = text.slice(open[0].length).trim();
      start = /^dataset(?:\s|$)/i.test(info) ? line.index : -1;
      continue;
    }
    const close = text.trimStart();
    if (
      !close.startsWith(fence) ||
      close.split("").some((ch) => ch !== fence[0])
    )
      continue;
    if (start >= 0) {
      const rows = source
        .slice(start, line.index)
        .split("\n")
        .slice(1)
        .filter((x) => x.trim())
        .map((row) => row.split("|").map((v) => v.trim()));
      if (JSON.stringify(rows) === expected) {
        if (match || !canonical) return;
        match = { start, end: line.index + line[1].length };
      }
    }
    fence = "";
  }
  return match;
}
