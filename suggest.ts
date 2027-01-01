import { ArrowUpLeft, Clock, createElement, Search, X } from "lucide";
import { esc } from "./wiki";

export type Suggestion = { text: string; past: boolean };

const icons = new Map<typeof X, string>();
function icon(i: typeof X) {
  let html = icons.get(i);
  if (!html) {
    html = createElement(i).outerHTML;
    icons.set(i, html);
  }
  return html;
}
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
const mounted = new WeakMap<HTMLInputElement, () => void>();

export function suggestBox(
  input: HTMLInputElement,
  find: (q: string) => Suggestion[],
  forget: (text?: string) => void,
) {
  mounted.get(input)?.();
  const controller = new AbortController();
  const { signal } = controller;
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
  let composing = false;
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
    if (composing) return;
    typed = input.value;
    active = -1;
    input.removeAttribute("aria-activedescendant");
    const q = typed.trim();
    const on = enabled();
    items = on ? find(q) : [];
    if (on && !items.length) return close();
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
      (on ? "끄기" : "켜기") +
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
    justCommitted = undefined;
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
  // 조합 완료 직후 동일 값의 input이 한 번 더 오는 브라우저가 있다.
  let justCommitted: string | undefined;
  input.addEventListener(
    "compositionstart",
    () => {
      composing = true;
      justCommitted = undefined;
      close();
    },
    { signal },
  );
  input.addEventListener(
    "compositionend",
    () => {
      composing = false;
      justCommitted = input.value;
      if (document.activeElement === input) open();
    },
    { signal },
  );
  input.addEventListener(
    "input",
    (e) => {
      if (composing || (e as InputEvent).isComposing) return;
      const duplicate = justCommitted === input.value;
      justCommitted = undefined;
      if (!duplicate && (box.hidden || active >= 0 || typed !== input.value))
        open();
    },
    { signal },
  );
  input.addEventListener("focus", open, { signal });
  input.addEventListener("click", () => box.hidden && open(), { signal });
  input.addEventListener(
    "keydown",
    (e) => {
      if (
        composing ||
        e.isComposing ||
        e.keyCode === 229 ||
        e.defaultPrevented ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey
      )
        return;
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        if (e.shiftKey || !enabled()) return;
        if (box.hidden) open();
        if (!items.length) return;
        e.preventDefault();
        move(e.key === "ArrowDown" ? 1 : -1);
      } else if (e.key === "Delete" && e.shiftKey && items[active]?.past) {
        e.preventDefault();
        forget(items[active].text);
        input.value = typed;
        open();
      } else if (e.key === "Escape" && !box.hidden) {
        e.preventDefault();
        input.value = typed;
        close();
      }
    },
    { signal },
  );
  // 목록을 눌러도 입력창 포커스를 유지
  box.addEventListener("mousedown", (e) => e.preventDefault());
  box.addEventListener("click", (e) => {
    const target = e.target as Element;
    const action = target.closest<HTMLElement>("[data-do]")?.dataset.do;
    const li = target.closest("li");
    if (action === "close" || target.closest("a")) close();
    else if (action === "clear") {
      forget();
      input.value = typed;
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
        input.value = typed;
        open();
      } else {
        input.value = text;
        open();
      }
    }
  });
  form.addEventListener("submit", close, { signal });
  form.addEventListener(
    "focusout",
    (e) => {
      if (!form.contains(e.relatedTarget as Node | null)) close();
    },
    { signal },
  );
  window.addEventListener("hashchange", close, { signal });
  mounted.set(input, () => {
    controller.abort();
    close();
    box.remove();
  });
}
