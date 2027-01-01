import { codebox } from "./runner";
import { esc } from "./wiki";
import "./studio.css";

export const samples: Record<string, string> = {
  데이터베이스:
    "database | 발행 계획 | 자료 조사;완료;2027-01-02 | 초안;진행 중;2027-01-08 | 검수;예정;2027-01-14",
  슬라이더: "slider | 확대율 | 50 | 200 | 100",
  범위: "range | 가격대 | 0 | 500 | 50 | 300",
  수량: "stepper | 수량 | 1 | 20 | 2",
  진행률: "meter | 학습 진도 | 0 | 100 | 65",
  날짜: "date | 시작일",
  기간: "dates | 여행 기간",
  텍스트: "text | 주제 | 한 줄로 적어보세요",
  메모: "textarea | 읽고 난 생각 | 인상적인 내용을 적어보세요",
  색상: "color | 강조색 | #098456",
  파일: "file | 파일 정보 확인",
  단일선택: "radio | 난이도 | 초급 | 중급 | 고급",
  다중선택: "check | 준비물 | 필기도구 | 공책 | 물",
  선택목록: "select | 언어 | 한국어 | English",
  자동완성: "combo | 도시 | 서울 | 부산 | 제주",
  태그: "tags | 관심사 | 디자인 | 개발 | 기획",
  토글: "switch | 해설 보기 | 아래 내용은 예시 해설입니다.",
  탭: "tabs | 안내 | 개요:핵심 내용 | 상세:세부 자료 | 출처:참고 문헌",
  분할선택: "segment | 단위 | 미터:1 m | 센티미터:100 cm",
  아코디언:
    "accordion | 자주 묻는 질문 | 어디에 저장되나요?:이 화면에서만 유지됩니다. | 제출되나요?:외부로 보내지 않습니다.",
  단계: "steps | 검토 순서 | 원문 읽기 | 출처 대조 | 수정 제안",
  따라하기:
    "tour | 시작하기 | 검색어를 입력합니다 | 결과를 고릅니다 | 문서를 읽습니다",
  회전목록:
    "carousel | 핵심 용어 | 위키:연결된 문서 | 역링크:여기를 가리키는 문서",
  페이지: "pages | 자료 | 첫 번째 자료 | 두 번째 자료",
  바텀시트: "bottom | 요약 열기 | 핵심 내용입니다.",
  도움패널: "side | 도움말 | 이해하기 어려운 용어를 설명합니다.",
  대화상자: "dialog | 자세히 | 추가 설명",
  코치마크:
    "coach | 작성 가이드 | Writer에서 블록을 고르세요 | 예시 값을 바꿔 보세요",
  말풍선: "popover | 용어 | 클릭해서 여는 설명",
  툴팁: "tooltip | DOI | 디지털 객체 식별자",
  맥락도움: "hint | 참고 | 이 값의 단위는 초입니다.",
  토스트: "toast | 복사하기 | OpenSpring",
  스낵바: "snack | 완료로 표시 | 확인했습니다",
  알림: "alert | 주의 | 변경 전에 원본을 보관하세요.",
  배지: "badge | 검토 중",
  로딩: "spinner | 처리 예시 | 완료",
  시작화면: "splash | 시작하기 | 환영합니다",
  빈화면: "empty | 자료 없음 | 조건을 바꿔 보세요.",
  경로: "crumbs | 탐색 경로 | OpenSpring | 기여하기",
  탐색레일: "rail | 관련 문서 | OpenSpring | 문법 안내 | 기여하기",
  메뉴: "menu | 문서 선택 | OpenSpring | 문법 안내",
  분할보기: "split | 비교 | 왼쪽 내용 | 오른쪽 내용",
};
export function btn(label: string, fn: () => void) {
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = label;
  b.onclick = fn;
  return b;
}
export function modal(title: string, kind = "") {
  const d = document.createElement("dialog");
  d.className = "studio sheet " + kind;
  const bar = document.createElement("div");
  bar.className = "sbar";
  const h = document.createElement("strong");
  h.textContent = title;
  d.setAttribute("aria-label", title);
  bar.append(
    h,
    btn("닫기", () => d.close()),
  );
  d.append(bar);
  d.onclose = () => d.remove();
  window.addEventListener("hashchange", () => d.close(), {
    once: true,
    signal: closeSignal(d),
  });
  document.body.append(d);
  d.showModal();
  return d;
}
export function note(text: string) {
  const p = document.createElement("p");
  p.className = "sheetNote";
  p.textContent = text;
  return p;
}
export function sheetRow(title: string, detail: string, ...actions: Node[]) {
  const row = document.createElement("div"),
    name = document.createElement("strong"),
    info = document.createElement("small"),
    bar = document.createElement("div");
  row.className = "sheetRow";
  name.textContent = title;
  info.textContent = detail;
  bar.append(...actions);
  row.append(name, info, bar);
  return row;
}
export function lead(button: HTMLButtonElement, kind = "primary") {
  button.classList.add(kind);
  return button;
}
function closeSignal(d: HTMLDialogElement) {
  const c = new AbortController();
  d.addEventListener("close", () => c.abort(), { once: true });
  return c.signal;
}
export function toast(label: string, undo?: () => void) {
  showToast(label, undo);
}
function showToast(label: string, undo?: () => void, origin?: HTMLButtonElement) {
  document.querySelector(".osToast")?.remove();
  const t = document.createElement("div");
  t.className = "osToast studio";
  t.setAttribute("role", "status");
  t.textContent = label;
  if (undo)
    t.append(
      btn("실행 취소", () => {
        undo();
        t.remove();
      }),
    );
  (document.querySelector("dialog[open]:last-of-type") || document.body).append(
    t,
  );
  if (origin?.matches(":focus-visible")) t.querySelector("button")?.focus();
  setTimeout(() => {
    if (origin && t.contains(document.activeElement)) origin.focus();
    t.remove();
  }, undo ? 9000 : 3000);
}
let seq = 0;
const kinds = new Set(Object.values(samples).map((x) => x.split(" ")[0]));
export function components(box: HTMLElement, data: string, key = "") {
  box.className = "studio widgets";
  const lines = data.split("\n").filter((s) => s.trim());
  if (lines.length > 60) throw Error("블록당 60개까지 지원합니다.");
  for (const line of lines) {
    const [k, title, ...items] = line.split("|").map((x) => x.trim());
    if (!title || !kinds.has(k) || items.length > 60)
      throw Error("컴포넌트 종류와 제목, 옵션을 확인하세요.");
    const [a = "", b = "", c = "", z = ""] = items;
    const group = document.createElement("fieldset");
    group.dataset.widget = k;
    const name = "spring-" + ++seq;
    group.innerHTML = "<legend>" + esc(title) + "</legend>";
    box.append(group);
    const out = document.createElement("output");
    const input = (type: string, label = title) => {
      const i = document.createElement("input");
      i.type = type;
      i.autocomplete = "off";
      i.setAttribute("aria-label", label);
      group.append(i);
      return i;
    };
    const paragraph = (s: string) => {
      const p = document.createElement("p");
      p.textContent = s;
      group.append(p);
      return p;
    };
    if (k === "database") {
      database(group, items, key ? key + ":" + box.children.length : "");
      continue;
    }
    if (["range", "slider", "stepper", "meter"].includes(k)) {
      const lo = Number(a),
        hi = Number(b);
      if (!Number.isFinite(lo) || !Number.isFinite(hi) || lo >= hi)
        throw Error("최솟값과 최댓값을 확인하세요.");
      if (k === "meter") {
        const m = document.createElement("meter");
        m.setAttribute("aria-label", title);
        m.min = lo;
        m.max = hi;
        m.value = +c;
        group.append(m, String(m.value));
        continue;
      }
      const step = k === "stepper";
      const numeric = (value: string, label: string) => {
        const i = input(step ? "number" : "range", label);
        i.min = a;
        i.max = b;
        i.value = value;
        return i;
      };
      const start = numeric(c, k === "range" ? title + " 하한" : title),
        end = k === "range" ? numeric(z || b, title + " 상한") : null;
      function sync(source?: HTMLInputElement) {
        if (end && +start.value > +end.value) {
          if (source === end) end.value = start.value;
          else start.value = end.value;
        }
        out.textContent = start.value + (end ? " – " + end.value : "");
      }
      if (step) {
        const less = btn("−", () => start.stepDown()),
          more = btn("+", () => start.stepUp());
        less.setAttribute("aria-label", title + " 줄이기");
        more.setAttribute("aria-label", title + " 늘리기");
        start.before(less);
        start.after(more);
        start.onchange = () =>
          (start.value = String(Math.max(lo, Math.min(hi, +start.value))));
      } else {
        group.append(out);
        start.oninput = () => sync(start);
        if (end) end.oninput = () => sync(end);
        sync();
      }
    } else if (
      ["text", "date", "dates", "color", "combo", "file"].includes(k)
    ) {
      const i = input(k === "combo" ? "text" : k === "dates" ? "date" : k);
      if (k === "dates") {
        const j = input("date", title + " 종료");
        i.oninput = () => {
          j.min = i.value;
          if (j.value < i.value) j.value = "";
        };
        j.oninput = () => (i.max = j.value);
      }
      if (k === "color") {
        i.value = a;
        i.oninput = () => (out.textContent = i.value);
        group.append(out);
        out.textContent = i.value;
      }
      if (k === "text") i.placeholder = a;
      if (k === "combo") {
        const dl = document.createElement("datalist");
        dl.id = name;
        items.forEach((x) => dl.append(new Option(x, x)));
        i.setAttribute("list", name);
        group.append(dl);
      }
      if (k === "file") {
        group.classList.add("dropzone");
        group.append("여기로 끌어 놓기 · 전송되지 않음", out);
        const show = (f?: File) =>
          (out.textContent = f ? f.name + " · " + f.size + " B" : "");
        i.onchange = () => show(i.files?.[0]);
        group.ondragover = (e) => e.preventDefault();
        group.ondrop = (e) => {
          e.preventDefault();
          e.stopPropagation();
          show(e.dataTransfer?.files[0]);
        };
      }
    } else if (k === "textarea") {
      const t = document.createElement("textarea");
      t.placeholder = a;
      t.rows = 3;
      t.setAttribute("aria-label", title);
      group.append(t);
    } else if (k === "select") {
      const s = document.createElement("select");
      s.setAttribute("aria-label", title);
      items.forEach((x) => s.append(new Option(x, x)));
      group.append(s);
    } else if (["radio", "check", "switch"].includes(k)) {
      for (const x of k === "switch" ? [title] : items) {
        const i = input(k === "radio" ? "radio" : "checkbox", x);
        i.name = name;
        const l = document.createElement("label");
        l.append(i, x);
        group.append(l);
        if (k === "switch") {
          i.setAttribute("role", "switch");
          const p = paragraph(a);
          p.hidden = true;
          i.onchange = () => (p.hidden = !i.checked);
        }
      }
    } else if (k === "tags") {
      items.forEach((x) => {
        const t = btn(x, () =>
          t.setAttribute(
            "aria-pressed",
            String(t.getAttribute("aria-pressed") !== "true"),
          ),
        );
        t.setAttribute("aria-pressed", "false");
        group.append(t);
      });
    } else if (["tabs", "segment", "accordion"].includes(k)) {
      const buttons: HTMLButtonElement[] = [];
      for (const x of items) {
        const [label, ...parts] = x.split(":");
        if (k === "accordion") {
          const d = document.createElement("details"),
            s = document.createElement("summary");
          s.textContent = label;
          d.append(s, parts.join(":"));
          group.append(d);
        } else {
          const t = btn(label, () => {
            buttons.forEach((v) =>
              v.setAttribute("aria-pressed", String(v === t)),
            );
            out.textContent = parts.join(":");
          });
          buttons.push(t);
          group.append(t);
        }
      }
      if (buttons.length) {
        group.onkeydown = (event) => {
          if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
          const i = buttons.indexOf(event.target as HTMLButtonElement);
          if (i < 0) return;
          let target: number;
          switch (event.key) {
            case "ArrowRight": target = (i + 1) % buttons.length; break;
            case "ArrowLeft": target = (i + buttons.length - 1) % buttons.length; break;
            case "Home": target = 0; break;
            case "End": target = buttons.length - 1; break;
            default: return;
          }
          event.preventDefault();
          buttons[target].focus();
          buttons[target].click();
        };
        buttons[0].click();
        group.append(out);
      }
    } else if (["carousel", "tour", "steps", "pages"].includes(k)) {
      let n = 0;
      const prev = btn("이전", () => {
          n--;
          paint();
        }),
        next = btn("다음", () => {
          n++;
          paint();
        }),
        meter = document.createElement("progress");
      function paint() {
        out.textContent = n + 1 + " / " + items.length + "　" + items[n];
        const focused = document.activeElement;
        prev.disabled = !n;
        next.disabled = n >= items.length - 1;
        if (focused === prev && prev.disabled) next.focus();
        if (focused === next && next.disabled) prev.focus();
        meter.max = items.length;
        meter.value = n + 1;
      }
      meter.setAttribute("aria-label", title);
      group.append(meter, out, prev, next);
      paint();
    } else if (["bottom", "side", "dialog", "coach", "splash"].includes(k)) {
      group.append(
        btn(title, () => {
          const d = modal(title, k);
          if (k === "coach")
            components(d, "tour | " + line.slice(line.indexOf("|") + 1));
          else d.append(a);
        }),
      );
    } else if (["hint", "tooltip", "popover", "menu"].includes(k)) {
      const t = btn(title + " ⓘ", () => p.togglePopover()),
        p = document.createElement("div");
      p.popover = "auto";
      p.className = "studio pop";
      p.id = name;
      t.setAttribute("aria-controls", name);
      if (k !== "tooltip") {
        t.setAttribute("aria-expanded", "false");
        p.addEventListener("toggle", () => {
          t.setAttribute("aria-expanded", String(p.matches(":popover-open")));
        });
      }
      if (k === "menu") items.forEach((x) => p.append(link(x)));
      else p.textContent = a;
      group.append(t, p);
      if (k === "tooltip") {
        t.setAttribute("aria-describedby", name);
        t.onfocus = t.onmouseenter = () => p.showPopover();
        t.onblur = t.onmouseleave = () => p.hidePopover();
        t.onclick = () => p.showPopover();
      }
    } else if (k === "toast") {
      group.append(
        btn(title, async () => {
          try {
            await navigator.clipboard.writeText(a);
            toast("복사했습니다");
          } catch {
            out.textContent = a;
          }
        }),
        out,
      );
    } else if (k === "snack") {
      let expiry: number;
      const t = btn(title, () => {
        if (t.hasAttribute("aria-disabled")) return;
        t.setAttribute("aria-disabled", "true");
        out.textContent = a;
        showToast(a, () => {
          clearTimeout(expiry);
          t.removeAttribute("aria-disabled");
          t.focus();
          out.textContent = "";
        }, t);
        expiry = window.setTimeout(() => t.removeAttribute("aria-disabled"), 9000);
      });
      group.append(t, out);
    } else if (k === "spinner") {
      const t = btn(title, () => {
        if (t.hasAttribute("aria-disabled")) return;
        t.setAttribute("aria-disabled", "true");
        out.className = "spinning";
        out.textContent = "처리 중";
        setTimeout(() => {
          out.className = "";
          out.textContent = a;
          t.removeAttribute("aria-disabled");
        }, 1200);
      });
      group.append(t, out);
    } else if (k === "rail" || k === "crumbs") {
      items.forEach((x, i) => {
        if (i && k === "crumbs") group.append(" › ");
        group.append(link(x));
      });
    } else if (k === "split") {
      const row = document.createElement("div");
      row.className = "compareRow";
      row.append(paragraph(a), paragraph(b));
      group.append(row);
      const i = input("range");
      i.min = "15";
      i.max = "85";
      i.oninput = () => (row.style.gridTemplateColumns = i.value + "% 1fr");
    } else if (k !== "badge") paragraph(a);
  }
}
function link(x: string) {
  const a = document.createElement("a");
  a.href = "#w/" + encodeURIComponent(x);
  a.textContent = x;
  return a;
}

