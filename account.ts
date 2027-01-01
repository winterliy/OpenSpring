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
import { account, client, currentMember } from "./cloud";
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
 <div><dt>공개 필명</dt><dd data-alias>확인 중…</dd></div>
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
      if ((await client.auth.signOut({ scope: "local" })).error)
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

  client.rpc("wiki_admin", { op: "overview", item: "" }).then(({ error }) => {
    if (!error)
      tools.insertAdjacentHTML("beforeend", '<a href="#admin">사이트 관리</a>');
  });
  client
    .from("personal_items")
    .select("kind")
    .limit(1000)
    .then(({ data }) => {
      for (const kind of data ? ["memo", "calendar", "keep"] : [])
        page.querySelector(`[data-count="${kind}"]`)!.textContent = String(
          data!.filter((x) => x.kind === kind).length,
        );
    });
  const list = page.querySelector(".myRooms")!,
    pen = page.querySelector("[data-alias]")!;
  const [rooms, alias, subs] = await Promise.all([
    client
      .from("community_spaces")
      .select("*")
      .order("created_at", { ascending: false }),
    client.rpc("member_alias"),
    client.from("space_members").select("space_id"),
  ]);
  pen.textContent = alias.error
    ? "불러오지 못했습니다."
    : alias.data || "첫 글이나 문서를 올리면 자동으로 정해집니다.";
  if (alias.data) {
    const link = document.createElement("a");
    link.href = "#member/" + encodeURIComponent(alias.data);
    link.textContent = " · 기여 내역";
    pen.after(link);
  }
  if (rooms.error || alias.error || subs.error) {
    list.innerHTML = '<p class="spaceEmpty">목록을 불러오지 못했습니다.</p>';
    list.append(btn("다시 시도", () => void accountPage(main)));
    return;
  }
  const joined = new Set(subs.data.map((s) => s.space_id));
  list.innerHTML =
    (rooms.data as Room[])
      .filter((r) => r.creator === alias.data || joined.has(r.id))
      .map(
        (r) =>
          `<a class="roomRow" href="#${r.kind}/${r.id}">${avatar(r.title, r.kind)}<span><strong>${esc(r.title)}</strong><small>${r.kind === "blog" ? "블로그" : "카페"}</small></span><mark>${r.creator === alias.data ? "운영 중" : r.kind === "blog" ? "구독 중" : "가입 중"}</mark></a>`,
      )
      .join("") ||
    '<p class="spaceEmpty">아직 참여한 공간이 없습니다. <a href="#cafe">카페 찾기</a> <a href="#blog">블로그 찾기</a></p>';
}
