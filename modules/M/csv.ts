// RFC-style comma-separated values. Only the first record supplies headings.
export function csvTable(raw: string): string {
  const text = raw.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  if (!text.trim() || text.includes("\0"))
    throw Error("CSV 내용을 확인하세요.");
  const rows: string[] = [];
  let fields: string[] = [],
    cell = "",
    quoted = false,
    closed = false,
    width = 0;
  const invalid = (reason: string) =>
    Error(
      "CSV " +
        (rows.length + 1) +
        "행 " +
        (fields.length + 1) +
        "열 · " +
        reason,
    );
  for (let i = 0; i <= text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === undefined) throw invalid("따옴표가 닫히지 않았습니다.");
      if (c !== '"') cell += c;
      else if (text[i + 1] === '"') {
        cell += '"';
        i++;
      } else {
        quoted = false;
        closed = true;
      }
      continue;
    }
    if (c === undefined || c === "\n" || c === ",") {
      if (!fields.length && !cell && !closed && c !== ",") continue;
      // Keep pasted markup, pipes and embedded newlines inside the cell.
      fields.push(
        cell
          .replace(
            /[&<>|\\`*_~\[\]{}-]/g,
            (ch) => "&#" + ch.charCodeAt(0) + ";",
          )
          .replace(/\n/g, "<br>"),
      );
      cell = "";
      closed = false;
      if (c === ",") continue;
      if (!width) width = fields.length;
      if (width !== fields.length)
        throw Error(
          `CSV ${rows.length + 1}행 · 제목 행은 ${width}열이고 이 행은 ${fields.length}열입니다.`,
        );
      rows.push("| " + fields.join(" | ") + " |");
      fields = [];
    } else if (closed)
      throw invalid("닫는 따옴표 다음에는 쉼표나 줄바꿈이 필요합니다.");
    else if (c === '"') {
      if (cell) throw invalid("따옴표는 필드 시작에만 사용할 수 있습니다.");
      quoted = true;
    } else cell += c;
  }
  rows.splice(1, 0, "| " + "--- | ".repeat(width).trimEnd());
  return rows.join("\n");
}
