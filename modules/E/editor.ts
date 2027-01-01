import { templates, visuals, draw } from "./visual";
export function edit(
  host: HTMLElement,
  area: HTMLTextAreaElement,
  update: () => void,
) {
  const original = area.value,
    pos = area.selectionStart,
    stop = area.selectionEnd;
  const blocks = visuals(original);
  const select = document.createElement("select");
  select.setAttribute("aria-label", "편집할 시각 블록");
  blocks.forEach((b, i) =>
    select.add(
      new Option(
        i + 1 + " · " + b.kind + " · " + b.body.slice(0, 30),
        String(i),
      ),
    ),
  );
  for (const k of Object.keys(templates)) select.add(new Option("새 " + k, k));
  const text = document.createElement("textarea"),
    msg = document.createElement("output"),
    save = document.createElement("button"),
    preview = document.createElement("div");
  text.setAttribute("aria-label", "블록 원문");
  text.rows = 10;
  text.style.cssText = "display:block;width:min(74vw,640px);margin:12px 0";
  save.textContent = "문서에 적용";
  save.type = "button";
  msg.setAttribute("role", "status");
  const drafts = new Map<string, string>();
  function validate() {
    const block = blocks[Number(select.value)],
      kind = block?.kind || select.value;
    drafts.set(select.value, text.value);
    preview.replaceChildren();
    try {
      if (
        !text.value.trim() ||
        text.value.length > 50000 ||
        /^[ \t]*`{3,}/m.test(text.value)
      )
        throw Error(
          "빈 내용, 코드 울타리 또는 5만 자 초과 입력은 사용할 수 없습니다.",
        );
      if (kind === "shape") draw(preview, text.value);
      if (kind === "chart" || kind === "graph") {
        const { labels, values, type } = JSON.parse(text.value);
        if (
          !Array.isArray(labels) ||
          !Array.isArray(values) ||
          labels.length !== values.length ||
          values.length > 500 ||
          !values.every(Number.isFinite) ||
          !["line", "bar", "pie", "radar", "doughnut"].includes(type)
        )
          throw Error("차트 종류와 항목별 숫자 개수를 확인하세요.");
      }
      save.disabled = false;
      msg.textContent = "적용 후 Writer 미리보기에서 확인하세요.";
    } catch (e) {
      save.disabled = true;
      msg.textContent = String(e);
    }
  }
  function load() {
    text.value =
      drafts.get(select.value) ??
      blocks[Number(select.value)]?.body ??
      templates[select.value as keyof typeof templates];
    validate();
  }
  select.onchange = load;
  text.oninput = validate;
  const current = blocks.findIndex((b) => b.start <= pos && pos <= b.end);
  if (current >= 0) select.selectedIndex = current;
  load();
  save.onclick = () => {
    if (area.value !== original) {
      msg.textContent = "본문이 변경됐습니다. 다시 열어 주세요.";
      return;
    }
    const b = blocks[Number(select.value)];
    const nl = original.includes("\r\n") ? "\r\n" : "\n";
    const value = text.value.replace(/\r?\n/g, nl);
    area.setRangeText(
      b
        ? value + (b.needsNewline ? nl : "")
        : ["", "```" + select.value, value, "```", ""].join(nl),
      b?.start ?? pos,
      b?.end ?? stop,
      "end",
    );
    host.closest("dialog")?.close();
    area.focus();
    update();
  };
  host.append(select, text, preview, msg, save);
}
