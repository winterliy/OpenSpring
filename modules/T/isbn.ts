export function isbnQuery(raw: string) {
  const s = raw.replace(/[\s-]/g, "").toUpperCase();
  if (
    /^\d{13}$/.test(s) &&
    /^97[89]/.test(s) &&
    [...s].reduce((sum, c, i) => sum + Number(c) * (i % 2 ? 3 : 1), 0) % 10 ===
      0
  )
    return "isbn:" + s;
  if (
    /^\d{9}[\dX]$/.test(s) &&
    [...s].reduce(
      (sum, c, i) => sum + (c === "X" ? 10 : Number(c)) * (10 - i),
      0,
    ) %
      11 ===
      0
  )
    return "isbn:" + s;
  throw Error("ISBN 10자리 또는 13자리와 검증 숫자를 확인하세요.");
}
