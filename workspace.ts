import { canvas } from "./modules/M/canvas";
import {
  relationships,
  extraLinks,
  syncedSections,
  sections,
} from "./modules/M/knowledge";
import { newDraft } from "./blocks";
import { esc, parse, url } from "./wiki";
import {
  btn,
  lead,
  modal,
  note,
  toast,
  library,
  samples,
  fence,
} from "./blocks";
import { read, references } from "./portal";
import {
  createElement,
  Bell,
  Blocks,
  CalendarDays,
  CircleQuestionMark,
  Clock,
  FileText,
  History,
  House,
  LayoutDashboard,
  Network,
  PenLine,
  Search,
  SquarePen,
  Star,
  type IconNode,
} from "lucide";
type Post = ReturnType<typeof parse> & {
  Title: string;
  Date: string;
  Source: string;
};
const today = () => {
  const d = new Date();
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
};
const daily = () => "writer/" + today();
const states = ["미분류", "읽을 문서", "진행 중", "완료"];
const meta = (name: string) =>
  ({
    status: states[0],
    due: "",
    memo: "",
    tags: "",
    relation: "",
    ...JSON.parse(localStorage.getItem("os:meta:" + name) || "{}"),
  }) as Record<string, string>;
const put = (name: string, m: Record<string, string>) =>
  localStorage.setItem("os:meta:" + name, JSON.stringify(m));
const opts = (a: string[]) =>
  a.map((x) => "<option>" + esc(x) + "</option>").join("");
const href = (p: Post) => "#w/" + url(p.Title);
const anchor = (p: Post) =>
  '<a href="' + href(p) + '">' + esc(p.Title) + "</a>";
