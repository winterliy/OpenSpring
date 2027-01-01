import type { SupabaseClient } from "@supabase/supabase-js";
import { btn } from "./blocks";
import { esc } from "./wiki";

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
const actions: Record<string, string> = {
  close: "게시글 마감",
  reopen: "게시글 다시 열기",
  notice: "공지 변경",
  pause: "편집 일시 중지",
  resume: "편집 재개",
  lock: "문서 보호",
  unlock: "보호 해제",
  block: "편집 차단",
  unblock: "차단 해제",
};

export function manage(
  main: HTMLElement,
  client: SupabaseClient,
  titles: string[],
  login: () => void,
) {
  document.title = "사이트 관리 · OpenSpring";
  const box = document.createElement("div");
  box.className = "studio desk adminDesk";
  main.replaceChildren(box);
  box.innerHTML = "<h1>사이트 관리</h1><p>관리자 권한을 확인하고 있습니다.</p>";
  let busy = false;
  async function request(op = "overview", item = "") {
    if (busy || !box.isConnected) return;
    if (
      op !== "overview" &&
      !confirm(actions[op] + "을(를) 적용할까요?\n" + item)
    )
      return;
    busy = true;
    const { data, error } = await client
      .rpc("wiki_admin", { op, item })
      .abortSignal(AbortSignal.timeout(12000));
    busy = false;
    if (!box.isConnected) return;
    if (error) {
      box.innerHTML =
        "<h1>사이트 관리</h1><p>관리 권한을 확인할 수 없습니다. 소셜 계정과 연결하지 않은 관리자 전용 이메일·비밀번호로 로그인하세요.</p>";
      box.append(
        btn("계정 확인", login),
        btn("다시 확인", () => request()),
      );
      return;
    }
    paint(data);
  }
  function paint(state: State) {
    const { policy, locked, editors, events } = state;
    box.innerHTML = `<div class="sbar"><h1>사이트 관리</h1><strong>${policy.paused ? "회원 편집 중지됨" : "회원 편집 허용 중"}</strong></div>
 <div class="adminGrid">
 <section><h2>사이트 공지</h2><textarea aria-label="사이트 공지" maxlength="300" placeholder="공지를 비우고 저장하면 게시를 종료합니다."></textarea></section>
 <section><h2>편집 권한</h2><p>편집을 중지해도 누구나 문서를 열람할 수 있고 관리자는 수정할 수 있습니다.</p></section>
 <section><h2>문서 보호 · ${locked.length}</h2><select aria-label="보호할 문서"></select></section>
 <section><h2>회원 편집 관리</h2><p>편집 이력이 있는 일반 회원만 표시됩니다.</p><select aria-label="편집자 필명"></select></section></div>
 <section><h2>관리 이력</h2><small>최근 50건 · 관리자 식별자 앞 8자리</small>
 ${events.map((e) => '<div class="item"><strong>' + esc(actions[e.action] || e.action) + "</strong> " + esc(e.target) + "<small>" + esc(new Date(e.created_at).toLocaleString("ko-KR")) + " · " + esc(e.actor.slice(0, 8)) + "</small></div>").join("") || "<p>기록이 없습니다.</p>"}</section>`;
    const [notice, editing, docs, people] = box.querySelectorAll("section");
    const text = notice.querySelector("textarea")!;
    text.value = policy.notice;
    notice.append(btn("공지 저장", () => request("notice", text.value)));
    const op = policy.paused ? "resume" : "pause";
    editing.append(btn(actions[op], () => request(op)));
    function toggle(
      panel: HTMLElement,
      options: string[],
      active: string[],
      on: string,
      off: string,
    ) {
      const select = panel.querySelector("select")!;
      if (!options.length) {
        select.remove();
        panel.append("대상이 없습니다.");
        return;
      }
      for (const t of options)
        select.append(new Option((active.includes(t) ? "● " : "") + t, t));
      const action = () => (active.includes(select.value) ? off : on);
      const b = btn(actions[action()], () => request(action(), select.value));
      select.onchange = () => (b.textContent = actions[action()]);
      panel.append(b);
    }
    toggle(docs, titles, locked, "lock", "unlock");
    toggle(
      people,
      editors.map((e) => e.alias),
      editors.filter((e) => e.blocked).map((e) => e.alias),
      "block",
      "unblock",
    );
  }
  void request();
}
