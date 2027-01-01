import {closureQueue} from "./modules/AC/review";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  createElement,
  FileLock,
  History,
  LayoutDashboard,
  Megaphone,
  RefreshCw,
  ShieldCheck,
  Users,
} from "lucide";
import { btn, modal, toast } from "./blocks";
import { esc, url } from "./wiki";
import "./admin.css";
import { operations } from "./modules/X/operations";
import { reports } from "./modules/X/reports";

type State = {
  policy: { notice: string; paused: boolean };
  locked: string[];
  editors: { alias: string; blocked: boolean }[];
  events: {
    actor: string;
    created_at: string;
    action: string;
    target: string;
  }[];
};
type Op =
  | "overview"
  | "notice"
  | "pause"
  | "resume"
  | "lock"
  | "unlock"
  | "block"
  | "unblock";
type View =
  | "home"
  | "notice"
  | "docs"
  | "people"
  | "log"
  | "closure"
  | "reports"
  | "groups"
  | "damage";

const actions: Record<string, string> = {
  group_save: "그룹 저장",
  group_delete: "그룹 삭제",
  report_claim: "신고 담당 배정",
  report_release: "신고 담당 해제",
  damage_restore: "훼손 복구",
  close: "게시글 마감",
  reopen: "게시글 다시 열기",
  notice: "공지 변경",
  pause: "편집 중지",
  resume: "편집 재개",
  report_resolved: "신고 처리",
  report_final: "이의신청 처리",
  lock: "문서 보호",
  unlock: "보호 해제",
  block: "편집 차단",
  unblock: "차단 해제",
};
// 여러 사람의 편집에 바로 영향을 주는 작업만 되묻는다
const warnings: Partial<Record<Op, string>> = {
  pause:
    "일반 회원이 모든 문서를 편집할 수 없게 됩니다. 열람과 관리자 편집은 계속됩니다.",
  resume: "일반 회원이 보호되지 않은 문서를 다시 편집할 수 있게 됩니다.",
  block: "이 회원은 차단을 풀 때까지 문서를 편집할 수 없습니다.",
  unblock: "이 회원이 다시 문서를 편집할 수 있게 됩니다.",
};
const views: [View, string, typeof History][] = [
  ["home", "운영 현황", LayoutDashboard],
  ["notice", "사이트 공지", Megaphone],
  ["docs", "문서 보호", FileLock],
  ["people", "회원 편집", Users],
  ["groups", "그룹 권한", Users],
  ["damage", "훼손 점검", History],
  ["closure", "탈퇴 처리", ShieldCheck],
  ["reports", "신고 처리", ShieldCheck],
  ["log", "관리 이력", History],
];
const icon = (i: typeof History) => createElement(i).outerHTML;
const day = (s: string) =>
  new Date(s).toLocaleDateString("ko-KR", {
    year: "numeric",
    month: "long",
    day: "numeric",
    weekday: "short",
  });
const time = (s: string) =>
  new Date(s).toLocaleTimeString("ko-KR", {
    hour: "2-digit",
    minute: "2-digit",
  });

function gate(main: HTMLElement, text: string, ...buttons: HTMLElement[]) {
  const box = document.createElement("div");
  box.className = "studio adminGate";
  box.innerHTML =
    icon(ShieldCheck) + "<h1>사이트 관리</h1><p>" + esc(text) + "</p>";
  box.append(...buttons);
  main.replaceChildren(box);
  return box;
}
export function adminLogin(main: HTMLElement, login: () => void) {
  document.title = "사이트 관리 · OpenSpring";
  const box = gate(
    main,
    "관리자 전용 이메일과 비밀번호로 로그인하세요.",
    btn("관리자 로그인", login),
  );
  box.insertAdjacentHTML(
    "beforeend",
    '<small>일반 회원 계정으로는 들어갈 수 없습니다.</small><a href="#">홈으로 돌아가기</a>',
  );
}

