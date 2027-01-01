// Match the dataset parser's body limit. Fence markers are not part of its input.
export function serializeDataset(rows: string[][]): string {
  const width = rows[0]?.length;
  if (!width || width > 50 || rows.length > 1001)
    throw new Error("표는 제목 행과 최대 50열, 데이터 1,000행으로 구성하세요.");

  const lines: string[] = [];
  let size = rows.length - 1;
  for (const row of rows) {
    if (!row.length || row.length > width)
      throw new Error("각 행에는 제목 열 수 이하의 셀을 입력하세요.");
    for (const value of row) {
      if (typeof value !== "string" || /[|\r\n\u2028\u2029\0]|```/.test(value))
        throw new Error(
          "셀에 세로줄, 줄바꿈, 제어 문자 또는 연속된 백틱 세 개를 사용할 수 없습니다.",
        );
    }
    const line = row.join(" | ");
    if (!line.trim()) throw new Error("내용이 없는 행은 복사할 수 없습니다.");
    size += line.length;
    if (size > 50000)
      throw new Error("블록은 50,000자까지 작성할 수 있습니다.");
    lines.push(line);
  }
  return "```dataset\n" + lines.join("\n") + "\n```";
}
