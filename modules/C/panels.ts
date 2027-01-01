import { btn, modal, note, toast } from "../../blocks";
import { blocks, diagnostics, moveBlock, snippets } from "./edit";
import { parse } from "../../wiki";

type Apply = (s: string, i: number) => void;

export function rearrange(area: HTMLTextAreaElement, apply: Apply) {
  const original = area.value,
    initial = parse(original).body,
    header = original.slice(0, original.length - initial.length);
  if (
    diagnostics(initial).some(
      (issue) =>
        issue.fix.includes("`") ||
        issue.fix.includes("~") ||
        issue.fix.includes("}}}"),
    )
  )
    return toast("게시 전 검사에서 코드·위키 블록을 먼저 닫아 주세요.");
  let body = initial;
  const d = modal("블록 이동", "side"),
    list = document.createElement("div");
  list.className = "sheetList";
  const history: { at: number; delta: number }[] = [];
  const undo = btn("이동 취소", () => {
    const last = history.pop();
    if (last) {
      body = moveBlock(body, last.at, -last.delta);
      paint(last.at - last.delta);
    }
  });
  const save = btn("이동 적용", () => {
    if (area.value !== original)
      return toast("원문이 바뀌었습니다. 다시 열어 주세요.");
    apply(header + body, header.length);
    d.close();
  });
  d.append(
    note(
      "빈 줄로 나뉜 블록을 옮깁니다. 코드 블록 안의 빈 줄과 문서 정보는 유지됩니다.",
    ),
    undo,
    save,
    list,
  );
  function paint(focus?: number) {
    const spans = blocks(body);
    undo.disabled = !history.length;
    save.disabled = body === initial;
    list.replaceChildren();
    spans.forEach(({ start, end }, i) => {
      const row = document.createElement("div"),
        name = document.createElement("span");
      name.textContent = body.slice(start, Math.min(start + 60, end));
      row.className = "writerBlockRow";
      row.append(name);
      for (const delta of [-1, 1]) {
        const action = btn(delta < 0 ? "↑" : "↓", () => {
          const at = i + delta;
          const next = moveBlock(body, i, delta, spans);
          if (body === next) return;
          body = next;
          history.push({ at, delta });
          paint(at);
        });
        action.setAttribute(
          "aria-label",
          i + 1 + "번 블록 " + (delta < 0 ? "위로" : "아래로"),
        );
        action.disabled = !spans[i + delta];
        row.append(action);
      }
      list.append(row);
      if (i === focus)
        row.querySelector<HTMLButtonElement>("button:enabled")?.focus();
    });
  }
  paint();
}

export function complete(area: HTMLTextAreaElement, apply: Apply) {
  const text = area.value,
    end = area.selectionEnd;
  const prefix = text
    .slice(0, area.selectionStart)
    .match(/(?:^|\s)\/([^\s/]*)$/);
  const start = area.selectionStart - (prefix ? prefix[1].length + 1 : 0);
  const d = modal("문법 자동완성", "side"),
    search = document.createElement("input"),
    list = document.createElement("div");
  search.type = "search";
  search.placeholder = "접기, 표, 수식, Mermaid…";
  search.setAttribute("aria-label", "문법 검색");
  search.value = prefix?.[1] || "";
  list.className = "sheetList";
  d.append(search, list);
  function show() {
    list.replaceChildren();
    for (const [name, syntax] of snippets) {
      if (!name.toLowerCase().includes(search.value.toLowerCase())) continue;
      list.append(
        btn(name, () => {
          if (area.value !== text)
            return toast("원문이 바뀌었습니다. 다시 열어 주세요.");
          d.close();
          apply(
            text.slice(0, start) + syntax + text.slice(end),
            start + syntax.length,
          );
          area.focus();
        }),
      );
    }
    if (!list.childElementCount) list.append(note("일치하는 문법이 없습니다."));
  }
  search.oninput = show;
  search.onkeydown = (e) => {
    if (e.key === "Enter" && !e.isComposing) {
      e.preventDefault();
      list.querySelector("button")?.click();
    }
  };
  show();
  search.focus();
}