export const fence = (data: string) => "\n```ui\n" + data + "\n```\n";
export function library(root: HTMLElement, insert?: (source: string) => void) {
  const wrap = document.createElement("div");
  wrap.className = "studio library";
  wrap.innerHTML =
    '<div class="sbar"><input type="search" placeholder="이름 또는 종류 검색" aria-label="컴포넌트 검색"><a href="#w/인터랙션 가이드">작성 문법 ↗</a></div><div class="picker"><div></div><div></div></div>';
  root.append(wrap);
  const [list, pane] = wrap.querySelectorAll<HTMLElement>(".picker>div"),
    q = wrap.querySelector("input")!;
  function select(label: string) {
    for (const b of list.querySelectorAll("button"))
      b.setAttribute("aria-pressed", String(b.textContent === label));
    pane.innerHTML =
      '<small>LIVE PREVIEW</small><div></div><label>블록 설정<textarea rows="4" spellcheck="false"></textarea></label><div class="sbar"></div>';
    const data = pane.querySelector("textarea")!,
      preview = pane.querySelector("div")!,
      bar = pane.querySelector<HTMLElement>(".sbar")!;
    data.value = samples[label];
    preview.addEventListener("spring-row-change", (event) => {
      const lines = data.value.split("\n");
      const { index, value } = (event as CustomEvent).detail;
      const line = lines
        .map((s, i) => (s.trim() ? i : -1))
        .filter((i) => i >= 0)[index];
      if (line !== undefined) {
        lines[line] = value;
        data.value = lines.join("\n");
      }
    });
    const use = btn(insert ? "본문에 삽입" : "Writer에서 열기", () => {
      const source = fence(data.value);
      if (insert) insert(source);
      else {
        sessionStorage.springInsert = source;
        location.hash = newDraft();
      }
    });
    const refresh = () => {
      preview.replaceChildren();
      use.disabled = true;
      try {
        if (data.value.length > 50000) throw Error("블록이 너무 깁니다.");
        if (!data.value.trim() || data.value.includes("```"))
          throw Error("설정을 입력하세요.");
        components(preview, data.value);
        use.disabled = false;
      } catch (e) {
        preview.textContent = String(e);
      }
    };
    data.oninput = refresh;
    refresh();
    bar.append(
      use,
      btn("문법 복사", async () => {
        try {
          await navigator.clipboard.writeText(fence(data.value));
          toast("문법을 복사했습니다");
        } catch {
          data.select();
        }
      }),
    );
  }
  const filter = () => {
    list.replaceChildren();
    pane.replaceChildren();
    for (const [label, s] of Object.entries(samples))
      if ((label + " " + s).toLowerCase().includes(q.value.toLowerCase()))
        list.append(btn(label, () => select(label)));
    if (list.firstChild) (list.firstChild as HTMLButtonElement).click();
    else list.textContent = "검색 결과가 없습니다.";
  };
  q.oninput = filter;
  filter();
}

