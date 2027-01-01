// Call before score evaluation or spark parsing. No second pass over the table.
export function renderEmptyCell(cell: HTMLTableCellElement, raw: string): boolean {
  const text = raw.trim();
  if (text && !/^spark\(\s*\)$/i.test(text)) return false;
  cell.classList.remove("bad", "pending", "ok");
  if (text) {
    cell.setAttribute("aria-label", "추이 데이터 없음");
    cell.textContent = "—";
  } else {
    cell.textContent = "";
  }
  return true;
}
