import { brand } from "./catalog";
import { createElement, Plus } from "lucide";
import { client, currentMember, account } from "./cloud";
import { community } from "./forum";
import { esc } from "./wiki";
import { btn, toast, modal } from "./blocks";
import "./spaces.css";

export type Room = {
  id: string;
  kind: "cafe" | "blog";
  title: string;
  description: string;
  creator: string;
  created_at: string;
};
type Post = {
  id: string;
  space_id: string;
  author: string;
  subject: string;
  body: string;
  created_at: string;
};
const date = (s?: string) =>
  s ? new Date(s).toLocaleDateString("ko-KR", { dateStyle: "medium" }) : "";
const tones = [
  "#08764c",
  "#2563c9",
  "#7346f3",
  "#b4472b",
  "#0f7280",
  "#8a5a00",
];
export function avatar(name: string, kind: string) {
  const seed = [...name].reduce((n, c) => n + c.codePointAt(0)!, 0);
  return `<i class="avatar ${kind}" aria-hidden="true" style="background:${tones[seed % tones.length]}">${esc([...name][0]?.toUpperCase() || "?")}</i>`;
}
export const spaceTabs = (now: string) =>
  '<nav class="spaceTabs" aria-label="내 공간">' +
  [
    ["account", "내 계정"],
    ["cafe", brand.cafe],
    ["blog", brand.blog],
  ]
    .map(
      ([key, name]) =>
        `<a href="#${key}"${key === now ? ' aria-current="page"' : ""}>${name}</a>`,
    )
    .join("") +
  "</nav>";

