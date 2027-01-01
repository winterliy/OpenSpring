export const norm = (s: string) =>
  s.normalize("NFC").toLowerCase().replace(/\s+/g, "");
export const initial = (s: string) =>
  s.replace(
    /[가-힣]/g,
    (c) =>
      "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ"[
        Math.floor((c.charCodeAt(0) - 44032) / 588)
      ],
  );

const keys = "qwertyuiopasdfghjklzxcvbnmQWERTOP";
const letters =
  "ㅂㅈㄷㄱㅅㅛㅕㅑㅐㅔㅁㄴㅇㄹㅎㅗㅓㅏㅣㅋㅌㅊㅍㅠㅜㅡㅃㅉㄸㄲㅆㅒㅖ";
export function koreanKeys(q: string) {
  return [...q].map(
    (c) =>
      letters[keys.indexOf(c)] || letters[keys.indexOf(c.toLowerCase())] || c,
  );
}

// Restrict expansion to complete title words, so e.g. 메모 does not hit 메모리.
const families = [
  ["도움말", "사용법", "이용안내", "가이드"],
  ["회원가입", "가입하기", "계정생성"],
  ["비밀번호", "암호", "패스워드"],
  ["동영상", "영상", "비디오"],
  ["사진", "이미지"],
  ["즐겨찾기", "북마크"],
  ["캘린더", "달력"],
  ["전자우편", "이메일", "메일"],
];
export function synonyms(q: string) {
  return (
    families.find((group) => group.includes(q))?.filter((s) => s !== q) ?? []
  );
}

// Three-syllable queries only accept one neighbouring vowel on the same
// two-set keyboard row. The onset, final consonant and first syllable stay fixed.
const vowelRows = ["ㅛㅕㅑㅐㅔ", "ㅗㅓㅏㅣ", "ㅠㅜㅡ"];
const vowels = "ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ";
function shortTypo(a: string, b: string) {
  if (a[0] !== b[0] || !/^[가-힣]{3}$/.test(a) || !/^[가-힣]{3}$/.test(b))
    return false;
  const i = a[1] === b[1] ? 2 : 1;
  if (i === 1 && a[2] !== b[2]) return false;
  const x = a.charCodeAt(i) - 44032;
  const y = b.charCodeAt(i) - 44032;
  if (Math.floor(x / 588) !== Math.floor(y / 588) || x % 28 !== y % 28)
    return false;
  const pair =
    vowels[Math.floor(x / 28) % 21] + vowels[Math.floor(y / 28) % 21];
  return vowelRows.some(
    (row) => row.includes(pair) || row.includes(pair[1] + pair[0]),
  );
}

// A single insertion, deletion, adjacent swap or substitution, with a shared prefix.
function typo(a: string, b: string) {
  if (a.length === 3 && b.length === 3) return shortTypo(a, b);
  if (
    a.length < 4 ||
    b.length < 4 ||
    a[0] !== b[0] ||
    Math.abs(a.length - b.length) > 1
  )
    return false;
  let i = 1;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length !== b.length)
    return (
      a.slice(i + Number(a.length > b.length)) ===
      b.slice(i + Number(b.length > a.length))
    );
  return (
    i < a.length &&
    (a.slice(i + 1) === b.slice(i + 1) ||
      (a[i] === b[i + 1] &&
        a[i + 1] === b[i] &&
        a.slice(i + 2) === b.slice(i + 2)))
  );
}

export function titleIndex(title: string, aliases: string[]) {
  const values = [title, ...aliases];
  const t = values.map(norm).filter(Boolean);
  const words = new Set([...t, ...values.flatMap((v) => normWords(v))]);
  return { t, words, initials: t.map(initial) };
}
function normWords(value: string) {
  return value
    .split(/[\s/:·()]+/)
    .map(norm)
    .filter(Boolean);
}

export function titleMatch(
  doc: ReturnType<typeof titleIndex>,
  query: string,
  related: string[],
  converted: string,
  allowTypo: boolean,
) {
  if (!query) return 0;
  if (doc.t.includes(query)) return 500;
  if (doc.initials.includes(query)) return 420;
  if (converted && doc.t.includes(converted)) return 380;
  if (
    doc.t.some((s) => s.includes(query)) ||
    doc.initials.some((s) => s.includes(query))
  )
    return 200;
  if (related.some((s) => doc.words.has(s))) return 160;
  if (allowTypo && doc.t.some((s) => typo(query, s))) return 60;
  return 0;
}

export function exactTier(title: string, raw: string, query: string) {
  return !query ? 0 : title === raw ? 2 : norm(title) === query ? 1 : 0;
}
export const linkBoost = (n: number) => Math.min(12, 3 * Math.log2(1 + n));
