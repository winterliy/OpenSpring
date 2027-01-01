type Span = { start: number; end: number };
export type Issue = Span & { message: string; fix: string };
function scan(text: string) {
  const spans: Span[] = [],
    issues: Issue[] = [];
  const braces: number[] = [];
  let start = -1,
    end = 0,
    fence = "",
    open = 0;
  const flush = () => {
    if (start >= 0) spans.push({ start, end });
    start = -1;
  };
  for (const line of text.matchAll(/(?:^|(?<=\n))[^\r\n]*/g)) {
    const s = line[0],
      at = line.index!;
    if (!fence && !braces.length && !s.trim()) {
      flush();
      continue;
    }
    if (start < 0) start = at;
    end = at + s.length;
    if (fence) {
      const t = s.trim();
      if (t.length >= fence.length && t.split("").every((c) => c === fence[0]))
        fence = "";
      continue;
    }
    const marker = s.match(/^ {0,3}(`{3,}|~{3,})/);
    if (marker) {
      fence = marker[1];
      open = at;
      continue;
    }
    const links: number[] = [];
    for (const m of s.matchAll(/\\.|(`+).*?\1|\[\[|\]\]|\{{3}|\}{3}/g)) {
      if (m[0] === "{{{") braces.push(at + m.index!);
      if (m[0] === "}}}") braces.pop();
      if (m[0] === "[[") links.push(m.index!);
      if (m[0] === "]]") links.pop();
    }
    if (links.length)
      issues.push({
        start: at + links[0],
        end,
        message: "닫히지 않은 위키 링크",
        fix: "]]".repeat(links.length),
      });
  }
  flush();
  const newline = text.includes("\r\n") ? "\r\n" : "\n";
  const separator = text.endsWith("\n") ? "" : newline;
  if (fence)
    issues.push({
      start: open,
      end: text.length,
      message: "닫히지 않은 코드 블록",
      fix: separator + fence,
    });
  // A closing brace inside an unfinished code fence would remain literal.
  else if (braces.length)
    issues.push({
      start: braces[0],
      end: text.length,
      message: "닫히지 않은 위키 블록",
      fix: separator + ("}}}" + newline).repeat(braces.length - 1) + "}}}",
    });
  return { spans, issues };
}
export function blocks(text: string) {
  return scan(text).spans;
}
export function diagnostics(text: string) {
  return scan(text).issues;
}
export function moveBlock(
  text: string,
  index: number,
  delta: number,
  spans = blocks(text),
) {
  if (Math.abs(delta) !== 1 || !Number.isInteger(index)) return text;
  const a = spans[Math.min(index, index + delta)],
    b = spans[Math.max(index, index + delta)];
  if (!a || !b) return text;
  return (
    text.slice(0, a.start) +
    text.slice(b.start, b.end) +
    text.slice(a.end, b.start) +
    text.slice(a.start, a.end) +
    text.slice(b.end)
  );
}

// Expand only explicit cursor prefixes. Never send source text to a completion service.
export const snippets = [
  ["접기", "{{{#!folding 제목\n내용\n}}}"],
  ["각주", "[* 설명]"],
  ["분류", "[[분류:이름]]"],
  ["표", "||제목||값||\n||항목||내용||"],
  ["제목", "== 제목 =="],
  ["수식", "```math\nE=mc^2\n```"],
  ["mermaid", "```mermaid\nflowchart LR\n A --> B\n```"],
  ["차트", '```chart\n{"type":"bar","labels":["A"],"values":[1]}\n```'],
] as const;