export async function spaces(
  main: HTMLElement,
  mode: "cafe" | "blog",
  id: string,
) {
  const user = currentMember(),
    blog = mode === "blog",
    name = blog ? "연재 공간" : "모임";
  document.title = brand[mode] + " · OpenSpring";
  const page = document.createElement("div");
  page.className = "studio spacePage " + mode;
  page.innerHTML =
    spaceTabs(mode) + '<p class="spaceEmpty" role="status">불러오는 중…</p>';
  main.replaceChildren(page);
  const message = (text: string, ...actions: HTMLElement[]) => {
    page.innerHTML =
      spaceTabs(mode) + '<p class="spaceEmpty">' + esc(text) + "</p>";
    page.lastElementChild!.append(document.createElement("br"), ...actions);
  };
  const query = client
    .from("community_spaces")
    .select("*")
    .eq("kind", mode)
    .order("created_at", { ascending: false });
  if (id) query.eq("id", id);
  const [rooms, alias, subs] = await Promise.all([
    query,
    user ? client.rpc("member_alias") : { data: null, error: null },
    user
      ? client.from("space_members").select("space_id")
      : { data: [], error: null },
  ]);
  if (!page.isConnected) return;
  const all = btn(name + " 목록 보기", () => (location.hash = mode));
  // 22P02: 주소의 id가 올바른 형식이 아님
  if (id && (rooms.error?.code === "22P02" || rooms.data?.length === 0))
    return message(
      "없는 " + name + "입니다. 주소를 확인하거나 목록에서 찾아보세요.",
      all,
    );
  if (rooms.error || subs.error || alias.error)
    return message(
      name + " 정보를 불러오지 못했습니다.",
      btn("다시 시도", () => void spaces(main, mode, id)),
    );
  const joined = new Set(subs.data?.map((s) => s.space_id)),
    list = rooms.data as Room[];
  const status = (r: Room) =>
    alias.data && r.creator === alias.data
      ? "운영 중"
      : joined.has(r.id)
        ? blog
          ? "구독 중"
          : "가입 중"
        : "";
  page.innerHTML = spaceTabs(mode);
  if (id) room(list[0]);
  else home();

  function room(r: Room) {
    const own = status(r) === "운영 중",
      member = joined.has(r.id);
    document.title = r.title + " · OpenSpring";
    page.insertAdjacentHTML(
      "beforeend",
      `<div class="roomHead">${avatar(r.title, mode)}<div><h1>${esc(r.title)}</h1><p>${esc(r.description || "소개가 아직 없습니다.")}</p><small>운영자 ${esc(r.creator)}${r.created_at ? " · " + esc(date(r.created_at)) + " 개설" : ""}</small></div></div>`,
    );
    const head = page.querySelector(".roomHead")!;
    const change = async (leave: boolean) => {
      const table = client.from("space_members");
      const { error } = await (leave
        ? table.delete().eq("space_id", id)
        : table.insert({ space_id: id }));
      if (error) {
        toast("변경하지 못했습니다. 잠시 후 다시 시도하세요.");
        return;
      }
      if (!location.hash.startsWith("#" + mode + "/" + id)) return;
      void spaces(main, mode, id);
      if (leave)
        toast(
          blog ? "구독을 취소했습니다." : "모임에서 탈퇴했습니다.",
          () => void change(false),
        );
      else toast(blog ? "구독했습니다." : "모임에 가입했습니다.");
    };
    if (own) head.insertAdjacentHTML("beforeend", "<mark>운영 중</mark>");
    else {
      const b = btn(
        blog
          ? member
            ? "구독 취소"
            : "구독하기"
          : member
            ? "탈퇴하기"
            : "가입하기",
        async () => {
          if (!user) return account();
          b.disabled = true;
          await change(member);
          b.disabled = false;
        },
      );
      if (!member) b.className = "primary";
      head.append(b);
    }
    const write = own || (!blog && member);
    if (!write && !blog)
      page.insertAdjacentHTML(
        "beforeend",
        '<p class="roomHint">글은 누구나 읽을 수 있고, 쓰려면 모임에 가입해야 합니다.</p>',
      );
    const feed = document.createElement("div");
    page.append(feed);
    community(feed, mode, "", { id, write });
  }

  function home() {
    const create = btn("", () => (user ? make() : account()));
    create.className = "primary";
    create.innerHTML = createElement(Plus).outerHTML + name + " 만들기";
    page.insertAdjacentHTML(
      "beforeend",
      `<div class="spaceHead"><div><h1>${brand[mode]}</h1><p>${
        blog
          ? "회원들이 쓴 글을 읽고, 마음에 드는 연재 공간을 구독하세요."
          : "관심사가 같은 사람들과 함께 글을 쓰는 공개 커뮤니티입니다."
      }</p></div></div><div class="spaceGrid"><div class="directoryPane"><div class="spaceTools"></div><div class="rooms"></div></div><div class="feedPane"><h2>새 글</h2><div class="posts"><p class="spaceEmpty">불러오는 중…</p></div></div></div>`,
    );
    page.querySelector(".spaceHead")!.append(create);
    const tools = page.querySelector(".spaceTools")!,
      box = page.querySelector(".rooms")!,
      search = document.createElement("input");
    search.type = "search";
    search.placeholder = name + " 검색";
    search.setAttribute("aria-label", search.placeholder);
    tools.append(search);
    let only = false;
    const mine = list.filter(status).length;
    if (mine) {
      const pick = btn(`내 ${name} ${mine}`, () => {
        only = !only;
        pick.setAttribute("aria-pressed", String(only));
        draw();
      });
      pick.setAttribute("aria-pressed", "false");
      tools.append(pick);
    }
    const draw = () => {
      const q = search.value.trim().toLowerCase();
      box.innerHTML =
        list
          .filter(
            (r) =>
              (!only || status(r)) &&
              (r.title + " " + r.description).toLowerCase().includes(q),
          )
          .map((r) => {
            const s = status(r);
            return `<a class="roomRow" href="#${mode}/${r.id}">${avatar(r.title, mode)}<span><strong>${esc(r.title)}</strong><span>${esc(r.description || "소개가 아직 없습니다.")}</span><small>${esc(r.creator)}</small></span>${s ? "<mark>" + s + "</mark>" : ""}</a>`;
          })
          .join("") ||
        '<p class="spaceEmpty">' +
          (list.length
            ? "조건에 맞는 " + name + "가 없습니다."
            : "아직 " + name + "가 없습니다. 첫 번째로 만들어 보세요.") +
          "</p>";
    };
    search.oninput = draw;
    draw();
    void latest(page.querySelector(".posts")!);
  }
  async function latest(box: Element) {
    const { data, error } = await client
      .from("wiki_posts")
      .select("id,space_id,author,subject,body,created_at")
      .eq("category", mode)
      .is("parent", null)
      .order("created_at", { ascending: false })
      .limit(20);
    const titles = new Map(list.map((r) => [r.id, r.title]));
    box.innerHTML = error
      ? '<p class="spaceEmpty">새 글을 불러오지 못했습니다.</p>'
      : (data as Post[])
          .map(
            (p) =>
              `<a class="postRow" href="#thread/${p.id}"><small>${esc(titles.get(p.space_id) || name)}</small><strong>${esc(p.subject)}</strong><span>${esc(p.body.slice(0, 200))}</span><small>${esc(p.author)} · ${esc(date(p.created_at))}</small></a>`,
          )
          .join("") || '<p class="spaceEmpty">아직 올라온 글이 없습니다.</p>';
  }
  function make() {
    const dialog = modal(name + " 만들기", "member"),
      form = document.createElement("form");
    form.className = "memberFields";
    form.innerHTML = `<label>이름<input required minlength="2" maxlength="60"></label><label>소개<textarea rows="4" maxlength="300"></textarea></label><small>이름과 소개, 필명, 모든 글이 공개됩니다. 계정당 ${blog ? "연재 공간 1개" : "모임 5개"}까지 만들 수 있습니다.</small><button class="cloudPrimary">공개 개설</button><output role="status"></output>`;
    dialog.append(form);
    form.querySelector("input")!.focus();
    form.onsubmit = async (e) => {
      e.preventDefault();
      const submit = form.querySelector("button")!;
      submit.disabled = true;
      const { data, error } = await client
        .from("community_spaces")
        .insert({
          kind: mode,
          title: form.querySelector("input")!.value.trim(),
          description: form.querySelector("textarea")!.value.trim(),
        })
        .select("id")
        .single();
      submit.disabled = false;
      if (error) {
        form.querySelector("output")!.value =
          "만들지 못했습니다. 이름이 겹치는지, 개설 한도를 넘었는지, 이메일 인증을 마쳤는지 확인하세요.";
        return;
      }
      dialog.close();
      location.hash = mode + "/" + data.id;
    };
  }
}