function connections(p: Post, posts: Post[]) {
  const targets = new Set(references(p));
  const names = [p.Title, ...p.aliases];
  const incoming = posts.filter(
    (x) => x !== p && references(x).some((t) => names.includes(t)),
  );
  const outgoing = posts.filter(
    (x) => x !== p && [x.Title, ...x.aliases].some((t) => targets.has(t)),
  );
  const linked = new Set(incoming);
  const mentions = posts.filter((x) => {
    if (x === p || linked.has(x)) return false;
    const plain = x.body.replace(
      /^```[^]*?^```|`[^`\n]*`|\[\[[^\]]*\]\]|https?:\/\/\S+/gm,
      "",
    );
    return names.some((t) => plain.includes(t));
  });
  return { incoming, outgoing, mentions };
}
function peek(p: Post, posts: Post[], refresh = () => {}) {
  const d = modal(p.Title, "side"),
    m = meta(p.Title),
    { incoming, outgoing, mentions } = connections(p, posts);
  const box = document.createElement("div");
  box.className = "props";
  box.innerHTML = `<p>${esc(p.desc)}</p><div class="sbar">${anchor(p)} ↗ <a href="#writer/${url(p.Title)}">Writer 열기</a></div>
 <h3>내 속성</h3><small>이 브라우저에만 저장됩니다.</small>
 <label>상태<select name="status">${opts(states)}</select></label>
 <label>일정<input name="due" type="date"></label><label>태그<input name="tags" placeholder="쉼표로 구분"></label>
 <label>연결 문서<select name="relation"><option value="">없음</option>${opts(posts.filter((x) => x !== p).map((x) => x.Title))}</select></label>
 <label>개인 메모<textarea name="memo" rows="4"></textarea></label>
 <h3>연결된 문서</h3>`;
  d.append(box);
  for (const i of box.querySelectorAll<HTMLInputElement>("[name]")) {
    i.value = m[i.name];
    i.oninput = () => {
      m[i.name] = i.value;
      put(p.Title, m);
      if (i.name === "relation") paintLinks();
    };
  }
  const extra = document.createElement("select");
  extra.multiple = true;
  extra.setAttribute("aria-label", "추가 연결 문서");
  const selected = new Set(extraLinks(m));
  for (const x of posts)
    if (x !== p)
      extra.add(new Option(x.Title, x.Title, false, selected.has(x.Title)));
  extra.onchange = () => {
    m.more = JSON.stringify(Array.from(extra.selectedOptions, (o) => o.value));
    put(p.Title, m);
    paintLinks();
  };
  const roll = document.createElement("p");
  box.append("추가 연결 문서", extra, roll);
  function paintLinks() {
    const { linked, done } = relationships(posts, p, m, meta);
    roll.textContent = "연결 문서 완료 " + done + " / " + linked.length;
    box.querySelectorAll("details").forEach((row) => row.remove());
    for (const [label, group] of [
      ["내 연결", linked],
      ["나가는 링크", outgoing],
      ["역링크", incoming],
      ["링크 없는 언급", mentions],
    ] as const) {
      box.insertAdjacentHTML(
        "beforeend",
        "<details open><summary>" +
          label +
          " · " +
          group.length +
          "</summary>" +
          group.map(anchor).join(" · ") +
          "</details>",
      );
    }
  }
  paintLinks();
  d.addEventListener("close", () => {
    if (document.body.dataset.mode === "space") refresh();
  });
}
export function relatedPanel(nav: HTMLElement, p: Post, posts: Post[]) {
  nav.append(
    btn("속성 · 연결", () => peek(p, posts)),
    btn("작업공간", () => (location.hash = "space")),
  );
}
const modes = [
  "목록",
  "표",
  "보드",
  "갤러리",
  "달력",
  "타임라인",
  "캔버스",
  "통계",
  "초안",
];
function backup(posts: Post[]) {
  const d = modal("작업공간 백업", "side"),
    bar = document.createElement("div");
  const choose = document.createElement("input");
  choose.type = "file";
  choose.accept = ".json";
  choose.hidden = true;
  const download = (name: string, text: string) => {
    const a = document.createElement("a");
    a.download = name;
    a.href = URL.createObjectURL(
      new Blob([text], { type: "text/plain;charset=utf-8" }),
    );
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
  };
  const drafts = Object.keys(localStorage).filter(
    (k) => k.startsWith("draft:") || k.startsWith("os:meta:"),
  );
  d.append(
    note(
      "이 브라우저의 초안과 개인 속성 " +
        drafts.length +
        "건을 평문 파일에 담습니다. 다른 사람과 공유하지 마세요. 복원할 때 기존 항목은 건너뜁니다.",
    ),
    choose,
    bar,
  );
  bar.className = "sheetActions stack";
  bar.append(
    lead(
      btn("백업 다운로드", () =>
        download(
          "openspring-" + today() + ".json",
          JSON.stringify({
            format: "os-v1",
            items: drafts.map((k) => [k, localStorage.getItem(k)]),
          }),
        ),
      ),
    ),
    btn("백업 파일 복원", () => choose.click()),
    btn("문서 속성 CSV", () => {
      const table = [
        ["제목", "상태", "날짜", "태그", "메모", "연결 문서"],
        ...posts.map((p) => {
          const m = meta(p.Title);
          return [
            p.Title,
            m.status,
            m.due,
            m.tags,
            m.memo,
            [m.relation, ...JSON.parse(m.more || "[]")]
              .filter(Boolean)
              .join(", "),
          ];
        }),
      ];
      download(
        "workspace.csv",
        "\ufeff" +
          table
            .map((row) =>
              row
                .map(
                  (value) =>
                    '"' +
                    (/^[\s]*[=+@-]/.test(value) ? "'" : "") +
                    value.replaceAll('"', '""') +
                    '"',
                )
                .join(","),
            )
            .join("\r\n"),
      );
    }),
  );
  choose.onchange = async () => {
    const file = choose.files?.[0];
    if (!file) return;
    const restored: string[] = [];
    try {
      if (file.size > 12000000) throw Error();
      const data = JSON.parse(await file.text());
      if (
        data.format !== "os-v1" ||
        !Array.isArray(data.items) ||
        data.items.length > 5000
      )
        throw Error();
      const valid = new Map<string, string>();
      for (const entry of data.items) {
        if (!Array.isArray(entry)) throw Error();
        const [k, v] = entry;
        if (
          typeof k !== "string" ||
          typeof v !== "string" ||
          !/^(draft:|os:meta:)/.test(k)
        )
          throw Error();
        if (k.startsWith("os:meta:")) {
          const m = JSON.parse(v);
          if (
            !m ||
            typeof m !== "object" ||
            Array.isArray(m) ||
            !Object.entries(m).every(
              ([key, x]) =>
                ["status", "due", "tags", "memo", "relation", "more"].includes(
                  key,
                ) && typeof x === "string",
            )
          )
            throw Error();
          const links = JSON.parse(m.more || "[]");
          if (
            !Array.isArray(links) ||
            !links.every((x) => typeof x === "string")
          )
            throw Error();
        }
        if (localStorage.getItem(k) === null) valid.set(k, v);
      }
      if (
        !confirm(
          "본인이 만든 백업인지 확인하세요. " + valid.size + "건을 복원할까요?",
        )
      )
        return;
      for (const [k, v] of valid) {
        localStorage.setItem(k, v);
        restored.push(k);
      }
      d.close();
      space(document.querySelector("main")!, posts);
      toast(restored.length + "건 복원했습니다.");
    } catch {
      for (const k of restored) localStorage.removeItem(k);
      toast("백업 형식과 남은 저장 공간을 확인하세요.");
    }
  };
}
export function space(main: HTMLElement, posts: Post[]) {
  main.innerHTML = `<div class="studio desk"><div class="sbar"><h1>내 작업공간</h1><a href="#components">컴포넌트</a><a href="#${newDraft()}">＋ 새 문서</a><a href="#${daily()}">오늘의 노트</a><button id="quick">⌘ / Ctrl K</button></div>
 <p>공개 문서에 개인 태그와 일정을 붙이세요. 속성과 초안은 이 브라우저에만 저장됩니다.</p>
 <div class="sbar modes"></div>
 <div class="sbar filters"><input type="search" aria-label="문서 필터" placeholder="제목, 본문, 태그, 메모"><select aria-label="분류"><option value="">전체 분류</option>${opts([...new Set(posts.flatMap((p) => p.cats))].sort())}</select><select aria-label="상태"><option value="">전체 상태</option>${opts(states)}</select><select aria-label="정렬">${opts(["최근 변경", "이름순", "일정순"])}</select><label><input type="checkbox"> 즐겨찾기</label></div>
 <div class="sbar saved"></div><div class="results"></div></div>`;
  const get = (s: string) => main.querySelector<HTMLElement>(s)!;
  get("#quick").onclick = () => palette(posts);
  get("#quick").after(
    btn("계정 동기화", async () => {
      const { sync } = await import("./members");
      await sync();
    }),
    btn("노트 가져오기", async () => {
      (await import("./modules/M/importer")).importNotes(posts, () => {
        mode = "초안";
        draw();
      });
    }),
    btn("백업 및 복원", () => backup(posts)),
    btn("알림 센터", () => alerts(posts)),
    btn("따라하기", () => coach(get(".desk"))),
  );
  const [q, cat, status, sort, star] = main.querySelectorAll<HTMLInputElement>(
    ".filters input,.filters select",
  );
  const views = get(".modes"),
    results = get(".results"),
    saved = get(".saved");
  let mode = modes[0],
    month = today().slice(0, 7);
  const snapshot = () => ({
    mode,
    q: q.value,
    cat: cat.value,
    status: status.value,
    sort: sort.value,
    star: star.checked,
    month,
  });
  type View = ReturnType<typeof snapshot>;
  function restore(v: View) {
    mode = v.mode;
    q.value = v.q;
    cat.value = v.cat;
    status.value = v.status;
    sort.value = v.sort;
    star.checked = v.star;
    month = v.month;
    draw();
  }
  const savedViews = new Map<string, View>(
    JSON.parse(localStorage.osViews || "[]"),
  );
  function writeViews() {
    localStorage.osViews = JSON.stringify([...savedViews]);
    renderViews();
  }
  function renderViews() {
    saved.replaceChildren(
      btn("＋ 보기 저장", () => {
        const name = prompt("보기 이름")?.trim();
        if (
          name &&
          (!savedViews.has(name) || confirm("기존 보기를 바꿀까요?"))
        ) {
          savedViews.set(name, snapshot());
          writeViews();
        }
      }),
      btn("초기화", () =>
        restore({
          mode,
          q: "",
          cat: "",
          status: "",
          sort: "최근 변경",
          star: false,
          month: today().slice(0, 7),
        }),
      ),
    );
    for (const [name, v] of savedViews) {
      saved.append(
        btn(name, () => restore(v)),
        btn("×", () => {
          savedViews.delete(name);
          writeViews();
          toast("보기 삭제", () => {
            savedViews.set(name, v);
            writeViews();
          });
        }),
      );
      saved.lastElementChild?.setAttribute("aria-label", name + " 삭제");
    }
  }
  renderViews();
  modes.forEach((x) =>
    views.append(
      btn(x, () => {
        mode = x;
        draw();
      }),
    ),
  );
  get(".filters").oninput = () => draw();
  function draw() {
    localStorage.osView = JSON.stringify(snapshot());
    for (const t of views.querySelectorAll("button"))
      t.setAttribute("aria-pressed", String(t.textContent === mode));
    const drafts = mode === "초안";
    get(".filters").hidden = saved.hidden = drafts;
    results.replaceChildren();
    if (drafts) {
      const keys = Object.keys(localStorage)
        .filter((k) => k.startsWith("draft:"))
        .sort();
      for (const k of keys) {
        const a = document.createElement("a");
        a.href = "#writer/" + url(k.slice(6));
        a.textContent =
          parse(localStorage[k]).title || k.slice(6) || "제목 없음";
        const r = document.createElement("div");
        r.className = "sbar item";
        r.append(
          a,
          btn("삭제", () => {
            if (confirm("로컬 초안을 삭제할까요?")) {
              const old = localStorage[k];
              const versions = localStorage.getItem("os:versions:" + k);
              localStorage.removeItem("os:versions:" + k);
              localStorage.removeItem(k);
              draw();
              toast("초안 삭제", () => {
                if (localStorage.getItem(k) === null) {
                  localStorage[k] = old;
                  if (versions)
                    localStorage.setItem("os:versions:" + k, versions);
                }
                draw();
              });
            }
          }),
        );
        results.append(r);
      }
      if (!keys.length)
        results.textContent = "Writer에서 문서를 작성하면 여기에 표시됩니다.";
      return;
    }
    const stars: string[] = JSON.parse(localStorage.stars || "[]");
    const list = posts
      .map((p) => ({ p, m: meta(p.Title) }))
      .filter(
        ({ p, m }) =>
          (!star.checked || stars.includes(p.Title)) &&
          (!cat.value || p.cats.includes(cat.value)) &&
          (!status.value || status.value === m.status) &&
          [p.Title, p.body, p.desc, ...p.aliases, m.tags, m.memo]
            .join(" ")
            .toLowerCase()
            .includes(q.value.trim().toLowerCase()),
      );
    const date = ({ p, m }: (typeof list)[number]) =>
      m.due || p.Date.slice(0, 10);
    list.sort((x, y) =>
      sort.value === "이름순"
        ? x.p.Title.localeCompare(y.p.Title, "ko")
        : sort.value === "일정순" || mode === "타임라인"
          ? date(x).localeCompare(date(y))
          : y.p.Date.localeCompare(x.p.Date),
    );
    results.innerHTML =
      "<small>" +
      list.length +
      "개 문서 · 제목을 누르면 문서가 열립니다. 날짜는 개인 일정 또는 최종 변경일입니다.</small>";
    if (!list.length) {
      results.append(" 조건에 맞는 문서가 없습니다.");
      return;
    }
    function card(x: (typeof list)[number]) {
      const { p, m } = x,
        r = document.createElement("div");
      r.className = "item";
      r.innerHTML =
        anchor(p) +
        (mode === "갤러리" ? "<p>" + esc(p.desc) + "</p>" : "") +
        "<small>" +
        esc([p.cats[0], m.tags, date(x)].filter(Boolean).join(" · ")) +
        "</small>";
      r.append(btn(m.status, () => peek(p, posts, draw)));
      r.oncontextmenu = (e) => {
        if (!(e.target as Element).closest("a")) {
          e.preventDefault();
          peek(p, posts, draw);
        }
      };
      return r;
    }
    const grid = document.createElement("div");
    results.append(grid);
    if (mode === "보드" || mode === "통계") {
      grid.className = "lanes";
      for (const state of states) {
        const col = document.createElement("div"),
          subset = list.filter((x) => x.m.status === state);
        col.innerHTML = "<h3>" + state + " · " + subset.length + "</h3>";
        grid.append(col);
        if (mode === "통계") {
          const bar = document.createElement("progress");
          bar.max = list.length;
          bar.value = subset.length;
          col.append(bar);
          continue;
        }
        for (const x of subset) {
          const r = card(x);
          r.draggable = true;
          r.ondragstart = (e) =>
            e.dataTransfer?.setData("application/x-spring", x.p.Title);
          col.append(r);
        }
        col.ondragover = (e) => e.preventDefault();
        col.ondrop = (e) => {
          e.preventDefault();
          const x = list.find(
            (x) =>
              x.p.Title === e.dataTransfer?.getData("application/x-spring"),
          );
          if (x) {
            x.m.status = state;
            put(x.p.Title, x.m);
            draw();
          }
        };
      }
      return;
    }
    if (mode === "달력") {
      const picker = document.createElement("input");
      picker.type = "month";
      picker.value = month;
      picker.setAttribute("aria-label", "월 선택");
      picker.onchange = () => {
        if (/^\d{4}-\d\d$/.test(picker.value)) {
          month = picker.value;
          draw();
        }
      };
      grid.before(picker);
      grid.className = "month";
      for (const d of "일월화수목금토") {
        const b = document.createElement("b");
        b.textContent = d;
        grid.append(b);
      }
      const first = new Date(month + "-01T12:00:00");
      for (let i = 1; i <= 31; i++) {
        const day = new Date(first);
        day.setDate(i);
        if (day.getMonth() !== first.getMonth()) break;
        const cell = document.createElement("div");
        if (i === 1) cell.style.gridColumnStart = String(first.getDay() + 1);
        cell.textContent = String(i);
        const iso = month + "-" + String(i).padStart(2, "0");
        for (const x of list.filter((y) => date(y) === iso))
          cell.append(btn(x.p.Title, () => peek(x.p, posts, draw)));
        grid.append(cell);
      }
      return;
    }
    if (mode === "표") {
      const t = document.createElement("table");
      t.innerHTML =
        "<thead><tr><th>문서</th><th>분류</th><th>태그</th><th>날짜</th><th>상태</th></tr></thead>";
      grid.append(t);
      for (const x of list) {
        const row = t.insertRow();
        row.insertCell().innerHTML = anchor(x.p);
        for (const s of [x.p.cats.join(", "), x.m.tags, date(x)])
          row.insertCell().textContent = s;
        const select = document.createElement("select");
        select.innerHTML = opts(states);
        select.value = x.m.status;
        select.setAttribute("aria-label", x.p.Title + " 상태");
        select.onchange = () => {
          x.m.status = select.value;
          put(x.p.Title, x.m);
          draw();
        };
        row.insertCell().append(
          select,
          btn("속성", () => peek(x.p, posts, draw)),
        );
      }
      return;
    }
    if (mode === "캔버스") {
      canvas(grid, posts, list, card, references, draw, toast);
      return;
    }
    grid.className =
      mode === "갤러리" ? "tiles" : mode === "타임라인" ? "timeList" : "rowsOS";
    let prev = "";
    for (const x of list) {
      if (mode === "타임라인" && prev !== date(x)) {
        const h = document.createElement("h3");
        prev = h.textContent = date(x);
        grid.append(h);
      }
      grid.append(card(x));
    }
  }
  if (localStorage.osView) restore(JSON.parse(localStorage.osView));
  else draw();
}
/** 이름, 동작, 묶음과 아이콘. idle 항목은 검색어가 없을 때만 보인다. */
type Action = [
  string,
  () => void,
  { group?: string; icon?: IconNode; idle?: boolean }?,
];
// 이 묶음은 검색 전에 다섯 칸 타일로 보인다.
const TILES = "바로가기",
  COLUMNS = 5;
function chooser(title: string, actions: Action[], hint = "검색") {
  const d = modal(title, "chooser"),
    box = document.createElement("label"),
    q = document.createElement("input"),
    list = document.createElement("div");
  box.className = "pickSearch";
  q.type = "search";
  q.placeholder = hint;
  q.autocomplete = "off";
  q.setAttribute("aria-label", title);
  q.setAttribute("role", "combobox");
  q.setAttribute("aria-expanded", "true");
  q.setAttribute("aria-controls", "pickList");
  list.id = "pickList";
  list.className = "pickList";
  list.setAttribute("role", "listbox");
  list.setAttribute("aria-label", title);
  box.append(createElement(Search), q);
  const keys = document.createElement("p");
  keys.className = "pickKeys";
  keys.innerHTML =
    "<span><kbd>↑</kbd><kbd>↓</kbd> 이동</span><span><kbd>Enter</kbd> 선택</span><span><kbd>Esc</kbd> 닫기</span>";
  d.append(box, list, keys);
  let rows: HTMLButtonElement[] = [],
    at = 0;
  function mark(next: number, scroll = true) {
    rows[at]?.setAttribute("aria-selected", "false");
    at = (next + rows.length) % rows.length || 0;
    const row = rows[at];
    row?.setAttribute("aria-selected", "true");
    q.setAttribute("aria-activedescendant", row?.id || "");
    if (!scroll) return;
    if (at) row?.scrollIntoView({ block: "nearest" });
    else list.scrollTop = 0;
  }
  function label(text: string, word: string) {
    const name = document.createElement("span"),
      from = word ? text.toLowerCase().indexOf(word) : -1;
    if (from < 0) name.textContent = text;
    else {
      const hit = document.createElement("mark");
      hit.textContent = text.slice(from, from + word.length);
      name.append(text.slice(0, from), hit, text.slice(from + word.length));
    }
    return name;
  }
  function filter() {
    const word = q.value.trim().toLowerCase();
    const found = actions.filter(
      ([text, , more]) =>
        !(word && more?.idle) &&
        ((more?.group || "") + " " + text).toLowerCase().includes(word),
    );
    const shown = found.slice(0, 100);
    list.replaceChildren();
    rows = [];
    for (const name of new Set(shown.map((a) => a[2]?.group || ""))) {
      const part = document.createElement("div");
      part.setAttribute("role", "group");
      if (name) {
        const head = document.createElement("h3");
        head.textContent = name;
        part.setAttribute("aria-label", name);
        part.append(head);
      }
      const body = document.createElement("div");
      if (name === TILES && !word) body.className = "pickTiles";
      for (const [text, action, more] of shown) {
        if ((more?.group || "") !== name) continue;
        const row = btn("", () => {
          d.close();
          action();
        });
        const index = rows.push(row) - 1;
        row.id = "pick" + index;
        row.className = "pick";
        row.tabIndex = -1;
        row.setAttribute("role", "option");
        row.setAttribute("aria-selected", "false");
        row.onpointermove = () => at !== index && mark(index, false);
        if (more?.icon) row.append(createElement(more.icon));
        row.append(label(text, word));
        body.append(row);
      }
      part.append(body);
      list.append(part);
    }
    if (!rows.length || found.length > shown.length) {
      const p = document.createElement("p");
      p.className = "pickEmpty";
      p.textContent = rows.length
        ? "검색하면 나머지 " + (found.length - shown.length) + "개도 찾습니다."
        : word
          ? "‘" + q.value.trim() + "’ 검색 결과가 없습니다."
          : "표시할 항목이 없습니다.";
      list.append(p);
    }
    at = 0;
    mark(0);
  }
  q.oninput = filter;
  filter();
  q.focus();
  d.onkeydown = (e) => {
    if (e.isComposing) return;
    if (e.key === "Enter" && e.target === q) {
      e.preventDefault();
      rows[at]?.click();
    }
    const tiles = list.querySelectorAll(".pickTiles .pick").length;
    let next = at;
    if (e.key === "ArrowDown")
      next = at < tiles ? Math.min(at + COLUMNS, tiles) : at + 1;
    else if (e.key === "ArrowUp")
      next = at > 0 && at < tiles ? Math.max(at - COLUMNS, 0) : at - 1;
    else if (at < tiles && e.key === "ArrowRight") next = at + 1;
    else if (at < tiles && e.key === "ArrowLeft") next = at - 1;
    else return;
    e.preventDefault();
    if (rows.length) mark(next);
    q.focus();
  };
}
export function palette(posts: Post[]) {
  const go = (path: string) => () => (location.hash = path);
  const routes: [string, string, IconNode][] = [
    ["홈", "", House],
    ["내 작업공간", "space", LayoutDashboard],
    ["새 문서 작성", newDraft(), SquarePen],
    ["오늘의 노트", daily(), CalendarDays],
    ["즐겨찾기", "stars", Star],
    ["최근 변경", "changes", History],
    ["문서 구독", "watch", Bell],
    ["관계도", "map", Network],
    ["컴포넌트", "components", Blocks],
    ["문법 안내", "w/문법 안내", CircleQuestionMark],
  ];
  const choices: Action[] = routes.map(([name, path, icon]) => [
    name,
    go(path),
    { group: TILES, icon },
  ]);
  for (const k of Object.keys(localStorage).filter((k) =>
    k.startsWith("draft:"),
  ))
    choices.push([
      k.slice(6) || "새 문서",
      go("writer/" + url(k.slice(6))),
      { group: "작성 중인 초안", icon: PenLine },
    ]);
  for (const title of read().slice(0, 3)) {
    const p = posts.find((p) => p.Title === title);
    if (p)
      choices.push([
        p.Title,
        go(href(p)),
        { group: "최근 본 문서", icon: Clock, idle: true },
      ]);
  }
  for (const p of posts)
    choices.push([p.Title, go(href(p)), { group: "문서", icon: FileText }]);
  chooser("빠른 명령", choices, "문서나 기능을 찾아보세요");
}
export function writerPlus(
  area: HTMLTextAreaElement,
  update: () => void,
  posts: Post[],
  tools: HTMLElement,
  draftKey: string,
) {
  const insert = (
    s: string,
    start = area.selectionStart,
    end = area.selectionEnd,
  ) => {
    area.setRangeText(s, start, end, "end");
    area.focus();
    update();
  };
  const browse = () => {
    const d = modal("컴포넌트 삽입", "wideStudio");
    library(d, (s) => {
      d.close();
      insert(s);
    });
  };
  function blocks(start = area.selectionStart, end = area.selectionEnd) {
    const actions: Action[] = [];
    for (const [name, s] of Object.entries(samples))
      actions.push([
        name + " · " + s.split("|")[0],
        () => insert(fence(s), start, end),
      ]);
    for (const b of tools.querySelectorAll("button"))
      if (
        !b.dataset.plus &&
        !["변경 비교", "발표 미리보기", "＋ 파일 첨부"].includes(b.textContent)
      )
        actions.push([
          b.textContent,
          () => {
            area.setSelectionRange(start, end);
            b.click();
          },
        ]);
    chooser("블록 삽입", actions);
  }
  const templates: Record<string, string> = {
    회의록:
      "# 회의록 · " +
      today() +
      "\n## 참석자\n\n## 결정 사항\n\n## 할 일\n- [ ] ",
    "데일리 노트":
      "# " + today() + "\n## 오늘의 목표\n- [ ] \n## 기록\n\n## 돌아보기\n",
    "자료 조사": "# 질문\n\n## 근거\n\n## 출처\n\n## 연결 문서\n",
    프로젝트: "# 개요\n\n## 일정\n\n## 진행 상황\n" + fence(samples.단계),
  };
  const custom = () =>
    Object.keys(localStorage).filter((k) => k.startsWith("osTemplate:"));
  const template = () => {
    const actions: Action[] = Object.entries(templates).map(([label, s]) => [
      label,
      () => insert("\n" + s + "\n"),
    ]);
    for (const k of custom())
      actions.push(
        [
          k.slice(11),
          () => insert(localStorage[k].replaceAll("{{date}}", today())),
        ],
        [
          "삭제 · " + k.slice(11),
          () => {
            const old = localStorage[k];
            localStorage.removeItem(k);
            toast("템플릿 삭제", () => (localStorage[k] = old));
          },
        ],
      );
    actions.push([
      "＋ 선택 영역 또는 본문을 템플릿으로 저장",
      () => {
        const name = prompt("템플릿 이름")?.trim();
        if (!name) return;
        const key = "osTemplate:" + name;
        if (!localStorage[key] || confirm("기존 템플릿을 교체할까요?"))
          localStorage[key] =
            area.value.slice(area.selectionStart, area.selectionEnd) ||
            parse(area.value).body;
      },
    ]);
    chooser("템플릿", actions);
  };
  const toolsList: Action[] = [
    [
      "동기화 블록",
      () => {
        const snapshot = area.value;
        const options: Action[] = [];
        const targets: string[] = [];
        for (const issue of syncedSections(snapshot, posts)) {
          const replace = (text: string) => {
            if (area.value !== snapshot)
              return toast("본문이 바뀌었습니다. 다시 확인하세요.");
            insert(text, issue.index, issue.index + issue.raw.length);
            const after = area.value;
            toast("동기화 블록 변경", () => {
              if (area.value === after)
                insert(issue.raw, issue.index, issue.index + text.length);
            });
          };
          const line = snapshot.slice(0, issue.index).split("\n").length;
          const label = line + "행 · " + issue.raw;
          options.push([
            "참조 변경 · " + label,
            () => {
              if (!targets.length) return toast("교체 가능한 문단이 없습니다.");
              chooser(
                "교체할 문단",
                targets.map((name) => [name, () => replace(name)]),
              );
            },
          ]);
          if (issue.body !== null)
            options.push([
              "원문 복사 후 동기화 해제 · " + label,
              () => {
                if (
                  confirm(
                    "현재 문단을 본문에 복사하고 이 참조의 동기화를 해제할까요?",
                  )
                )
                  replace(issue.body!);
              },
            ]);
          options.push([
            (issue.body === null ? "끊긴 참조 제거" : "참조 제거") +
              " · " +
              label,
            () => {
              if (confirm("원본은 유지하고 이 참조만 지울까요?")) replace("");
            },
          ]);
        }
        const self = parse(snapshot).title;
        for (const p of posts) {
          if (p.Title === self || /[,|#\[\]\n]/.test(p.Title)) continue;
          const counts = new Map<string, number>();
          for (const title of sections(p.body))
            counts.set(title, (counts.get(title) || 0) + 1);
          for (const [title, count] of counts) {
            if (!title || /[|\]\n]/.test(title) || count !== 1) continue;
            targets.push("![[" + p.Title + "#" + title + "]]");
            options.push([
              p.Title + " › " + title,
              () => {
                if (area.value === snapshot)
                  insert("\n![[" + p.Title + "#" + title + "]]\n");
              },
            ]);
          }
        }
        if (!options.length) return toast("참조할 수 있는 문단이 없습니다.");
        chooser("동기화 블록", options, "문서·문단 검색 또는 끊긴 참조 제거");
      },
    ],
    ["＋ 컴포넌트", browse],
    ["새 초안", () => (location.hash = newDraft())],
    [
      "선택 부분 분리",
      () => {
        const start = area.selectionStart,
          end = area.selectionEnd,
          part = area.value.slice(start, end);
        if (!part.trim()) {
          toast("분리할 본문을 먼저 선택하세요.");
          return;
        }
        if (start < area.value.length - parse(area.value).body.length) {
          toast("문서 정보 아래 본문만 선택하세요.");
          return;
        }
        const name = prompt("새 문서 제목")?.trim();
        if (!name) return;
        if (
          /[\n\r|#\[\]]/.test(name) ||
          posts.some((p) => p.Title === name || p.aliases.includes(name)) ||
          localStorage.getItem("draft:" + name) !== null
        ) {
          toast("사용할 수 없는 제목입니다.");
          return;
        }
        localStorage["draft:" + name] =
          "---\ntitle: " + name + "\ncategory: [일반]\n---\n" + part;
        insert("[[" + name + "]]", start, end);
        toast("새 초안에 저장했습니다. 작업공간의 초안에서 열 수 있습니다.");
      },
    ],
    ["/ 블록", () => blocks()],
    ["템플릿", template],
    [
      "초안 기록",
      () => {
        const d = modal("초안 기록", "side"),
          list = document.createElement("div"),
          key = "os:versions:" + draftKey;
        const versions: { date: string; source: string }[] = JSON.parse(
          localStorage.getItem(key) || "[]",
        );
        const paint = () => {
          list.replaceChildren();
          for (const { date, source } of versions) {
            const details = document.createElement("details"),
              summary = document.createElement("summary"),
              pre = document.createElement("pre");
            summary.textContent = date + " · " + source.length + "자";
            pre.textContent = source;
            details.append(
              summary,
              btn("이 버전으로 복원", () => {
                const old = area.value;
                d.close();
                insert(source, 0, old.length);
                toast("초안 복원", () => {
                  if (area.value === source) insert(old, 0, source.length);
                });
              }),
              pre,
            );
            list.append(details);
          }
        };
        d.append(
          "자동 및 수동 저장한 최근 10개 버전을 이 브라우저에서 확인합니다. ",
          btn("현재 버전 보관", () => {
            if (versions[0]?.source === area.value) return;
            const next = [
              { date: new Date().toLocaleString(), source: area.value },
              ...versions,
            ].slice(0, 10);
            try {
              localStorage.setItem(key, JSON.stringify(next));
              versions.splice(0, versions.length, ...next);
              paint();
            } catch {
              toast("저장 공간이 부족합니다. 파일을 내려받으세요.");
            }
          }),
          list,
        );
        paint();
      },
    ],
    [
      "목차 이동",
      () => {
        const choices: Action[] = [];
        for (const match of area.value.matchAll(/^#{1,6} .+$/gm))
          choices.push([
            match[0],
            () => {
              area.focus();
              area.setSelectionRange(
                match.index!,
                match.index! + match[0].length,
              );
            },
          ]);
        chooser("제목으로 이동", choices);
      },
    ],
    ["내 작업공간", () => (location.hash = "space")],
  ];
  tools.prepend(
    ...toolsList.map(([name, action]) => {
      const b = btn(name, action);
      b.dataset.plus = "1";
      return b;
    }),
  );
  area.addEventListener("keydown", (e) => {
    if (e.isComposing || e.metaKey || e.ctrlKey || e.altKey) return;
    const start = area.selectionStart,
      end = area.selectionEnd,
      before = area.value.slice(0, start);
    if (
      e.key === "/" &&
      /(^|\n)\s*$/.test(before) &&
      before.split(/^\x60{3}/m).length % 2
    ) {
      e.preventDefault();
      blocks(start, end);
    }
    if (e.key === "[" && before.endsWith("[") && !before.endsWith("[[")) {
      e.preventDefault();
      chooser(
        "문서 연결",
        posts.map((p) => [
          p.Title,
          () => insert("[[" + p.Title + "]]", start - 1, end),
        ]),
      );
    }
  });
  if (sessionStorage.springInsert) {
    const s = sessionStorage.springInsert;
    delete sessionStorage.springInsert;
    insert(s, area.value.length, area.value.length);
  }
}

function coach(root: HTMLElement) {
  const stages = [
    [
      ".modes",
      "보기를 골라 보세요. 보드에서 상태별로 문서를 옮기거나 달력에서 개인 일정을 찾을 수 있습니다.",
    ],
    [
      ".filters",
      "본문과 개인 메모를 검색하고 분류·상태·즐겨찾기를 함께 적용할 수 있습니다.",
    ],
    [
      ".saved",
      "이름을 붙여 현재 보기와 필터를 저장하면 다음에도 같은 조건으로 열 수 있습니다.",
    ],
    [
      ".results",
      "문서 제목으로 원문을 열거나 상태 버튼을 눌러 나만의 속성과 메모를 추가하세요.",
    ],
  ].filter(([selector]) => !root.querySelector<HTMLElement>(selector)?.hidden);
  const tip = modal("작업공간 따라하기", "guidePanel"),
    text = document.createElement("p");
  text.setAttribute("aria-live", "polite");
  let n = 0,
    highlight: HTMLElement | undefined;
  const back = btn("이전", () => {
      n--;
      paint();
    }),
    next = btn("다음", () => {
      if (n === stages.length - 1) tip.close();
      else {
        n++;
        paint();
      }
    });
  tip.append(text, back, next);
  const reset = () => highlight?.classList.remove("osSpotlight");
  function paint() {
    reset();
    const [selector, description] = stages[n];
    highlight = root.querySelector<HTMLElement>(selector)!;
    highlight.classList.add("osSpotlight");
    highlight.scrollIntoView({ block: "start", behavior: "instant" });
    text.textContent = n + 1 + " / " + stages.length + "　" + description;
    back.disabled = n === 0;
    next.textContent = n === stages.length - 1 ? "완료" : "다음";
  }
  tip.addEventListener("close", reset);
  paint();
}
function alerts(posts: Post[]) {
  const watch = new Map<string, string>(
    JSON.parse(localStorage.springWatch || "[]"),
  );
  const d = modal("알림 센터", "side");
  for (const [label, rows] of [
    [
      "구독 문서 변경",
      posts.filter((p) => watch.has(p.Title) && watch.get(p.Title) !== p.Date),
    ],
    [
      "오늘까지의 미완료 일정",
      posts.filter((p) => {
        const m = meta(p.Title);
        return m.due && m.due <= today() && m.status !== "완료";
      }),
    ],
  ] as const) {
    const h = document.createElement("h3");
    h.textContent = label;
    d.append(h);
    if (!rows.length) d.append("새 알림이 없습니다.");
    for (const p of rows)
      d.insertAdjacentHTML(
        "beforeend",
        '<div class="item">' + anchor(p) + "</div>",
      );
  }
}