export function manage(
  main: HTMLElement,
  client: SupabaseClient,
  titles: string[],
  login: () => void,
) {
  document.title = "사이트 관리 · OpenSpring";
  const box = document.createElement("div");
  box.className = "studio adminDesk";
  box.innerHTML =
    '<p class="adminLoading" role="status">관리자 권한을 확인하고 있습니다.</p>';
  main.replaceChildren(box);

  let state: State | null = null,
    view: View = "home",
    busy = false,
    draft: string | null = null;
  const filters = { docs: "", people: "" };
  const only = { docs: false, people: false };

  async function request(op: Op = "overview", item = "") {
    if (busy || !box.isConnected) return false;
    busy = true;
    box.setAttribute("aria-busy", "true");
    const { data, error, status } = await client
      .rpc("wiki_admin", { op, item })
      .abortSignal(AbortSignal.timeout(12000));
    busy = false;
    box.removeAttribute("aria-busy");
    if (!box.isConnected) return false;
    if (!error) {
      state = data as State;
      return true;
    }
    if (status === 401 || status === 403) {
      gate(
        main,
        "관리 권한을 확인할 수 없습니다. 등록된 관리자 전용 이메일과 비밀번호로 로그인하세요.",
        btn("계정 확인", login),
        btn("다시 확인", () => manage(main, client, titles, login)),
      );
    } else if (!state) {
      gate(
        main,
        "서버에 연결하지 못했습니다. 잠시 후 다시 시도하세요.",
        btn("다시 시도", () => manage(main, client, titles, login)),
      );
    } else if (error.message.includes("UNKNOWN_TITLE"))
      toast("사이트에 게시된 적이 없는 문서는 보호할 수 없습니다.");
    else if (error.message.includes("UNKNOWN_OR_PROTECTED_EDITOR"))
      toast("없는 회원이거나 관리자 계정이라 바꿀 수 없습니다.");
    else
      toast("결과를 확인하지 못했습니다. 새로고침해 적용 여부를 확인하세요.");
    return false;
  }
  async function apply(op: Op, item = "", undo?: Op) {
    if (!(await request(op, item))) return;
    if (op === "notice") draft = null;
    paint();
    const label =
      op === "notice"
        ? item.trim()
          ? "공지를 게시했습니다."
          : "공지 게시를 끝냈습니다."
        : (item ? item + " · " : "") + actions[op] + " 완료";
    toast(label, undo && (() => void apply(undo, item)));
  }
  function change(op: Op, item = "") {
    if (busy) return;
    const warning = warnings[op];
    if (!warning) {
      const undo = { lock: "unlock", unlock: "lock" }[op as string] as Op;
      return void apply(op, item, undo);
    }
    const d = modal(actions[op], "adminConfirm");
    const text = document.createElement("p");
    text.textContent = (item ? item + "\n" : "") + warning;
    const row = document.createElement("div");
    const ok = btn(actions[op], () => {
      d.close();
      void apply(op, item);
    });
    ok.className = op === "pause" || op === "block" ? "danger" : "primary";
    row.append(
      btn("취소", () => d.close()),
      ok,
    );
    d.append(text, row);
    ok.focus();
  }

  function events(list: State["events"]) {
    let last = "";
    return (
      list
        .map((e) => {
          const date = day(e.created_at);
          const head = date === last ? "" : "<h3>" + esc(date) + "</h3>";
          last = date;
          return (
            head +
            '<div class="adminEvent"><time>' +
            esc(time(e.created_at)) +
            "</time><strong>" +
            esc(actions[e.action] || e.action) +
            "</strong><span>" +
            esc(e.target) +
            '</span><small title="관리자 식별자 앞 8자리">' +
            esc(e.actor.slice(0, 8)) +
            "</small></div>"
          );
        })
        .join("") ||
      '<p class="adminEmpty">아직 기록이 없습니다. 관리 작업을 하면 여기에 남습니다.</p>'
    );
  }
  function paint() {
    if (!state) return;
    const focus = (document.activeElement as HTMLElement | null)?.dataset.key;
    const counts: Partial<Record<View, number>> = {
      docs: state.locked.length,
      people: state.editors.filter((e) => e.blocked).length,
    };
    box.innerHTML =
      '<aside><h1>사이트 관리</h1><nav aria-label="관리 메뉴"></nav></aside><div class="adminView"></div>';
    const nav = box.querySelector("nav")!;
    for (const [key, name, i] of views) {
      const b = btn("", () => {
        if (view === key) return;
        view = key;
        paint();
      });
      b.dataset.key = "nav-" + key;
      b.innerHTML =
        icon(i) +
        "<span>" +
        name +
        "</span>" +
        (counts[key] ? "<em>" + counts[key] + "</em>" : "");
      if (key === view) b.setAttribute("aria-current", "page");
      nav.append(b);
    }
    const panel = box.querySelector<HTMLElement>(".adminView")!;
    const head = document.createElement("header");
    head.innerHTML = "<h2>" + views.find(([k]) => k === view)![1] + "</h2>";
    const reload = btn("", async () => {
      if (await request()) {
        paint();
        toast("최신 상태로 불러왔습니다.");
      }
    });
    reload.innerHTML = icon(RefreshCw) + "새로고침";
    reload.dataset.key = "reload";
    if (view === "home")
      head.append(
        btn("문서 운영", async () => {
          const { documents } = await import("./members");
          await documents(titles);
        }),
      );
    if (!["closure", "reports", "groups", "damage"].includes(view)) head.append(reload);
    panel.append(head);
    if (view === "groups" || view === "damage")
      operations(panel, client, view === "groups");
    else if (view === "closure") closureQueue(panel,client);
    else if (view === "reports") reports(panel, client, true);
    else if (view === "home") home(panel, state);
    else if (view === "notice") notice(panel, state);
    else if (view === "docs") docs(panel, state);
    else if (view === "people") people(panel, state);
    else
      panel.insertAdjacentHTML(
        "beforeend",
        "<p>최근 50건까지 표시합니다.</p>" + events(state.events),
      );
    if (focus)
      box
        .querySelector<HTMLElement>('[data-key="' + CSS.escape(focus) + '"]')
        ?.focus({ preventScroll: true });
    nav
      .querySelector("[aria-current]")!
      .scrollIntoView({ block: "nearest", inline: "nearest" });
  }
  function home(panel: HTMLElement, s: State) {
    const list = document.createElement("div");
    list.className = "adminStatus";
    const row = (
      title: string,
      text: string,
      control: HTMLElement,
      warn = false,
    ) => {
      const r = document.createElement("div");
      r.innerHTML =
        "<div><strong>" +
        esc(title) +
        "</strong><p" +
        (warn ? ' class="warn"' : "") +
        ">" +
        esc(text) +
        "</p></div>";
      r.append(control);
      list.append(r);
    };
    const go = (to: View, label: string) => {
      const b = btn(label, () => {
        view = to;
        paint();
        box.querySelector<HTMLElement>(`[data-key="nav-${to}"]`)?.focus();
      });
      return b;
    };
    const toggle = document.createElement("input");
    toggle.type = "checkbox";
    toggle.setAttribute("role", "switch");
    toggle.setAttribute("aria-label", "일반 회원의 문서 편집 허용");
    toggle.checked = !s.policy.paused;
    toggle.dataset.key = "editing";
    toggle.onclick = (e) => {
      e.preventDefault();
      change(s.policy.paused ? "resume" : "pause");
    };
    row(
      "일반 회원의 문서 편집",
      s.policy.paused
        ? "중지됨 · 관리자만 편집할 수 있습니다."
        : "허용 중 · 보호한 문서와 차단한 회원은 제외됩니다.",
      toggle,
      s.policy.paused,
    );
    const blocked = s.editors.filter((e) => e.blocked).length;
    row(
      "사이트 공지",
      s.policy.notice || "게시 중인 공지가 없습니다.",
      go("notice", s.policy.notice ? "공지 수정" : "공지 작성"),
    );
    row(
      "보호 중인 문서",
      s.locked.length
        ? s.locked.slice(0, 3).join(", ") +
            (s.locked.length > 3 ? " 외 " + (s.locked.length - 3) + "개" : "")
        : "보호 중인 문서가 없습니다.",
      go("docs", "문서 관리"),
    );
    row(
      "편집을 차단한 회원",
      blocked
        ? `편집 이력이 있는 회원 ${s.editors.length}명 중 ${blocked}명`
        : "차단한 회원이 없습니다.",
      go("people", "회원 관리"),
    );
    panel.append(list);
    const recent = document.createElement("header");
    recent.innerHTML = "<h2>최근 관리 이력</h2>";
    if (s.events.length > 5) recent.append(go("log", "전체 보기"));
    panel.append(recent);
    panel.insertAdjacentHTML("beforeend", events(s.events.slice(0, 5)));
  }
  function notice(panel: HTMLElement, s: State) {
    panel.insertAdjacentHTML(
      "beforeend",
      '<p>모든 페이지 위쪽에 표시됩니다. 방문자가 페이지를 옮기거나 새로고침하면 반영됩니다.</p><textarea aria-label="공지 내용" aria-describedby="noticeCount" maxlength="300" rows="4" placeholder="예: 1월 3일 새벽 2시에 점검이 있습니다."></textarea><small id="noticeCount"></small><h3>미리보기</h3><div class="cloudNotice"></div><div class="adminActions"></div>',
    );
    const text = panel.querySelector("textarea")!;
    const sample = panel.querySelector(".cloudNotice")!;
    text.value = draft ?? s.policy.notice;
    text.dataset.key = "notice";
    const save = btn("공지 게시", () => change("notice", text.value));
    save.className = "primary";
    save.dataset.key = "save";
    const update = () => {
      draft = text.value === s.policy.notice ? null : text.value;
      const now = text.value.trim();
      panel.querySelector("#noticeCount")!.textContent =
        text.value.length + " / 300자";
      sample.textContent = now || "공지가 표시되지 않습니다.";
      sample.classList.toggle("blank", !now);
      save.disabled = !now || now === s.policy.notice;
    };
    text.oninput = update;
    panel.querySelector(".adminActions")!.append(save);
    if (s.policy.notice)
      panel
        .querySelector(".adminActions")!
        .append(btn("게시 종료", () => change("notice", "")));
    update();
  }
  function table(
    panel: HTMLElement,
    kind: "docs" | "people",
    rows: { name: string; on: boolean; href?: string }[],
    words: { search: string; on: string; empty: string; ops: [Op, Op] },
  ) {
    const bar = document.createElement("div");
    bar.className = "adminTools";
    const search = document.createElement("input");
    search.type = "search";
    search.placeholder = words.search;
    search.setAttribute("aria-label", words.search);
    search.value = filters[kind];
    search.dataset.key = kind + "-search";
    const active = rows.filter((r) => r.on).length;
    const pick = btn(`${words.on} ${active}`, () => {
      only[kind] = !only[kind];
      draw();
    });
    pick.dataset.key = kind + "-only";
    bar.append(search, pick);
    const list = document.createElement("div");
    list.className = "adminList";
    panel.append(bar, list);
    const draw = () => {
      pick.setAttribute("aria-pressed", String(only[kind]));
      const q = filters[kind].trim().toLowerCase();
      const found = rows.filter(
        (r) => (!only[kind] || r.on) && r.name.toLowerCase().includes(q),
      );
      list.replaceChildren();
      if (!found.length)
        list.innerHTML =
          '<p class="adminEmpty">' +
          (rows.length
            ? "조건에 맞는 항목이 없습니다. 검색어나 필터를 바꿔 보세요."
            : words.empty) +
          "</p>";
      for (const r of found.slice(0, 100)) {
        const el = document.createElement("div");
        el.innerHTML =
          (r.href
            ? '<a href="' + r.href + '">' + esc(r.name) + "</a>"
            : "<span>" + esc(r.name) + "</span>") +
          (r.on
            ? (kind === "people" ? '<mark class="blocked">' : "<mark>") +
              words.on +
              "</mark>"
            : "");
        const op = words.ops[r.on ? 1 : 0];
        const b = btn(actions[op], () => change(op, r.name));
        b.setAttribute("aria-label", r.name + " " + actions[op]);
        b.dataset.key = kind + ":" + r.name;
        el.append(b);
        list.append(el);
      }
      if (found.length > 100)
        list.insertAdjacentHTML(
          "beforeend",
          `<p class="adminEmpty">${found.length}개 중 100개를 표시했습니다. 검색어로 좁혀 보세요.</p>`,
        );
    };
    search.oninput = () => {
      filters[kind] = search.value;
      draw();
    };
    draw();
  }
  function docs(panel: HTMLElement, s: State) {
    panel.insertAdjacentHTML(
      "beforeend",
      "<p>보호한 문서는 관리자만 편집할 수 있습니다. 열람은 제한하지 않습니다.</p>",
    );
    const locked = new Set(s.locked);
    const names = [...new Set([...s.locked, ...titles])];
    table(
      panel,
      "docs",
      names.map((name) => ({
        name,
        on: locked.has(name),
        href: "#w/" + url(name),
      })),
      {
        search: "문서 제목 검색",
        on: "보호 중",
        empty: "문서가 없습니다.",
        ops: ["lock", "unlock"],
      },
    );
  }
  function people(panel: HTMLElement, s: State) {
    panel.insertAdjacentHTML(
      "beforeend",
      "<p>문서를 한 번이라도 편집한 일반 회원이 최근 편집한 순서로 표시됩니다.</p>",
    );
    table(
      panel,
      "people",
      s.editors.map((e) => ({ name: e.alias, on: e.blocked })),
      {
        search: "회원 필명 검색",
        on: "차단 중",
        empty:
          "아직 문서를 편집한 회원이 없습니다. 첫 편집이 게시되면 여기에 나타납니다.",
        ops: ["block", "unblock"],
      },
    );
  }
  void request().then((ok) => ok && paint());
}
