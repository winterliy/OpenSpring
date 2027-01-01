import { openSettings } from "./settings";
import { client, currentMember, account } from "./cloud";
import { community } from "./forum";
import { esc } from "./wiki";
import { btn, toast, modal } from "./blocks";

export async function spaces(main: HTMLElement, mode: string, id: string) {
  const user = currentMember(),
    personal = mode === "account",
    blog = mode === "blog",
    name = personal ? "내 계정" : blog ? "블로그" : "카페";
  document.title = name + " · OpenSpring";
  const page = document.createElement("section");
  page.className = "studio accountPage";
  main.replaceChildren(page);
  page.innerHTML = `<nav class="sbar"><a href="#account">내 계정</a><a href="#cafe">카페</a><a href="#blog">블로그</a></nav><h1>${name}</h1>`;
  if (personal) {
    if (!user) {
      page.append(btn("로그인", () => account()));
      return;
    }
    page.insertAdjacentHTML(
      "beforeend",
      `<div class="item"><strong>${esc(user.email || "")}</strong><p>이메일 계정 · ${user.email_confirmed_at ? "인증 완료" : "인증 대기"} · ${new Date(user.created_at).toLocaleDateString("ko-KR")} 가입</p><nav class="sbar"><a href="#space">내 작업공간</a><a href="#memo">메모</a><a href="#calendar">캘린더</a><a href="#keep">Keep</a><a href="#watch">문서 구독</a></nav></div>`,
    );
    const nav = page.querySelector(".item nav")!;
    nav.append(
      btn("설정", openSettings),
      btn("로그아웃", async () => {
        if ((await client.auth.signOut({ scope: "local" })).error)
          toast("로그아웃에 실패했습니다.");
        else location.hash = "";
      }),
    );
    client.rpc("wiki_admin", { op: "overview", item: "" }).then(({ error }) => {
      if (!error)
        nav.insertAdjacentHTML("beforeend", '<a href="#admin">사이트 관리</a>');
    });
    page.insertAdjacentHTML(
      "beforeend",
      "<h2>운영 · 가입 · 구독 중인 공간</h2>",
    );
    id = "";
  }
  const query = client
    .from("community_spaces")
    .select("*")
    .order("created_at", { ascending: false });
  if (!personal) query.eq("kind", mode);
  if (id) query.eq("id", id);
  const [rooms, alias, subs] = await Promise.all([
    query,
    user ? client.rpc("member_alias") : { data: null, error: null },
    user
      ? client.from("space_members").select("space_id")
      : { data: [], error: null },
  ]);
  if (rooms.error || subs.error || alias.error) {
    page.append("공간을 불러오지 못했습니다.");
    return;
  }
  const joined = new Set(subs.data?.map((s) => s.space_id));
  if (id) {
    const room = rooms.data[0];
    if (!room) {
      page.append("공간을 찾지 못했습니다.");
      return;
    }
    const own = room.creator === alias.data,
      member = joined.has(id);
    page.querySelector("h1")!.textContent = room.title;
    page.insertAdjacentHTML(
      "beforeend",
      `<p>${esc(room.description)}</p><small>운영자 · ${esc(room.creator)}</small> `,
    );
    if (!own)
      page.append(
        btn(
          blog
            ? member
              ? "구독 취소"
              : "구독하기"
            : member
              ? "탈퇴하기"
              : "가입하기",
          async () => {
            if (!user) return account();
            const table = client.from("space_members");
            const { error } = await (member
              ? table.delete().eq("space_id", id)
              : table.insert({ space_id: id }));
            if (error) toast("변경하지 못했습니다.");
            else if (page.isConnected) spaces(main, mode, id);
          },
        ),
      );
    const feed = document.createElement("div");
    page.append(feed);
    community(feed, mode, "", { id, write: own || (!blog && member) });
    return;
  }
  const list = document.createElement("div"),
    search = document.createElement("input");
  search.type = "search";
  search.placeholder = name + " 검색";
  if (!personal) {
    page.insertAdjacentHTML(
      "beforeend",
      blog
        ? "<p>관심 있는 블로그를 구독하고 댓글로 대화하세요.</p>"
        : "<p>관심사가 같은 사람들과 함께 글을 쓰는 공개 커뮤니티입니다.</p>",
    );
    page.append(
      search,
      btn(name + " 만들기", () => {
        if (!user) return account();
        const dialog = modal(name + " 만들기", "member"),
          form = document.createElement("form");
        form.className = "memberFields";
        form.innerHTML = `<label>이름<input required minlength="2" maxlength="60"></label><label>소개<textarea maxlength="300"></textarea></label><small>이름과 소개, 필명, 모든 글이 공개됩니다. 계정당 ${blog ? "블로그 1개" : "카페 5개"}까지 만들 수 있습니다.</small><button class="cloudPrimary">공개 개설</button><output></output>`;
        dialog.append(form);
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
              "이름 중복, 개설 한도와 계정 인증 상태를 확인하세요.";
            return;
          }
          dialog.close();
          location.hash = mode + "/" + data.id;
        };
      }),
    );
  }
  page.append(list);
  const draw = () => {
    list.innerHTML =
      rooms.data
        .map((r) => {
          const status =
            r.creator === alias.data
              ? "운영 중"
              : joined.has(r.id)
                ? r.kind === "blog"
                  ? "구독 중"
                  : "가입 중"
                : "";
          if (
            (personal && !status) ||
            !(r.title + " " + r.description)
              .toLowerCase()
              .includes(search.value.toLowerCase())
          )
            return "";
          return `<div class="item"><small>${r.kind === "blog" ? "블로그" : "카페"} · ${esc(r.creator)} ${status}</small><h3><a href="#${r.kind}/${r.id}">${esc(r.title)}</a></h3>${esc(r.description)}</div>`;
        })
        .join("") || "<p>표시할 공간이 없습니다.</p>";
  };
  search.oninput = draw;
  draw();
}
