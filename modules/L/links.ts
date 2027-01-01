const key = (value = "") => value.trim().normalize("NFC");
const relation =
  /^=ROLLUP\(([A-Z]{1,2}),[A-Z]{1,2},(?:SUM|AVG|COUNT|MIN|MAX)\)$/;

// Only a ROLLUP on the same row identifies a cell as a list of linked IDs.
// Text that happens to contain an ID elsewhere must survive a rename.
export function renameRow(
  rows: string[][],
  index: number,
  values: string[],
): string[][] {
  if (!Number.isInteger(index) || !rows[index])
    throw Error("수정할 행이 없습니다.");
  const before = key(rows[index][0]);
  const after = key(values[0]);
  const next = rows.slice();
  next[index] = [...values];
  if (before === after) return next;

  const others = new Set(
    rows.filter((_, i) => i !== index).map((row) => key(row[0])),
  );
  const unique = before && !others.has(before) && !before.startsWith("=");
  const invalid =
    !after || after.startsWith("=") || after.includes(",") || others.has(after);
  for (const [i, row] of next.entries()) {
    const columns = new Set<number>();
    for (const expr of row) {
      if (!expr.startsWith("=")) continue;
      const match = relation.exec(expr.replace(/\s+/g, "").toUpperCase());
      if (!match) continue;
      const col =
        [...match[1]].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1;
      if (col > 0 && row[col] && !row[col].startsWith("=")) columns.add(col);
    }
    for (const col of columns) {
      const tokens = row[col].split(",");
      let changed = false;
      for (const [j, token] of tokens.entries()) {
        const id = key(token);
        if (!id) continue;
        const linked = unique && id === before;
        if (invalid && (linked || id === after))
          throw Error(
            "연결된 행의 이름은 비어 있거나 중복될 수 없습니다. 쉼표와 첫 글자의 등호도 제외하세요.",
          );
        if (linked) {
          tokens[j] = token.replace(/\S(?:.*\S)?/u, () => after);
          changed = true;
        }
      }
      if (changed) {
        if (next[i] === rows[i]) next[i] = [...row];
        next[i][col] = tokens.join(",");
      }
    }
  }
  return next;
}