export function newDraft() {
  return (
    "writer/" +
    encodeURIComponent(
      "노트 " +
        new Date().toLocaleString("sv-SE") +
        "-" +
        crypto.randomUUID().slice(0, 5),
    )
  );
}
// Embedded rows stay independent from the reader's private workspace.
function database(group: HTMLElement, items: string[], key: string) {
  const initial = items.map((x) => {
    const [name, state, day] = x.split(";").map((s) => s.trim());
    if (!name || !state || !day || !/^\d{4}-\d{2}-\d{2}$/.test(day))
      throw Error("항목마다 이름;상태;YYYY-MM-DD를 입력하세요.");
    return { name, state, day };
  });
  type Row = (typeof initial)[number];
  let rows: Row[] = [...initial];
  if (key) {
    try {
      const saved = localStorage.getItem(key);
      if (saved) {
        const data = JSON.parse(saved);
        if (!Array.isArray(data) || data.length > 60 ||
          !data.every(row => row && typeof row.name === "string" &&
            typeof row.state === "string" && typeof row.day === "string"))
          throw Error("Invalid saved rows");
        rows = data;
      }
    } catch {
      group.append(note("저장한 표를 읽지 못해 원본을 표시합니다."));
    }
  }
  const controls = document.createElement("div"),
    body = document.createElement("div");
  controls.className = "sbar";
  body.className = "dbBody";
  const query = document.createElement("input");
  query.type = "search";
  query.placeholder = "항목 검색";
  query.setAttribute("aria-label", "항목 검색");
  const status = document.createElement("select");
  status.setAttribute("aria-label", "상태 필터");
  function options() {
    status.replaceChildren(new Option("전체 상태", ""));
    for (const s of new Set(rows.map((r) => r.state)))
      status.append(new Option(s, s));
  }
  options();
  let mode = "표",
    ascending = true;
  const order = btn("날짜 ↑", () => {
    ascending = !ascending;
    order.textContent = ascending ? "날짜 ↑" : "날짜 ↓";
    draw();
  });
  const tabs = ["표", "보드", "타임라인"].map((label) =>
    btn(label, () => {
      mode = label;
      draw();
    }),
  );
  controls.append(...tabs, query, status, order);
  const tools = document.createElement("div"),
    notice = document.createElement("small");
  tools.className = "sbar";
  const sql = document.createElement("details");
  sql.innerHTML = "<summary>SQL로 조회하기</summary>";
  codebox(
    sql,
    "run-sql",
    "SELECT state, COUNT(*) AS total FROM items GROUP BY state ORDER BY total DESC;",
    () => rows,
  );
  const describe = () =>
    (notice.textContent =
      rows.length +
      "행 · " +
      (key
        ? "수정 내용은 이 브라우저에만 저장됩니다."
        : "미리보기 전용 · 바뀐 행은 블록 복사로 가져오세요."));
  const serialize = () =>
    [
      "database",
      group.querySelector("legend")!.textContent,
      ...rows.map((x) => [x.name, x.state, x.day].join(";")),
    ].join(" | ");
  function change(next: Row[], restore = false) {
    if (key)
      try {
        if (restore) localStorage.removeItem(key);
        else localStorage.setItem(key, JSON.stringify(next));
      } catch {
        toast("저장 공간이 부족합니다.");
        return;
      }
    rows = next;
    if (!key)
      group.dispatchEvent(
        new CustomEvent("spring-row-change", {
          bubbles: true,
          detail: {
            value: serialize(),
            index: Array.from(group.parentElement!.children).indexOf(group),
          },
        }),
      );
    options();
    query.value = "";
    describe();
    draw();
    sql.querySelector(".execution")!.replaceChildren();
  }
  function edit(old?: Row) {
    const d = modal(old ? "행 수정" : "행 추가");
    const fields = document.createElement("div");
    fields.className = "dbEdit";
    fields.innerHTML =
      '<label>이름<input required maxlength="160"></label><label>상태<input required maxlength="40"></label><label>날짜<input type="date" required></label><output></output>';
    const [n, s, t] = fields.querySelectorAll("input");
    n.value = old?.name || "";
    s.value = old?.state || "예정";
    t.value = old?.day || "";
    const save = () => {
      if (![n, s, t].every((i) => i.reportValidity())) return;
      const row = { name: n.value.trim(), state: s.value.trim(), day: t.value };
      if (
        !row.name ||
        !row.state ||
        /[|;\x60]/.test(row.name + row.state) ||
        !/^\d{4}-\d{2}-\d{2}$/.test(row.day)
      ) {
        fields.querySelector("output")!.textContent =
          "이름과 상태에 세로줄, 세미콜론, 백틱을 쓰지 말고 네 자리 연도를 입력하세요.";
        return;
      }
      change(old ? rows.map((x) => (x === old ? row : x)) : [...rows, row]);
      d.close();
    };
    d.append(fields, btn("행 저장", save));
    n.focus();
  }
  const add = btn("＋ 행 추가", () => edit());
  tools.append(
    add,
    btn("블록 복사", async () => {
      const src = fence(serialize());
      try {
        await navigator.clipboard.writeText(src);
        toast("위키 블록을 복사했습니다");
      } catch {
        const d = modal("블록 복사"),
          t = document.createElement("textarea");
        t.value = src;
        d.append(t);
        t.select();
      }
    }),
    btn("JSON 내보내기", () => {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(
        new Blob([JSON.stringify(rows, null, 2)], { type: "application/json" }),
      );
      a.download = "items.json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    }),
    btn("원본 복원", () => {
      if (confirm("수정한 행을 지우고 원본을 복원할까요?")) {
        change([...initial], true);
      }
    }),
  );
  describe();
  group.append(controls, body, tools, notice, sql);
  function draw() {
    add.disabled = rows.length >= 60;
    tabs.forEach((t) =>
      t.setAttribute("aria-pressed", String(t.textContent === mode)),
    );
    const needle = query.value.toLowerCase();
    const filter = status.value;
    const visible = rows
      .filter(
        (x) =>
          (!filter || x.state === filter) &&
          (!needle || x.name.toLowerCase().includes(needle)),
      )
      .sort((a, b) => a.day.localeCompare(b.day) * (ascending ? 1 : -1));
    body.replaceChildren();
    body.className = "dbBody";
    if (!visible.length) {
      body.textContent = "일치하는 항목이 없습니다.";
      return;
    }
    if (mode === "표") {
      const table = document.createElement("table");
      table.innerHTML =
        "<thead><tr><th>이름</th><th>상태</th><th>날짜</th><th>편집</th></tr></thead>";
      body.append(table);
      const tbody = table.createTBody();
      for (const item of visible) {
        const row = tbody.insertRow();
        for (const v of Object.values(item)) row.insertCell().textContent = v;
        row.insertCell().append(
          btn("수정", () => edit(item)),
          btn("삭제", () => {
            const at = rows.indexOf(item);
            change(rows.filter((x) => x !== item));
            toast("행 삭제", () => {
              if (rows.length < 60 && !rows.includes(item))
                change([...rows.slice(0, at), item, ...rows.slice(at)]);
            });
          }),
        );
      }
      return;
    }
    const key = mode === "보드" ? "state" : "day";
    body.classList.add(key === "state" ? "lanes" : "timeList");
    const groups = new Map<string, Row[]>();
    for (const row of visible) {
      const label = row[key];
      const bucket = groups.get(label);
      if (bucket) bucket.push(row);
      else groups.set(label, [row]);
    }
    for (const [value, entries] of groups) {
      const column = document.createElement("div"),
        heading = document.createElement("strong");
      heading.textContent = value;
      column.append(heading);
      for (const row of entries) {
        const card = document.createElement("div");
        card.className = "item";
        card.textContent =
          row.name + " · " + (key === "day" ? row.state : row.day);
        column.append(card);
      }
      body.append(column);
    }
  }
  query.oninput = status.onchange = draw;
  draw();
}
