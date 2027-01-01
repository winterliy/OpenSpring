import { blocks } from "./edit";
import { btn, modal, toast, note } from "../../blocks";
import { parse } from "../../wiki";
import { marked } from "marked";
import clean from "dompurify";

// Keep untouched separators in the original source, even across a multi-block selection.
export function selectionSpans(
  body: string,
  from: number,
  to: number,
): { start: number; end: number; fragment?: boolean }[] {
  const spans = blocks(body);
  if (from === to)
    return spans.length ? spans : [{ start: body.length, end: body.length }];
  const result: { start: number; end: number; fragment?: boolean }[] = [];
  const selection = { start: from, end: to, fragment: false };
  for (const { start, end } of spans) {
    if (end <= from) result.push({ start, end });
    else if (start < from) {
      result.push({ start, end: from, fragment: true });
      selection.fragment = true;
    }
  }
  result.push(selection);
  for (const { start, end } of spans) {
    if (start >= to) result.push({ start, end });
    else if (end > to) {
      result.push({ start: to, end, fragment: true });
      selection.fragment = true;
    }
  }
  return result;
}

export function visual(
  area: HTMLTextAreaElement,
  apply: (s: string, i: number) => void,
) {
  const original = area.value,
    body = parse(original).body,
    offset = original.length - body.length;
  const from = Math.max(0, area.selectionStart - offset),
    to = Math.max(0, area.selectionEnd - offset);
  const spans = selectionSpans(body, from, to);
  const selected = to > from;
  const d = modal("시각 편집", "wideStudio");
  const picker = document.createElement("select"),
    bar = document.createElement("div");
  picker.setAttribute("aria-label", "편집할 블록");
  picker.className = "writerPicker";
  const canvas = document.createElement("div"),
    raw = document.createElement("textarea");
  canvas.className = "visualSheet";
  canvas.contentEditable = "true";
  canvas.setAttribute("role", "textbox");
  canvas.setAttribute("aria-label", "블록 시각 편집");
  raw.className = "writerRaw";
  raw.setAttribute("aria-label", "전용 문법 원문");
  let current = 0,
    initial = "",
    sourceOnly = false;
  const edits = new Map<number, string>();
  const source = (i: number) => body.slice(spans[i].start, spans[i].end);
  spans.forEach((s, i) => {
    const label =
      selected && s.start === from
        ? "선택 영역"
        : source(i).slice(0, 50).replace(/\s+/g, " ");
    picker.add(new Option(i + 1 + " · " + (label || "새 블록"), String(i)));
  });
  const persist = () => {
    const value = sourceOnly ? raw.value : canvas.innerHTML;
    if (value === initial) edits.delete(current);
    else edits.set(current, value);
  };
  const show = (i: number) => {
    current = i;
    picker.selectedIndex = i;
    const text = source(i);
    // Lossy Markdown conversion is inappropriate for native markup and embeds.
    sourceOnly =
      (!!spans[i].fragment &&
        !/^[\p{L}\p{N}]+(?: [\p{L}\p{N}]+)*$/u.test(text)) ||
      /(?:\[\[|\[\*|\{\{\{|\|\||^\s*(?:`{3}|~{3}|={1,6} |\||#(?:redirect|넘겨주기))|!\[|<\/?[a-z]|\[\w+\(|--\S|~~|^ *:?-+:? *\|)/im.test(
        text,
      );
    if (sourceOnly) rawBlocks.add(i);
    canvas.hidden = bar.hidden = sourceOnly;
    raw.hidden = !sourceOnly;
    if (sourceOnly) {
      initial = text;
      raw.value = edits.get(i) ?? text;
    } else {
      canvas.innerHTML = clean.sanitize(marked.parse(text, { async: false }), {
        ALLOWED_TAGS: [
          "p",
          "br",
          "strong",
          "b",
          "i",
          "em",
          "ul",
          "li",
          "ol",
          "h1",
          "h2",
          "h3",
          "h4",
          "h5",
          "h6",
          "blockquote",
          "pre",
          "code",
          "a",
          "hr",
        ],
        ALLOWED_ATTR: ["href"],
      });
      initial = canvas.innerHTML;
      if (edits.has(i)) canvas.innerHTML = edits.get(i)!;
    }
  };
  picker.onchange = () => {
    persist();
    show(picker.selectedIndex);
  };
  canvas.onpaste = (e) => {
    e.preventDefault();
    document.execCommand(
      "insertText",
      false,
      e.clipboardData?.getData("text/plain") || "",
    );
  };
  canvas.ondrop = (e) => e.preventDefault();
  bar.className = "sbar";
  for (const [name, cmd, value] of [
    ["굵게", "bold"],
    ["기울임", "italic"],
    ["제목", "formatBlock", "h2"],
    ["본문", "formatBlock", "p"],
    ["목록", "insertUnorderedList"],
    ["인용", "formatBlock", "blockquote"],
    ["실행 취소", "undo"],
  ]) {
    const action = btn(name, () => {
      canvas.focus();
      document.execCommand(cmd, false, value);
    });
    action.onmousedown = (e) => e.preventDefault();
    bar.append(action);
  }
  const preview = btn("변환 결과 확인", async () => {
    persist();
    if (!edits.size) return toast("변경한 내용이 없습니다.");
    const edited = new Map(edits);
    const stale = () => {
      persist();
      return (
        !d.open ||
        area.value !== original ||
        edits.size !== edited.size ||
        [...edited].some(([index, value]) => edits.get(index) !== value)
      );
    };
    const rich = [...edited.keys()].some((i) => !rawBlocks.has(i));
    preview.disabled = true;
    let convert;
    try {
      if (rich)
        convert = new (await import("turndown")).default({
          headingStyle: "atx",
          codeBlockStyle: "fenced",
        });
    } catch {
      return toast("변환 도구를 열 수 없습니다. 다시 시도하세요.");
    } finally {
      preview.disabled = false;
    }
    if (stale()) return toast("내용이 바뀌었습니다. 다시 확인하세요.");
    let result = original.slice(0, offset),
      cursor = 0;
    for (const [i, value] of [...edited].sort(([a], [b]) => a - b)) {
      const { start, end } = spans[i];
      result +=
        body.slice(cursor, start) +
        (rawBlocks.has(i) ? value : convert!.turndown(value));
      cursor = end;
    }
    result += body.slice(cursor);
    const check = modal("변환된 Markdown", "side"),
      pre = document.createElement("pre");
    pre.textContent = result;
    check.append(
      pre,
      btn("원문에 적용", () => {
        if (stale()) {
          check.close();
          return toast("내용이 바뀌었습니다. 다시 확인하세요.");
        }
        apply(result, Math.min(result.length, offset + spans[current].start));
        check.close();
        d.close();
      }),
    );
  });
  const rawBlocks = new Set<number>();
  d.append(
    note(
      "블록을 바꿔가며 편집하세요. 공백이나 기호가 포함된 블록 조각과 위키 문법·표·코드는 원문으로 표시합니다. 변경한 블록만 변환합니다.",
    ),
    picker,
    bar,
    canvas,
    raw,
    preview,
  );
  show(
    Math.max(
      0,
      spans.findIndex((s) => (selected ? s.start === from : s.end >= from)),
    ),
  );
}
