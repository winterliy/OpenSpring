export type Question = {
  raw: string;
  title: string;
  options: string[];
  multiple: boolean;
  when?: { index: number; value: string };
  also?: { index: number; value: string }[];
};

export function parseForm(body: string) {
  const rows = body
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (!rows.length || rows.length > 20)
    throw Error("문항은 1~20개로 작성하세요.");
  const questions: Question[] = [];
  for (const raw of rows) {
    const n = questions.length + 1;
    const conditions: { index: number; value: string }[] = [];
    let line = raw;
    while (/^\?\d/.test(line)) {
      const branch = line.match(/^\?(\d+)\s*=([^|]+)\|/);
      if (!branch)
        throw Error(n + "번 조건은 ?1=보기|질문 형식으로 작성하세요.");
      const index = Number(branch[1]) - 1,
        value = branch[2].trim();
      const parent = questions[index];
      if (!parent?.options.includes(value))
        throw Error(n + "번 분기는 앞 문항의 보기만 지정하세요.");
      if (
        conditions.some(
          (x) => x.index === index && (!parent.multiple || x.value === value),
        )
      )
        throw Error(n + "번 문항의 조건이 중복되거나 충돌합니다.");
      conditions.push({ index, value });
      line = line.slice(branch[0].length).trim();
    }
    const [when, ...also] = conditions;
    const [kind, title, ...options] = line.split("|").map((s) => s.trim());
    const choice = kind === "단일" || kind === "복수";
    const q = {
      raw,
      title: choice ? title : line,
      options: choice ? options : [],
      multiple: kind === "복수",
      when,
      ...(also.length ? { also } : {}),
    };
    if (!q.title || raw.includes(" → ") || questions.some((x) => x.raw === raw))
      throw Error(n + "번 질문의 제목, 중복 또는 화살표를 확인하세요.");
    if (
      choice &&
      (options.length < 2 ||
        options.length > 30 ||
        options.some((x) => !x || x.includes(", ")) ||
        new Set(options).size !== options.length)
    )
      throw Error(
        n +
          "번 보기는 중복 없이 2~30개로 작성하세요. 보기 안에는 쉼표와 공백을 함께 쓰지 마세요.",
      );
    questions.push(q);
  }
  return questions;
}

export function visible(q: Question, values: string[][]) {
  const matches = (condition: NonNullable<Question["when"]>) =>
    !!values[condition.index]?.includes(condition.value);
  return (!q.when || matches(q.when)) && (!q.also || q.also.every(matches));
}
export function fields(form: HTMLFormElement, qs: Question[]) {
  const values: string[][] = [];
  const rows = qs.map((q, i) => {
    const row = document.createElement("fieldset");
    const legend = document.createElement("legend");
    legend.textContent = i + 1 + ". " + q.title;
    row.append(legend);
    if (q.options.length) {
      for (const option of q.options) {
        const label = document.createElement("label"),
          input = document.createElement("input");
        input.type = q.multiple ? "checkbox" : "radio";
        input.name = "item" + i;
        input.value = option;
        label.append(input, option);
        row.append(label);
      }
    } else {
      const area = document.createElement("textarea");
      area.required = true;
      area.maxLength = 1500;
      area.setAttribute("aria-label", q.title);
      row.append(area);
    }
    form.append(row);
    return row;
  });
  function update() {
    rows.forEach((row, i) => {
      const active = visible(qs[i], values);
      row.hidden = !active;
      row.disabled = !active;
      const area = row.querySelector("textarea");
      if (!active) {
        if (area) area.value = "";
        row.querySelectorAll("input").forEach((x) => (x.checked = false));
      }
      values[i] = area
        ? area.value.trim()
          ? [area.value.trim()]
          : []
        : Array.from(
            row.querySelectorAll<HTMLInputElement>("input:checked"),
            (x) => x.value,
          );
    });
  }
  // Only choice inputs can change the visibility of other questions.
  form.addEventListener("input", (event) => {
    if (event.target instanceof HTMLInputElement) update();
  });
  form.addEventListener("reset", () => queueMicrotask(update));
  update();
  return () => {
    update();
    return encodeAnswers(qs, values);
  };
}

export function encodeAnswers(qs: Question[], values: string[][]) {
  const lines: string[] = [];
  const active: string[][] = [];
  for (const [i, q] of qs.entries()) {
    if (!visible(q, active)) continue;
    const answers = [...new Set(values[i] || [])];
    if (
      !answers.length ||
      (!q.multiple && answers.length !== 1) ||
      answers.some(
        (v) => !v.trim() || (q.options.length && !q.options.includes(v)),
      )
    )
      throw Error(i + 1 + "번 문항에 응답하세요.");
    active[i] = answers;
    // Indent continuation lines so an answer cannot introduce a new question.
    lines.push(q.raw + " → " + answers.join(", ").replace(/\r\n?|\n/g, "\n\t"));
  }
  const body = lines.join("\n");
  if (body.length > 32000)
    throw Error("응답은 질문을 포함해 32,000자 이내여야 합니다.");
  return body;
}

export function summarize(qs: Question[], rows: { body: string }[]) {
  const groups = qs.map(() => new Map<string, number>());
  const known = new Set(qs.map((q) => q.raw));
  for (const row of rows) {
    const entries = new Map<string, string>();
    let current = "";
    const parts: string[] = [];
    function flush() {
      if (current && !entries.has(current))
        entries.set(current, parts.join("\n").trim());
      parts.length = 0;
    }
    for (const line of row.body.split(/\r?\n/)) {
      const pos = line.indexOf(" → ");
      const key = pos > 0 ? line.slice(0, pos).trim() : "";
      if (!line.startsWith("\t") && known.has(key)) {
        flush();
        current = key;
        parts.push(line.slice(pos + 3));
      } else if (current) parts.push(line.replace(/^\t/, ""));
    }
    flush();
    const values: string[][] = [];
    qs.forEach((q, i) => {
      const text = entries.get(q.raw);
      if (!text || !visible(q, values)) return;
      const answers = [...new Set(q.multiple ? text.split(", ") : [text])];
      if (q.options.length && answers.some((a) => !q.options.includes(a)))
        return;
      values[i] = answers;
      for (const a of answers) groups[i].set(a, (groups[i].get(a) || 0) + 1);
    });
  }
  return groups;
}

// Keep the presentation boundary narrow even when a mock or cache over-returns.
export function visibleResponses<T extends { sender: string }>(
  rows: T[],
  viewer: string,
  author: string,
): T[] {
  if (!viewer) return [];
  if (viewer === author) return rows.slice(0, 300).reverse();
  const own = rows.find((row) => row.sender === viewer);
  return own ? [own] : [];
}
