import { renderEmptyCell } from "./modules/D/cells";
import { renameRow } from "./modules/L/links";
import { serializeDataset } from "./modules/L/source";
import { datasetRange } from "./modules/L/writer";
import { computeTable, number, projection } from "./modules/L/model";
import { cards, editRow, groupsOf, modes, type Mode } from "./modules/L/views";
import { url } from "./wiki";
import type { Doc } from "./portal";
import "./rich.css";

export const richExamples: Record<string, [string, string]> = {
  관계표: [
    "dataset",
    "작업 | 연결 | 시간 | 합계 | 상태 | 날짜\n출시 | 설계,구현 | | =ROLLUP(B,C,SUM) | 준비 | 2027-01-20\n설계 | | 4 | | 완료 | 2027-01-12\n구현 | | 8 | | 진행 중 | 2027-01-18",
  ],
  분석표: [
    "dataset",
    "팀 | 완료 | 전체 | 진행률:score(50,80) | 추이\n기획 | 9 | 10 | =RATIO(B,C) | spark(1,3,6,9)\n개발 | 4 | 10 | =RATIO(B,C) | spark(2,1,3,4)\n디자인 | 6 | 10 | =RATIO(B,C) | spark(3,6,5,6)",
  ],
  배지: ["badges", "완료 | 진행 중 | 중요 | 검토 필요"],
  비교단: [
    "columns",
    "장점 | 핵심 이점을 적어 보세요.\n유의점 | 제한 사항을 기록하세요.",
  ],
  자주묻는질문: [
    "faq",
    "어디서 편집하나요? | 상단의 Writer를 여세요.\n어떻게 저장하나요? | .ispr 다운로드를 선택하세요.",
  ],
  페이지: [
    "pages",
    "개요 | 요약을 작성하세요.\n자료 | 확인한 내용을 입력하세요.\n결론 | 핵심 내용을 정리하세요.",
  ],
  외부자료: [
    "embed",
    "https://www.google.com/maps?q=Seoul&output=embed | 서울 지도",
  ],
};
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, text = "") => {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
};
function btn(name: string, fn: () => void) {
  const b = el("button", name);
  b.type = "button";
  b.onclick = fn;
  return b;
}
function select(name: string, items: string[]) {
  const s = el("select");
  s.ariaLabel = name;
  for (const item of items) s.append(el("option", item));
  return s;
}
const fmt = (n: number) => (Number.isFinite(n) ? String(+n.toFixed(2)) : "—");
const palette = (t: string) =>
  /완료|승인|팁|성공/.test(t)
    ? "ok"
    : /중요|위험|실패|주의/.test(t)
      ? "bad"
      : /검토|대기|보류/.test(t)
        ? "pending"
        : "info";
