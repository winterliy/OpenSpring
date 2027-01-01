import { ArrowUpLeft, Clock, createElement, Search, X } from "lucide";
import { esc } from "./wiki";

export type Suggestion = { text: string; past: boolean };

const icon = (i: typeof X) => createElement(i).outerHTML;
// 네이버처럼 입력과 일치하는 부분은 보통, 나머지는 굵게 표시
function label(text: string, q: string) {
  const i = q ? text.toLowerCase().indexOf(q.toLowerCase()) : -1;
  if (i < 0) return esc(text);
  const bold = (s: string) => (s ? "<b>" + esc(s) + "</b>" : "");
  return (
    bold(text.slice(0, i)) +
    esc(text.slice(i, i + q.length)) +
    bold(text.slice(i + q.length))
  );
}
export function suggestBox(
  input: HTMLInputElement,
  find: (q: string) => Suggestion[],
  forget: (text?: string) => void,
) {
  const form = input.form!;
  const box = document.createElement("div");
  box.className = "suggest";
  box.hidden = true;
  form.append(box);
  input.autocomplete = "off";
  input.setAttribute("role", "combobox");
  input.setAttribute("aria-autocomplete", "list");
  input.setAttribute("aria-controls", "suggestList");
  input.setAttribute("aria-expanded", "false");
  let items: Suggestion[] = [],
    active = -1,
    typed = "";
  const enabled = () => localStorage.osSuggest !== "off";
  function close() {
    box.hidden = true;
    box.replaceChildren();
    items = [];
    active = -1;
    form.classList.remove("open");
    input.setAttribute("aria-expanded", "false");
    input.removeAttribute("aria-activedescendant");
  }
  function open() {
    typed = input.value;
    active = -1;
    input.removeAttribute("aria-activedescendant");
    const q = typed.trim();
    items = enabled() ? find(q) : [];
    if (enabled() && !items.length) return close();
    const past = !q && items.some((s) => s.past);
    box.innerHTML =
      (items.length
        ? (past ? "<strong>최근 검색어</strong>" : "") +
          '<ul id="suggestList" role="listbox" aria-label="검색어 제안">' +
          items
            .map(
              (s, i) =>
                '<li role="option" aria-selected="false" id="suggest' +
                i +
                '"><i>' +
                icon(s.past ? Clock : Search) +
                "</i><span>" +
                label(s.text, q) +
                '</span><em aria-hidden="true" title="' +
                (past ? "기록 삭제" : "검색창에 넣기") +
                '">' +
                icon(past ? X : ArrowUpLeft) +
                "</em></li>",
            )
            .join("") +
          "</ul>"
        : "") +
      '<div class="suggestFoot"><button type="button" data-do="toggle">자동완성 ' +
      (enabled() ? "끄기" : "켜기") +
      "</button>" +
      (past
        ? '<button type="button" data-do="clear">기록 전체 삭제</button>'
        : "") +
      '<a href="#w/검색 가이드">도움말</a><a href="#help">신고</a><button type="button" data-do="close">닫기</button></div>';
    box.hidden = false;
    form.classList.add("open");
    input.setAttribute("aria-expanded", String(!!items.length));
  }
  function move(step: number) {
    const n = items.length + 1;
    active = ((active + 1 + step + n) % n) - 1;
    box.querySelectorAll("li").forEach((li, i) => {
      li.setAttribute("aria-selected", String(i === active));
      if (i === active) li.scrollIntoView({ block: "nearest" });
    });
    input.value = active < 0 ? typed : items[active].text;
    if (active < 0) input.removeAttribute("aria-activedescendant");
    else input.setAttribute("aria-activedescendant", "suggest" + active);
  }
  input.addEventListener("input", open);
  input.addEventListener("focus", open);
  input.addEventListener("click", () => box.hidden && open());
  input.addEventListener("keydown", (e) => {
    if (e.isComposing) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (box.hidden) open();
      if (items.length) move(e.key === "ArrowDown" ? 1 : -1);
    } else if (e.key === "Escape" && !box.hidden) {
      e.preventDefault();
      input.value = typed;
      close();
    }
  });
  // 목록을 눌러도 입력창 포커스를 유지
  box.addEventListener("mousedown", (e) => e.preventDefault());
  box.addEventListener("click", (e) => {
    const target = e.target as Element;
    const action = target.closest<HTMLElement>("[data-do]")?.dataset.do;
    const li = target.closest("li");
    if (action === "close" || target.closest("a")) close();
    else if (action === "clear") {
      forget();
      open();
    } else if (action === "toggle") {
      localStorage.osSuggest = enabled() ? "off" : "on";
      open();
    } else if (li) {
      const { text } = items[Number(li.id.slice(7))];
      if (!target.closest("em")) {
        input.value = text;
        form.requestSubmit();
      } else if (li.querySelector("em")!.title === "기록 삭제") {
        forget(text);
        open();
      } else {
        input.value = text;
        open();
      }
    }
  });
  form.addEventListener("submit", close);
  form.addEventListener("focusout", (e) => {
    if (!form.contains(e.relatedTarget as Node | null)) close();
  });
  window.addEventListener("hashchange", close);
}
