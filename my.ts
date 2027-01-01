import { brand, display } from "./catalog";
import { personalNames } from "./catalog";
import { client, account, currentMember } from "./cloud";
import { btn, modal, toast } from "./blocks";
import { esc } from "./wiki";
import {
  CalendarDays,
  Bookmark,
  NotebookPen,
  FolderHeart,
  History,
  createElement,
  Settings,
} from "lucide";
import "./my.css";

const kinds: Record<string, string> = {
  memo: "메모",
  calendar: "캘린더",
  keep: "링크",
  qr: "QR코드",
  ...personalNames,
};
const iso = (d: Date) =>
  [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
export function profile() {
  const box = document.querySelector<HTMLElement>(".panel.login");
  if (!box) return;
  const user = currentMember();
  box.classList.toggle("signedIn", !!user);
  if (!user) {
    box.innerHTML =
      '<span>로그인하고 위키를 함께 편집해 보세요</span><button class="cloudPrimary">OpenSpring 로그인</button><div><a href="#writer">글쓰기</a>　│　<a href="#space">내 작업공간</a>　│　<a href="#w/기여하기">기여 안내</a></div>';
    box.querySelector("button")!.onclick = () => account();
    return;
  }
  const name = user.email?.split("@")[0] || "회원";
  box.innerHTML = `<div class="profileRow"><button class="initial" aria-label="내 계정">${esc(name[0].toUpperCase())}</button>
 <div><button class="myName">${esc(name)} 님</button> <span class="identity"></span><small>${esc(user.email || "")}</small><div class="profileLinks"><a href="#stars">즐겨찾기 <b>${JSON.parse(localStorage.stars || "[]").length}</b></a><a href="#watch">구독 <b>${JSON.parse(localStorage.springWatch || "[]").length}</b></a></div></div>
 <button class="signOut">로그아웃</button></div><div class="myApps"></div><div class="profileTabs"></div><div class="activityOS"></div>`;
  box
    .querySelectorAll<HTMLButtonElement>(".initial,.myName")
    .forEach((b) => (b.onclick = () => account()));
  box.querySelector<HTMLButtonElement>(".signOut")!.onclick = async () => {
    if ((await client.auth.signOut({ scope: "local" })).error)
      toast("다시 시도하세요.");
  };
  const apps = box.querySelector(".myApps")!;
  for (const [path, label, icon] of [
    ["memo", brand.memo, NotebookPen],
    ["calendar", brand.calendar, CalendarDays],
    ["keep", brand.keep, Bookmark],
    ["space", "작업공간", FolderHeart],
    ["read", "최근 문서", History],
  ] as const) {
    const a = document.createElement("a");
    a.href = "#" + path;
    a.append(createElement(icon), label);
    apps.append(a);
  }
  const tabs = box.querySelector(".profileTabs")!,
    list = box.querySelector(".activityOS")!;
  const recent = btn("최근 활동", () => show(false)),
    draft = btn("내 초안", () => show(true)),
    settings = btn("", () => document.getElementById("settings")?.click());
  settings.setAttribute("aria-label", "환경 설정");
  settings.append(createElement(Settings));
  tabs.append(recent, draft, settings);
  function show(isDraft: boolean) {
    recent.setAttribute("aria-pressed", String(!isDraft));
    draft.setAttribute("aria-pressed", String(isDraft));
    const names: string[] = isDraft
      ? Object.keys(localStorage)
          .filter((k) => k.startsWith("draft:"))
          .map((k) => k.slice(6))
      : JSON.parse(localStorage.readOS || "[]");
    list.replaceChildren();
    for (const n of names.slice(0, 3)) {
      const a = document.createElement("a");
      a.href = "#" + (isDraft ? "writer/" : "w/") + encodeURIComponent(n);
      a.textContent = n || "새 문서";
      list.append(a);
    }
    if (!names.length)
      list.textContent = isDraft
        ? "이 기기에 저장된 초안이 없습니다."
        : "최근 읽은 문서가 없습니다.";
  }
  show(false);
  const role = box.querySelector<HTMLElement>(".identity")!;
  client.rpc("wiki_admin", { op: "overview", item: "" }).then(({ data }) => {
    if (data && role.isConnected)
      role.innerHTML = '<a href="#admin">사이트 관리</a>';
  });
}

type Item = {
  amount?: number | null;
  id: string;
  title: string;
  body: string;
  day: string | null;
};
export function personal(main: HTMLElement, mode: string) {
  if (!Object.hasOwn(kinds, mode)) return false;
  const box = document.createElement("section");
  box.className = "studio myService";
  main.replaceChildren(box);
  document.title = (display(mode) || kinds[mode]) + " · OpenSpring";
  box.innerHTML = `<div class="sbar"><h1>${display(mode) || kinds[mode]}</h1>${Object.entries(
    kinds,
  )
    .map(
      ([key, name]) =>
        '<a href="#' + key + '">' + (brand[key] || name) + "</a>",
    )
    .join("")}</div>`;
  if (mode === "qr") {
    const field = document.createElement("textarea"),
      canvas = document.createElement("canvas"),
      save = document.createElement("a"),
      msg = document.createElement("p");
    field.placeholder = "링크 또는 텍스트 입력";
    field.maxLength = 800;
    field.setAttribute("aria-label", "QR 내용");
    field.value = location.href.split("#")[0];
    save.download = "openspring-qr.png";
    save.textContent = "PNG 내려받기";
    field.oninput = () => {
      canvas.hidden = save.hidden = true;
    };
    const make = btn("QR코드 만들기", async () => {
      if (!field.value.trim()) return;
      try {
        const value = field.value;
        const qr = await import("qrcode");
        await qr.toCanvas(canvas, value, { width: 320, margin: 3 });
        if (value !== field.value) return;
        save.href = canvas.toDataURL();
        canvas.hidden = save.hidden = false;
        msg.textContent = "";
      } catch {
        msg.textContent = "내용을 줄여 다시 시도하세요.";
      }
    });
    box.append(field, make, msg, canvas, save);
    make.click();
    return true;
  }
  if (!currentMember()) {
    box.append(
      "로그인하면 계정에 저장하고 다른 기기에서 열 수 있습니다. ",
      btn("로그인", () => account()),
    );
    return true;
  }
  const ledger = mode === "ledger",
    contacts = mode === "contacts",
    calendar = ["calendar", "diary", "trip"].includes(mode),
    keep = mode === "keep";
  let date = iso(new Date());
  const tools = document.createElement("div"),
    view = document.createElement("div"),
    rows = document.createElement("div"),
    query = document.createElement("input");
  tools.className = "sbar";
  query.type = "search";
  query.placeholder = kinds[mode] + " 검색";
  query.setAttribute("aria-label", query.placeholder);
  tools.append(
    query,
    btn(
      "＋ " +
        (mode === "calendar" ? "일정" : keep ? "링크" : kinds[mode]) +
        " 추가",
      () => edit(),
    ),
  );
  box.append(tools, view, rows);
  let items: Item[] = [];
  async function load() {
    rows.textContent = "불러오는 중…";
    const { data, error } = await client
      .from("personal_items")
      .select("id,title,body,day,amount")
      .eq("kind", mode)
      .order("created_at", { ascending: false })
      .limit(1000);
    if (error) {
      rows.textContent = "목록을 불러오지 못했습니다.";
      return;
    }
    items = data;
    draw();
  }
  function edit(old?: Item) {
    const d = modal(kinds[mode] + (old ? " 수정" : " 추가"), "member");
    const f = document.createElement("form");
    f.className = "memberFields";
    f.innerHTML = `<label>${contacts ? "이름" : ledger ? "항목" : "제목"}<input name="label" required maxlength="120"></label>${ledger ? '<label>금액 (원) · 지출은 음수<input name="amount" type="number" min="-999999999999" max="999999999999" required></label>' : ""}${calendar || ledger ? '<label>날짜<input name="date" type="date" required></label>' : ""}<label>${contacts ? "전화번호 · 이메일 · 메모" : keep ? "웹 주소" : "내용"}<textarea rows="5" maxlength="8000"></textarea></label><button class="cloudPrimary">저장</button><output></output>`;
    const name = f.querySelector("input")!,
      body = f.querySelector("textarea")!,
      day = f.querySelector<HTMLInputElement>("[type=date]"),
      msg = f.querySelector("output")!,
      submit = f.querySelector("button")!;
    const amount = f.querySelector<HTMLInputElement>("[name=amount]");
    if (amount) amount.value = String(old?.amount ?? "");
    name.value = old?.title || "";
    body.value = old?.body || "";
    if (day) day.value = old?.day || date;
    f.onsubmit = async (e) => {
      e.preventDefault();
      const entry = {
        title: name.value.trim(),
        body: body.value.trim(),
        day: day?.value || null,
        ...(amount ? { amount: Number(amount.value) } : {}),
      };
      if (keep && !validLink(entry.body)) {
        msg.value = "https:// 로 시작하는 링크를 입력하세요.";
        return;
      }
      submit.disabled = true;
      const db = client.from("personal_items");
      const { error } = await (old
        ? db.update(entry).eq("id", old.id)
        : db.insert({ ...entry, kind: mode }));
      submit.disabled = false;
      if (error) {
        msg.value = "저장하지 못했습니다.";
        return;
      }
      if (entry.day) date = entry.day;
      query.value = "";
      d.close();
      load();
    };
    d.append(f);
    name.focus();
  }
  function validLink(s: string) {
    try {
      return new URL(s).protocol === "https:";
    } catch {
      return false;
    }
  }
  function draw() {
    view.replaceChildren();
    rows.replaceChildren();
    const matches = items.filter((x) =>
      (x.title + " " + x.body)
        .toLowerCase()
        .includes(query.value.toLowerCase()),
    );
    if (calendar) {
      const first = new Date(date.slice(0, 7) + "-01T12:00:00");
      const move = (offset: number) => {
        first.setMonth(first.getMonth() + offset);
        date = iso(first);
        draw();
      };
      const bar = document.createElement("div"),
        grid = document.createElement("div");
      bar.className = "sbar";
      grid.className = "monthOS";
      bar.append(
        btn("이전 달", () => move(-1)),
        date.slice(0, 7),
        btn("다음 달", () => move(1)),
        btn("오늘", () => {
          date = iso(new Date());
          draw();
        }),
      );
      for (const c of "일월화수목금토") {
        const h = document.createElement("b");
        h.textContent = c;
        grid.append(h);
      }
      for (let n = 1; n <= 31; n++) {
        const day = new Date(first);
        day.setDate(n);
        if (day.getMonth() !== first.getMonth()) break;
        const key = iso(day),
          b = btn(String(n), () => {
            date = key;
            draw();
          });
        if (n === 1) b.style.gridColumnStart = String(day.getDay() + 1);
        b.setAttribute("aria-pressed", String(date === key));
        if (matches.some((x) => x.day === key)) b.className = "scheduled";
        grid.append(b);
      }
      view.append(bar, grid, date + " 일정");
    }
    if (ledger) {
      const month = document.createElement("input");
      month.type = "month";
      month.value = date.slice(0, 7);
      month.setAttribute("aria-label", "조회 월");
      month.onchange = () => {
        if (month.value) {
          date = month.value + "-01";
          draw();
        }
      };
      const values = matches
        .filter((x) => x.day?.startsWith(month.value))
        .map((x) => x.amount || 0);
      const income = values.reduce((a, b) => a + Math.max(b, 0), 0),
        expense = values.reduce((a, b) => a - Math.min(b, 0), 0);
      view.append(
        month,
        " 수입 " +
          income.toLocaleString() +
          "원 · 지출 " +
          expense.toLocaleString() +
          "원 · 차액 " +
          (income - expense).toLocaleString() +
          "원 (검색 결과 기준 · 최근 1,000건)",
      );
    }
    for (const entry of matches.filter((x) =>
      ledger
        ? x.day?.startsWith(date.slice(0, 7))
        : !calendar || x.day === date,
    )) {
      const row = document.createElement("div");
      row.className = "item";
      const name = document.createElement("strong");
      name.textContent =
        entry.title +
        (ledger
          ? " · " + entry.day + " · " + entry.amount?.toLocaleString() + "원"
          : "");
      row.append(name);
      if (keep && validLink(entry.body)) {
        const a = document.createElement("a");
        a.href = entry.body;
        a.textContent = entry.body;
        a.target = "_blank";
        a.rel = "noreferrer";
        row.append(a);
      } else {
        const p = document.createElement("p");
        p.textContent = entry.body;
        row.append(p);
      }
      row.append(
        btn("수정", () => edit(entry)),
        btn("삭제", async () => {
          if (!confirm("삭제할까요?")) return;
          const { error } = await client
            .from("personal_items")
            .delete()
            .eq("id", entry.id);
          if (error) toast("삭제하지 못했습니다.");
          else load();
        }),
      );
      rows.append(row);
    }
    if (!rows.childElementCount) rows.textContent = "표시할 항목이 없습니다.";
  }
  query.oninput = draw;
  load();
  return true;
}