function badge(t: string) {
  const b = el("span", t);
  b.className = "badge " + palette(t);
  return b;
}
function spark(value: string) {
  const ns = "http://www.w3.org/2000/svg",
    svg = document.createElementNS(ns, "svg");
  const data = value.slice(6, -1).split(",").map(number);
  if (data.length < 2 || data.length > 200 || !data.every(Number.isFinite))
    return el("span", "잘못된 추이 값");
  const min = Math.min(...data),
    range = Math.max(...data) - min;
  svg.setAttribute("viewBox", "0 0 106 32");
  svg.setAttribute("width", "106");
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", data.join(" → "));
  const line = document.createElementNS(ns, "polyline");
  line.setAttribute(
    "points",
    data
      .map(
        (n, i) =>
          3 +
          (100 * i) / (data.length - 1) +
          "," +
          (range ? 29 - (26 * (n - min)) / range : 16),
      )
      .join(" "),
  );
  line.setAttribute("stroke", "currentColor");
  line.setAttribute("stroke-width", "2.5");
  line.setAttribute("fill", "none");
  svg.append(line);
  return svg;
}
export function dataset(box: HTMLElement, rows: string[][]) {
  const [labels, ...original] = rows;
  let raw = original;
  if (!labels || labels.length > 50 || raw.length > 1000)
    throw Error("표는 최대 50열, 1,000행입니다.");
  const rule = /:score\((-?[\d.]+),(-?[\d.]+)\)$/i;
  const head = labels.map((c) => c.replace(rule, ""));
  const rules = labels.map((c) => c.match(rule));
  let data = computeTable(raw, head.length);
  let project = projection(data);
  const ratio = new Set<number>();
  function indexRatios() {
    ratio.clear();
    for (const row of raw)
      row.forEach((v, i) => {
        if (/^=RATIO\(/i.test(v)) ratio.add(i);
      });
  }
  indexRatios();
  const board = el("div");
  const hint = el("div");
  hint.className = "datasetHint";
  hint.setAttribute("role", "status");
  const findWriter = () =>
    box
      .closest(".editor")
      ?.querySelector<HTMLTextAreaElement>(":scope > textarea");
  const source = () => serializeDataset([labels, ...raw]);
  const warning = (err: unknown) =>
    err instanceof Error ? err.message : "표를 확인하세요.";
  const views = el("div");
  views.className = "datasetViews";
  let mode: Mode = "표";
  const dateColumn = head.findIndex(
    (h, i) =>
      /날짜|일자|기한|마감|date/i.test(h) ||
      data.some((r) => /^\d{4}-\d{2}-\d{2}$/.test(r[i])),
  );
  const statusColumn = head.findIndex((h) => /상태|분류|단계|status/i.test(h));
  const date = select("시간 열", head);
  date.selectedIndex = Math.max(0, dateColumn);
  date.onchange = () => draw();
  date.hidden = true;
  const tabs = modes.map((name) =>
    btn(name, () => {
      mode = name;
      draw();
    }),
  );
  const copy = btn("블록 복사", async () => {
    let block: string;
    try {
      block = source();
    } catch (err) {
      hint.textContent = warning(err);
      return;
    }
    try {
      await navigator.clipboard.writeText(block);
      hint.textContent = "수식이 포함된 표를 복사했습니다.";
    } catch {
      const text = el("textarea");
      text.readOnly = true;
      text.value = block;
      text.ariaLabel = "복사할 데이터 표";
      hint.replaceChildren(text);
      text.select();
    }
  });
  views.append(...tabs, copy);
  const apply = btn("Writer 원문에 반영", () => {
    const writer = findWriter();
    if (!writer || writer.disabled || writer.readOnly) return;
    const range = datasetRange(writer.value, rows);
    if (!range) {
      hint.textContent =
        "원본이 달라졌거나 동일한 표가 여러 개 있습니다. 블록을 복사해 직접 붙여 넣으세요.";
      return;
    }
    writer.setRangeText(source(), range.start, range.end, "select");
    writer.dispatchEvent(new Event("input", { bubbles: true }));
    writer.focus();
    apply.disabled = true;
  });
  apply.disabled = true;
  const undo = btn("변경 취소", () => {
    if (history.length) refresh(history.pop()!);
  });
  undo.disabled = true;
  const history: string[][][] = [];
  views.append(undo);
  apply.hidden = true;
  views.append(apply);
  function refresh(next: string[][]) {
    raw = next;
    undo.disabled = !history.length;
    const writer = findWriter();
    apply.hidden = !writer;
    apply.disabled = raw === original;
    data = computeTable(raw, head.length);
    project = projection(data);
    indexRatios();
    options(true);
    draw();
    hint.textContent =
      raw === original
        ? "원본 표로 돌아왔습니다."
        : writer
          ? "임시 변경을 Writer 원문에 반영하거나 블록을 복사하세요."
          : "현재 화면에서만 변경됩니다. 이동 전 블록을 복사하세요.";
  }
  function editButton(index: number) {
    const button = btn("행 편집", () =>
      editRow(box, head, raw[index], (values) => {
        try {
          const next = renameRow(raw, index, values);
          serializeDataset([labels, ...next]);
          history.push(raw);
          if (history.length > 20) history.shift();
          refresh(next);
          return "";
        } catch (err) {
          return warning(err);
        }
      }),
    );
    button.className = "datasetEdit";
    button.setAttribute(
      "aria-label",
      (data[index][0] || index + 1) + " 행 편집",
    );
    button.dataset.sourceIndex = String(index);
    return button;
  }
  const input = el("input");
  input.type = "search";
  input.placeholder = "표에서 검색";
  input.ariaLabel = input.placeholder;
  const field = select("필터 열", ["모든 열", ...head]),
    value = select("필터 값", ["모든 값"]),
    group = select("그룹 열", ["그룹 없음", ...head]);
  const summary = el("output"),
    table = el("table"),
    thead = table.createTHead().insertRow(),
    foot = table.createTFoot();
  table.createTBody();
  let sort = -1,
    dir = 1;
  function draw() {
    const f = field.selectedIndex - 1;
    const g =
      mode === "타임라인"
        ? date.selectedIndex
        : mode === "칸반" && !group.selectedIndex
          ? statusColumn >= 0
            ? statusColumn
            : Math.min(1, head.length - 1)
          : group.selectedIndex - 1;
    const visible = project({
      field: f,
      value: value.selectedIndex ? value.value : null,
      query: input.value,
      sort,
      dir,
    });
    const groups = groupsOf(visible, data, g);
    summary.textContent = visible.length + " / " + data.length + "행";
    tabs.forEach((t, i) =>
      t.setAttribute("aria-pressed", String(mode === modes[i])),
    );
    scroller.hidden = mode !== "표";
    board.hidden = mode === "표";
    group.hidden = mode === "타임라인";
    date.hidden = mode !== "타임라인";
    if (mode !== "표") {
      cards(board, mode, head, data, groups, editButton);
      return;
    }
    board.replaceChildren();
    const tbody = el("tbody");
    const stats = head.map(() => ({ total: 0, count: 0 }));
    foot.replaceChildren();
    for (const [key, items] of groups) {
      if (g >= 0) {
        const cell = tbody.insertRow().insertCell();
        cell.colSpan = head.length + 1;
        cell.className = "groupRow";
        cell.textContent = key + " · " + items.length + "건";
      }
      for (const index of items) {
        const r = data[index];
        const tr = tbody.insertRow();
        r.forEach((text, i) => {
          const cell = tr.insertCell(),
            threshold = rules[i],
            n = number(text);
          if (renderEmptyCell(cell, text)) return;
          if (Number.isFinite(n)) {
            stats[i].total += n;
            stats[i].count++;
          }
          if (/^spark\(.+\)$/.test(text)) cell.append(spark(text));
          else if (
            /^(완료|진행 중|중요|검토 필요|보류|승인|대기|실패)$/.test(text)
          )
            cell.append(badge(text));
          else {
            cell.textContent = text;
            if (threshold && Number.isFinite(n))
              cell.className =
                n < +threshold[1]
                  ? "bad"
                  : n < +threshold[2]
                    ? "pending"
                    : "ok";
          }
        });
        tr.insertCell().append(editButton(index));
      }
    }
    table.tBodies[0].replaceWith(tbody);
    if (stats.some((s) => s.count)) {
      const tr = foot.insertRow();
      for (const [i, { total, count }] of stats.entries()) {
        const cell = tr.insertCell();
        if (count)
          cell.textContent =
            (ratio.has(i) ? "" : "합계 " + fmt(total) + " · ") +
            "평균 " +
            fmt(total / count);
      }
      tr.insertCell();
    }
  }
  head.forEach((label, i) => {
    const th = el("th");
    th.scope = "col";
    th.append(
      btn(label + " ↕", () => {
        dir = sort === i ? -dir : 1;
        sort = i;
        for (const h of Array.from(thead.cells)) h.removeAttribute("aria-sort");
        th.setAttribute("aria-sort", dir === 1 ? "ascending" : "descending");
        draw();
      }),
    );
    thead.append(th);
  });
  thead.append(el("th", "편집"));
  input.oninput = draw;
  value.onchange = group.onchange = draw;
  function options(preserve: boolean) {
    const keep = preserve && value.selectedIndex > 0 ? value.value : null;
    value.replaceChildren(el("option", "모든 값"));
    const i = field.selectedIndex - 1;
    if (i >= 0) {
      for (const v of new Set(data.map((r) => r[i]))) {
        const option = el("option", v || "(빈 값)");
        option.value = v;
        value.append(option);
        if (v === keep) option.selected = true;
      }
    }
    value.disabled = i < 0;
  }
  field.onchange = () => {
    options(false);
    draw();
  };
  value.disabled = true;
  const controls = el("div");
  controls.className = "datasetTools";
  controls.append(
    input,
    field,
    value,
    group,
    date,
    btn("초기화", () => {
      field.selectedIndex = group.selectedIndex = 0;
      input.value = "";
      sort = -1;
      for (const h of Array.from(thead.cells)) h.removeAttribute("aria-sort");
      field.dispatchEvent(new Event("change"));
    }),
    summary,
  );
  const scroller = el("div");
  scroller.className = "tableScroll";
  scroller.tabIndex = 0;
  scroller.append(table);
  const help = el("details");
  help.className = "datasetHint";
  help.append(
    el("summary", "관계·수식 및 편집 안내"),
    el(
      "p",
      "첫 열은 고유한 이름입니다. B열에 연결할 이름을 쉼표로 구분하고 =ROLLUP(B,C,SUM)으로 연결된 행의 C열을 더하세요. AVG, COUNT, MIN, MAX도 지원합니다. 누락·중복된 이름이나 순환 참조는 —로 표시합니다. 변경한 표는 블록 복사로 Writer에 붙여 넣으세요.",
    ),
  );
  box.append(views, controls, scroller, board, hint, help);
  draw();
}
export function richBlock(
  box: HTMLElement,
  kind: string,
  rows: string[][],
  key: string,
) {
  if (kind === "dataset") {
    dataset(box, rows);
    return true;
  }
  if (kind === "checklist") {
    const bar = el("progress"),
      label = el("output");
    const saved: number[] = key
      ? JSON.parse(localStorage.getItem(key) || "[]")
      : [];
    const checks = rows.map(([item], i) => {
      const l = el("label"),
        c = el("input");
      c.type = "checkbox";
      c.checked = saved.includes(i);
      l.append(c, item);
      box.append(l);
      return c;
    });
    function paint() {
      const ids = checks.flatMap((c, i) => (c.checked ? [i] : []));
      bar.max = checks.length || 1;
      bar.value = ids.length;
      label.textContent =
        ids.length +
        " / " +
        checks.length +
        " · " +
        Math.round(bar.position * 100) +
        "%";
      if (key) localStorage.setItem(key, JSON.stringify(ids));
    }
    box.onchange = paint;
    paint();
    box.prepend(label, bar);
    box.append(
      btn("모두 해제", () => {
        checks.forEach((c) => (c.checked = false));
        paint();
      }),
    );
    return true;
  }
  if (kind === "badges") {
    rows.flat().forEach((t) => box.append(badge(t)));
    return true;
  }
  if (kind === "tabs" || kind === "pages") {
    const pane = el("p"),
      controls = el("div"),
      index = el("output");
    let active = 0;
    const prev = btn("← 이전", () => show(active - 1)),
      next = btn("다음 →", () => show(active + 1));
    const buttons = rows.map(([k], i) => btn(k, () => show(i)));
    function show(i: number) {
      active = i;
      pane.textContent = rows[i].slice(1).join(" | ");
      index.textContent = i + 1 + " / " + rows.length;
      buttons.forEach((b, j) =>
        b.setAttribute("aria-pressed", String(j === active)),
      );
      prev.disabled = !i;
      next.disabled = i === rows.length - 1;
    }
    controls.append(...buttons);
    box.append(controls, pane);
    if (kind === "pages") box.append(prev, index, next);
    show(0);
    return true;
  }
  if (["columns", "faq", "callout"].includes(kind)) {
    for (const [title, ...body] of rows) {
      const node = el(kind === "faq" ? "details" : "div");
      if (kind === "callout") node.className = palette(title);
      const prefix =
        kind !== "callout"
          ? ""
          : { bad: "⚠ ", pending: "◷ ", ok: "✓ ", info: "ⓘ " }[palette(title)];
      node.append(
        el(kind === "faq" ? "summary" : "b", prefix + title),
        el("p", body.join(" | ")),
      );
      box.append(node);
    }
    return true;
  }
  return false;
}

export function annotations(root: HTMLElement, doc: Doc) {
  const key = "osNotes:" + doc.Title;
  type Note = { quote: string; text: string; replacement: string };
  let notes: Note[] = JSON.parse(localStorage.getItem(key) || "[]");
  const panel = el("details"),
    list = el("div"),
    summary = el("summary");
  const add = btn("선택 문장에 의견 남기기", () => {
    const sel = window.getSelection(),
      quote = sel?.toString().trim();
    if (
      !sel?.rangeCount ||
      !quote ||
      !root.contains(sel.getRangeAt(0).commonAncestorContainer)
    ) {
      summary.textContent = "본문에서 문장을 먼저 선택하세요";
      panel.open = true;
      return;
    }
    if (quote.length > 400) {
      summary.textContent = "400자 이하로 선택하세요";
      panel.open = true;
      return;
    }
    const dialog = el("dialog");
    dialog.className = "commentDialog";
    const memo = el("textarea"),
      suggest = el("textarea");
    memo.placeholder = "검토 의견";
    suggest.placeholder = "대체 문장 (선택)";
    dialog.append(
      el("h3", "문장 의견과 수정 제안"),
      el("blockquote", quote),
      memo,
      suggest,
      btn("이 기기에 저장", () => {
        if (!memo.value.trim() && !suggest.value.trim()) return;
        notes.push({
          quote,
          text: memo.value.trim(),
          replacement: suggest.value.trim(),
        });
        paint();
        panel.open = true;
        dialog.close();
      }),
      btn("공개 토론에 제안", async () => {
        const { client, currentMember } = await import("./cloud");
        if (!currentMember()) {
          alert("로그인 후 제안하세요.");
          return;
        }
        const body = [
          "선택 문장 · " + quote,
          memo.value.trim(),
          "수정 제안 · " + suggest.value.trim(),
        ].join("\n");
        if (!confirm("선택 문장과 제안을 회원 필명으로 공개할까요?")) return;
        const { data, error } = await client
          .from("wiki_posts")
          .insert({
            category: "talk",
            subject: "[" + doc.Title + "] 문장 검토",
            body,
          })
          .select("id")
          .single();
        if (error) {
          alert("제안을 게시할 수 없습니다.");
          return;
        }
        dialog.close();
        location.hash = "thread/" + data.id;
      }),
      btn("취소", () => dialog.close()),
    );
    dialog.onclose = () => dialog.remove();
    document.body.append(dialog);
    dialog.showModal();
  });
  add.onmousedown = (e) => e.preventDefault();
  root.addEventListener("mouseup", (e) => {
    const selection = window.getSelection();
    if (!selection?.toString().trim() || !root.contains(selection.anchorNode))
      return;
    add.classList.add("selectionAction");
    add.style.left = Math.max(8, Math.min(innerWidth - 215, e.clientX)) + "px";
    add.style.top = Math.min(innerHeight - 60, e.clientY + 12) + "px";
  });
  const reset = () => {
    add.classList.remove("selectionAction");
    add.removeAttribute("style");
  };
  add.addEventListener("click", reset);
  const dismiss = () => {
    if (!window.getSelection()?.toString()) reset();
  };
  document.addEventListener("selectionchange", dismiss);
  window.addEventListener(
    "hashchange",
    () => document.removeEventListener("selectionchange", dismiss),
    { once: true },
  );
  function paint() {
    if (notes.length) localStorage.setItem(key, JSON.stringify(notes));
    else localStorage.removeItem(key);
    for (const m of root.querySelectorAll("mark.sentenceNote")) {
      const parent = m.parentNode!;
      m.replaceWith(document.createTextNode(m.textContent));
      parent.normalize();
    }
    summary.textContent =
      "내 문장 의견 " + notes.length + "개 · 이 브라우저에만 저장";
    list.replaceChildren();
    for (const n of notes) {
      const row = el("div"),
        target = el("a", "사이트에서 편집 요청 작성 →");
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      let leaf: Node | null;
      while ((leaf = walker.nextNode())) {
        if (leaf.parentElement?.closest("code,button,mark,a,svg,script,.addon"))
          continue;
        const offset = leaf.textContent?.indexOf(n.quote) ?? -1;
        if (offset < 0) continue;
        const range = document.createRange();
        range.setStart(leaf, offset);
        range.setEnd(leaf, offset + n.quote.length);
        const m = el("mark");
        m.className = "sentenceNote";
        m.title = n.text;
        m.onclick = () => {
          panel.open = true;
          row.scrollIntoView({ block: "center" });
        };
        range.surroundContents(m);
        break;
      }
      target.href = "#requests/" + url(doc.Title);
      target.onclick = () => {
        sessionStorage.setItem(
          "topic:requests:" + doc.Title,
          JSON.stringify({
            subject: "[문서 정정] " + doc.Title,
            body:
              location.href +
              "\n\n> " +
              n.quote +
              "\n\n" +
              n.text +
              "\n\n제안: " +
              n.replacement,
          }),
        );
      };
      row.append(el("blockquote", n.quote), el("p", n.text));
      if (n.replacement) row.append(el("ins", n.replacement));
      row.append(
        el("br"),
        target,
        btn("삭제", () => {
          notes = notes.filter((x) => x !== n);
          paint();
        }),
      );
      list.append(row);
    }
  }
  panel.append(summary, list);
  panel.className = "myNotes";
  root.before(add, panel);
  paint();
}

export function readingPosition(root: HTMLElement) {
  const headings = Array.from(
    root.querySelectorAll<HTMLElement>("h1,h2,h3,h4,h5,h6"),
  );
  if (headings.length < 3) return;
  const bar = el("div"),
    jump = el("select"),
    progress = el("progress"),
    counter = el("small");
  bar.className = "readingPosition";
  jump.ariaLabel = "문단 이동";
  progress.ariaLabel = "읽기 위치";
  progress.max = 100;
  for (const heading of headings)
    jump.append(
      el(
        "option",
        heading.firstChild!.textContent! +
          Array.from(heading.childNodes)
            .slice(1)
            .filter(
              (n) =>
                !(
                  n instanceof HTMLElement &&
                  n.classList.contains("sectionTools")
                ),
            )
            .map((n) => n.textContent)
            .join(""),
      ),
    );
  function go(i: number) {
    headings[i]?.scrollIntoView({ block: "start" });
  }
  jump.onchange = () => go(jump.selectedIndex);
  const prev = btn("↑", () => go(jump.selectedIndex - 1)),
    next = btn("↓", () => go(jump.selectedIndex + 1));
  prev.ariaLabel = "이전 문단";
  next.ariaLabel = "다음 문단";
  bar.append(jump, prev, next, counter, progress);
  root.before(bar);
  let pending = false;
  function update() {
    pending = false;
    const rect = root.getBoundingClientRect();
    const pct = Math.max(
      0,
      Math.min(
        100,
        Math.round(((innerHeight - rect.top) * 100) / Math.max(1, rect.height)),
      ),
    );
    progress.value = pct;
    counter.textContent = pct + "%";
    let active = 0;
    for (const [i, h] of headings.entries()) {
      if (h.getBoundingClientRect().top > 90) break;
      active = i;
    }
    if (document.activeElement !== jump) jump.selectedIndex = active;
    prev.disabled = active === 0;
    next.disabled = active === headings.length - 1;
  }
  function queue() {
    if (!pending) {
      pending = true;
      requestAnimationFrame(update);
    }
  }
  jump.onblur = queue;
  const resize = new ResizeObserver(queue);
  resize.observe(root);
  window.addEventListener("scroll", queue, { passive: true });
  window.addEventListener(
    "hashchange",
    () => {
      resize.disconnect();
      window.removeEventListener("scroll", queue);
    },
    { once: true },
  );
  update();
}
