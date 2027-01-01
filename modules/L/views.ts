export const modes = ["표", "칸반", "갤러리", "타임라인"] as const;
export type Mode = (typeof modes)[number];

export function groupsOf(ids: number[], data: string[][], column: number) {
  const groups = new Map<string, number[]>();
  for (const i of ids) {
    const key = column < 0 ? "" : data[i][column];
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(i);
  }
  return groups;
}

export function timelineOrder(value: string): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith("0000"))
    return Infinity;
  const time = Date.parse(value + "T00:00:00Z");
  return Number.isFinite(time) &&
    new Date(time).toISOString().slice(0, 10) === value
    ? time
    : Infinity;
}

export function cards(
  container: HTMLElement,
  mode: Mode,
  head: string[],
  data: string[][],
  groups: Map<string, number[]>,
  editButton: (i: number) => HTMLButtonElement,
) {
  const fragment = document.createDocumentFragment();
  container.className = "datasetCards";
  container.dataset.mode = mode;
  const entries = [...groups];
  if (mode === "타임라인") {
    const times = new Map(entries.map(([s]) => [s, timelineOrder(s)]));
    entries.sort(([a], [b]) => times.get(a)! - times.get(b)!);
  }
  for (const [title, indices] of entries) {
    const section = document.createElement("section");
    if (title || mode !== "갤러리" || groups.size > 1) {
      const label = document.createElement("strong");
      label.textContent = (title || "미지정") + " · " + indices.length + "건";
      section.append(label);
    }
    const grid = document.createElement("div");
    for (const i of indices) {
      const card = document.createElement("div");
      card.className = "datasetCard";
      const name = document.createElement("b");
      name.textContent = data[i][0] || "행 " + (i + 1);
      card.append(name);
      for (let c = 1; c < head.length; c++) {
        const item = document.createElement("div");
        const caption = document.createElement("span");
        caption.textContent = head[c];
        item.append(caption, data[i][c] || "—");
        card.append(item);
      }
      card.append(editButton(i));
      grid.append(card);
    }
    section.append(grid);
    fragment.append(section);
  }
  container.replaceChildren(fragment);
}

export function editRow(
  host: HTMLElement,
  head: string[],
  row: string[],
  apply: (values: string[]) => string,
) {
  const opener = document.activeElement;
  const source =
    opener instanceof HTMLElement ? opener.dataset.sourceIndex : undefined;
  const dialog = document.createElement("dialog");
  dialog.className = "datasetEditor";
  dialog.setAttribute("aria-label", "행 편집");
  const form = document.createElement("form");
  const title = document.createElement("strong");
  title.textContent = "행 편집";
  const note = document.createElement("p");
  note.textContent =
    "이 화면에서만 변경됩니다. 수정한 표를 보관하려면 블록 복사를 이용하세요.";
  form.append(title, note);
  const fields = head.map((label, i) => {
    const wrap = document.createElement("label");
    const input = document.createElement("input");
    input.value = row[i] || "";
    wrap.append(label || "열 " + (i + 1), input);
    form.append(wrap);
    return input;
  });
  const message = document.createElement("output");
  message.setAttribute("role", "alert");
  const cancel = document.createElement("button");
  cancel.type = "button";
  cancel.textContent = "취소";
  cancel.onclick = () => dialog.close();
  const submit = document.createElement("button");
  submit.type = "submit";
  submit.textContent = "변경 적용";
  form.onsubmit = (event) => {
    event.preventDefault();
    const values = fields.map((input) => input.value.trim());
    const invalid = values.findIndex((s) => /[|\x60]/.test(s));
    if (invalid >= 0) {
      fields[invalid].setAttribute("aria-invalid", "true");
      fields[invalid].oninput = () =>
        fields[invalid].removeAttribute("aria-invalid");
      fields[invalid].focus();
      message.value = "셀에 세로줄이나 백틱은 사용할 수 없습니다.";
      return;
    }
    message.value = apply(values);
    if (!message.value) dialog.close();
  };
  form.append(message, cancel, submit);
  dialog.append(form);
  host.append(dialog);
  form.onkeydown = (event) => {
    if (
      !event.isComposing &&
      event.key === "Enter" &&
      (event.ctrlKey || event.metaKey)
    ) {
      event.preventDefault();
      form.requestSubmit();
    }
  };
  dialog.onclose = () => {
    dialog.remove();
    // A redraw can replace the opener or filter the edited row out entirely.
    if (
      !host.isConnected ||
      (opener instanceof HTMLElement && opener.isConnected)
    )
      return;
    const target =
      source === undefined
        ? undefined
        : Array.from(
            host.querySelectorAll<HTMLButtonElement>(".datasetEdit"),
          ).find(
            (button) =>
              button.dataset.sourceIndex === source &&
              !button.closest("[hidden]"),
          );
    (
      target ??
      host.querySelector<HTMLButtonElement>(
        '.datasetViews [aria-pressed="true"]',
      )
    )?.focus();
  };
  dialog.showModal();
  fields[0].focus();
}
