import { securityPanel } from "./modules/AC/protection";
import { keepName } from "./catalog";
import {
  Bookmark,
  CalendarDays,
  createElement,
  FolderHeart,
  NotebookPen,
  PenLine,
  Star,
  UserRound,
  Bell,
} from "lucide";
import { btn, toast } from "./blocks";
import { account, client, currentMember, signOutLocal } from "./cloud";
import { openSettings } from "./settings";
import { avatar, type Room, spaceTabs } from "./spaces";
import { esc } from "./wiki";

const stored = (key: string) => {
  try {
    return JSON.parse(localStorage.getItem(key) || "[]").length as number;
  } catch {
    return 0;
  }
};
export async function accountPage(main: HTMLElement) {
  document.title = "내 계정 · OpenSpring";
  const user = currentMember();
  const page = document.createElement("div");
  main.replaceChildren(page);
  if (!user) {
    page.className = "studio adminGate";
    page.innerHTML =
      createElement(UserRound).outerHTML +
      "<h1>내 계정</h1><p>로그인하면 메모와 일정을 다른 기기에서도 열고, 문서 편집과 카페, 블로그에 참여할 수 있습니다.</p>";
    page.append(btn("로그인 또는 회원가입", () => account()));
    page.insertAdjacentHTML(
      "beforeend",
      '<a href="#cafe">카페 둘러보기</a><a href="#blog">블로그 둘러보기</a>',
    );
    return;
  }
  const email = user.email || "",
    name = email.split("@")[0] || "회원";
  page.className = "studio spacePage";
  page.innerHTML =
    spaceTabs("account") +
    `<div class="accountGrid"><aside>${avatar(name, "blog")}<h1>${esc(name)}</h1><p>${esc(email)}</p><div></div></aside><div>
 <h2>계정 정보</h2><dl><div><dt>로그인 이메일</dt><dd>${esc(email)} <mark>${user.email_confirmed_at ? "인증 완료" : "인증 대기"}</mark></dd></div>
 <div><dt>공개 필명</dt><dd><span data-alias>확인 중…</span></dd></div>
 <div><dt>가입일</dt><dd>${user.created_at ? esc(new Date(user.created_at).toLocaleDateString("ko-KR", { dateStyle: "long" })) : "-"}</dd></div></dl>
 <h2>보관함</h2><div class="shelf"></div>
 <h2>내 카페와 블로그</h2><div class="myRooms"><p class="spaceEmpty">불러오는 중…</p></div></div></div>`;
  const tools = page.querySelector("aside > div")!;
  tools.append(
    btn("공개 프로필", async () => {
      const { editProfile } = await import("./members");
      await editProfile();
    }),
    btn("설정", openSettings),
    btn("로그아웃", async () => {
      if ((await signOutLocal()).error)
        toast("로그아웃에 실패했습니다.");
      else location.hash = "";
    }),
  );
  const drafts = Object.keys(localStorage).filter((k) =>
    k.startsWith("draft:"),
  ).length;
  const shelf = page.querySelector(".shelf")!;
  const group = (
    label: string,
    rows: [string, string, typeof Star, string][],
  ) =>
    "<div><h3>" +
    label +
    "</h3>" +
    rows
      .map(
        ([key, title, icon, count]) =>
          `<a href="#${key}">${createElement(icon).outerHTML}<span>${title}</span><b data-count="${key}">${count}</b></a>`,
      )
      .join("") +
    "</div>";
  shelf.innerHTML =
    group("계정에 저장", [
      ["memo", "메모", NotebookPen, ""],
      ["calendar", "캘린더", CalendarDays, ""],
      ["keep", keepName, Bookmark, ""],
    ]) +
    group("이 기기에 저장", [
      ["stars", "즐겨찾기", Star, String(stored("stars"))],
      ["watch", "문서 구독", Bell, String(stored("springWatch"))],
      ["space", "작업공간", FolderHeart, ""],
      ["writer", "작성 중인 초안", PenLine, String(drafts)],
    ]);

  // Admin authorization stays in the admin route and server RPC. Do not
  // download editor lists and audit records just to display a navigation link.
  tools.insertAdjacentHTML(
    "beforeend",
    '<a href="#admin">사이트 관리 · 관리자 전용</a>',
  );
  securityPanel(page, user, client, toast);

  const active = () => page.isConnected && currentMember()?.id === user.id;
  const list = page.querySelector(".myRooms")!,
    pen = page.querySelector("[data-alias]")!;
  const counts = { memo: 0, calendar: 0, keep: 0 };
  async function totals() {
    const result = { ...counts };
    for (let start = 0; ;) {
      const { data, error, count } = await client
        .from("personal_items")
        .select("kind", { count: "exact" })
        .order("id")
        .range(start, start + 999);
      if (!active()) return;
      if (error || !data) throw Error();
      for (const row of data) {
        if (
          row.kind === "memo" ||
          row.kind === "calendar" ||
          row.kind === "keep"
        )
          result[row.kind as keyof typeof result]++;
      }
      start += data.length;
      if (count != null ? start >= count : data.length < 1000) break;
      if (!data.length) throw Error();
    }
    for (const [kind, total] of Object.entries(result))
      page.querySelector(`[data-count="${kind}"]`)!.textContent = String(total);
  }
  async function showTotals() {
    try {
      await totals();
    } catch {
      if (!active()) return;
      shelf.append(
        btn("보관함 수 다시 조회", () => {
          shelf.lastElementChild?.remove();
          void showTotals();
        }),
      );
    }
  }
  void showTotals();

  // Retain successful inputs only for this render, including during a retry.
  let alias: string | null | undefined;
  let subscriptions: string[] | undefined;
  async function loadAlias() {
    if (alias !== undefined) return;
    const { data, error } = await client.rpc("member_alias");
    if (error) throw Error();
    alias = data || null;
    if (!active()) return;
    pen.textContent = alias || "첫 글이나 문서를 올리면 자동으로 정해집니다.";
    if (alias) {
      const link = document.createElement("a");
      link.href = "#member/" + encodeURIComponent(alias);
      link.textContent = "기여 내역";
      pen.after(" · ", link);
    }
  }
  async function loadSubscriptions() {
    if (subscriptions) return;
    const ids: string[] = [];
    for (;;) {
      const { data, error, count } = await client
        .from("space_members")
        .select("space_id", { count: "exact" })
        .order("space_id")
        .range(ids.length, ids.length + 999);
      if (!active()) return;
      if (error || !data) throw Error();
      ids.push(...data.map((s) => s.space_id));
      if (count != null ? ids.length >= count : data.length < 1000) break;
      if (!data.length) throw Error();
    }
    subscriptions = ids;
  }
  async function showRooms() {
    if (!active()) return;
    list.innerHTML = '<p class="spaceEmpty">불러오는 중…</p>';
    try {
      const results = await Promise.allSettled([
        loadAlias(),
        loadSubscriptions(),
      ]);
      if (!active()) return;
      if (results.some((x) => x.status === "rejected") || !subscriptions)
        throw Error();
      const joined = new Set(subscriptions);
      const rooms: Pick<
        Room,
        "id" | "kind" | "creator" | "title" | "created_at"
      >[] = [];
      // Keep URLs bounded. Only identifiers from the database enter the filter.
      for (
        let offset = 0;
        offset < subscriptions.length || (offset === 0 && alias);
        offset += 40
      ) {
        const ids = subscriptions.slice(offset, offset + 40);
        const owner = offset === 0 && alias;
        if (ids.some((id) => !/^[a-z0-9-]+$/i.test(id))) throw Error();
        const query = client
          .from("community_spaces")
          .select("id,kind,creator,title,created_at");
        if (owner && ids.length) {
          const literal = JSON.stringify(owner);
          query.or(`creator.eq.${literal},id.in.(${ids.join(",")})`);
        } else if (owner) query.eq("creator", owner);
        else query.in("id", ids);
        const { data, error } = await query.order("created_at", {
          ascending: false,
        });
        if (!active()) return;
        if (error || !data) throw Error();
        rooms.push(...data);
      }
      list.innerHTML =
        [...new Map(rooms.map((r) => [r.id, r])).values()]
          .filter((r) => r.creator === alias || joined.has(r.id))
          .sort((a, b) =>
            (b.created_at || "").localeCompare(a.created_at || ""),
          )
          .map(
            (r) =>
              `<a class="roomRow" href="#${r.kind}/${r.id}">${avatar(r.title, r.kind)}<span><strong>${esc(r.title)}</strong><small>${r.kind === "blog" ? "블로그" : "카페"}</small></span><mark>${r.creator === alias ? "운영 중" : r.kind === "blog" ? "구독 중" : "가입 중"}</mark></a>`,
          )
          .join("") ||
        '<p class="spaceEmpty">아직 참여한 공간이 없습니다. <a href="#cafe">카페 찾기</a> <a href="#blog">블로그 찾기</a></p>';
    } catch {
      if (!active()) return;
      if (alias === undefined) pen.textContent = "불러오지 못했습니다.";
      list.innerHTML = '<p class="spaceEmpty">목록을 불러오지 못했습니다.</p>';
      list.append(btn("다시 시도", () => void showRooms()));
    }
  }
  await showRooms();
}
