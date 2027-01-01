import { reports } from "./modules/X/reports";
import { client, account, currentMember } from "./cloud";
import { btn, toast } from "./blocks";
import { esc } from "./wiki";
let supportFlagMissing = false;
type Reply = {
  author: string;
  created_at: string;
  body: string;
  support_staff?: boolean;
};
function official(row: Reply) {
  return row.support_staff === true;
}
async function loadReplies(id: string, help: boolean) {
  const read = (staff: boolean) =>
    client
      .from("wiki_posts")
      .select(
        staff
          ? "author,created_at,body,support_staff"
          : "author,created_at,body",
      )
      .eq("parent", id)
      .order("created_at")
      .overrideTypes<Reply[], { merge: false }>();
  const extended = help && !supportFlagMissing;
  const result = await read(extended);
  if (extended && ["42703", "PGRST204"].includes(result.error?.code || "")) {
    supportFlagMissing = true;
    return read(false);
  }
  return result;
}
const names: Record<string, string> = {
  blog: "블로그",
  cafe: "카페",
  talk: "토론",
  requests: "편집 요청",
  help: "고객센터",
};
const templates: Record<string, string> = {
  "오류 신고": "발생 위치\n\n재현 방법\n\n기대한 결과와 실제 결과",
  "문서 정정": "문서 주소\n\n수정할 부분과 근거",
  "기능 제안": "현재 불편한 점\n\n제안 내용",
  "이용 문의": "질문과 이미 시도한 방법",
};
type Post = {
  id: string;
  author: string;
  created_at: string;
  subject: string;
  body: string;
  closed: boolean;
  category: string;
};
const stamp = (p: Pick<Post, "author" | "created_at">) =>
  esc(p.author) + " · " + esc(new Date(p.created_at).toLocaleString("ko-KR"));
export const forumTabs = (now: string) =>
  '<nav class="spaceTabs" aria-label="토론과 문의">' +
  [
    ["talk", "최근 토론"],
    ["requests", "편집 요청"],
    ["support", "공개 문의"],
    ["help", "고객센터"],
  ]
    .map(
      ([key, name]) =>
        `<a href="#${key}"${key === now ? ' aria-current="page"' : ""}>${name}</a>`,
    )
    .join("") +
  "</nav>";
export function community(
  host: HTMLElement,
  mode: string,
  q: string,
  room?: { id: string; write: boolean; topicsSource?: "space_topics" | "wiki_posts" },
) {
  const box = document.createElement("section");
  box.className = room ? "studio forum" : "studio forum spacePage";
  host.replaceChildren(box);
  const category =
    mode === "support" ? "help" : mode === "thread" ? "talk" : mode;
  if (!room) box.innerHTML = forumTabs(mode === "thread" ? "talk" : mode);
  const pane = document.createElement("div");
  box.append(pane);
  if (mode === "support" && currentMember()) reports(box, client);
  const fail = () =>
    (pane.textContent = "글을 불러올 수 없습니다. 잠시 후 다시 시도하세요.");
  function compose(parent?: Post) {
    const draft = parent
      ? "reply:" + parent.id
      : "topic:" + category + ":" + (room?.id || q);
    const cached = JSON.parse(sessionStorage.getItem(draft) || "null");
    const form = document.createElement("form");
    form.className = "memberFields";
    form.innerHTML = `<h2>${parent ? "답글" : names[category] + " 작성"}</h2>
 ${parent ? "" : '<label>제목<input required maxlength="150"></label>'}
 <label>내용<textarea required maxlength="6000" rows="6"></textarea></label>
 <small>글과 회원 필명은 누구나 볼 수 있습니다. 개인정보와 비밀번호를 적지 마세요.</small>
 <div class="sbar"><button class="cloudPrimary">공개 등록</button><output role="status"></output></div>`;
    const title = form.querySelector("input"),
      text = form.querySelector("textarea")!,
      msg = form.querySelector("output")!,
      save = form.querySelector("button")!;
    if (title) title.value = cached?.subject ?? (q ? "[" + q + "] " : "");
    text.value =
      cached?.body ??
      (category === "help" && !parent && Object.hasOwn(templates, q)
        ? templates[q]
        : "");
    const fields = () => ({ body: text.value, subject: title?.value || "" });
    form.oninput = () =>
      sessionStorage.setItem(draft, JSON.stringify(fields()));
    form.onsubmit = async (e) => {
      e.preventDefault();
      if (!currentMember()) {
        account();
        return;
      }
      if (!text.value.trim() || (title && !title.value.trim())) {
        msg.value = "빈 항목을 입력하세요.";
        return;
      }
      if (save.disabled) return;
      save.disabled = true;
      const { data, error } = await client
        .from("wiki_posts")
        .insert({
          ...fields(),
          space_id: room?.id || null,
          category: parent?.category || category,
          parent: parent?.id || null,
        })
        .select("id")
        .single();
      save.disabled = false;
      if (error) {
        msg.value = error.message.includes("JOIN_FIRST")
          ? "카페 가입 후 작성할 수 있습니다."
          : error.message.includes("SLOW_DOWN")
            ? "5초 후 다시 등록하세요."
            : error.message.includes("CLOSED")
              ? "종료된 글입니다."
              : "등록할 수 없습니다. 로그인과 작성 권한을 확인하세요.";
        return;
      }
      sessionStorage.removeItem(draft);
      if (parent) open(parent.id);
      else location.hash = "thread/" + data.id;
    };
    return form;
  }
  async function open(id: string) {
    if (!/^[a-f\d-]{36}$/i.test(id)) {
      fail();
      return;
    }
    const { data: topic, error } = await client
      .from("wiki_posts")
      .select("id,category,space_id,closed,subject,body,author,created_at")
      .eq("id", id)
      .is("parent", null)
      .single();
    if (error) {
      fail();
      return;
    }
    if (!pane.isConnected) return;
    const { data: comments } = await loadReplies(id, topic.category === "help");
    if (!comments) {
      fail();
      return;
    }
    pane.innerHTML =
      "<small>" +
      names[topic.category] +
      " · " +
      (topic.closed ? "종료" : "진행 중") +
      "</small><h1>" +
      esc(topic.subject) +
      "</h1>";
    if (topic.space_id)
      pane.insertAdjacentHTML(
        "afterbegin",
        '<a href="#' +
          topic.category +
          "/" +
          topic.space_id +
          '">← ' +
          names[topic.category] +
          " 글 목록</a> · ",
      );
    if (topic.category === "help") {
      const status = document.createElement("p");
      const staff = comments.filter(official).length;
      const count = comments.filter(
        (c) => !official(c) && c.author !== topic.author,
      ).length;
      status.textContent =
        (topic.closed
          ? "접수 종료"
          : staff
            ? "운영진 답변 " + staff + "건"
            : count
              ? "회원 답변 " + count + "건"
              : "답변 대기") +
        " · 공개 문의입니다. 회원 답변은 공식 안내와 다를 수 있습니다.";
      const back = document.createElement("a");
      back.href = "#support";
      back.textContent = "공개 문의 목록";
      pane.prepend(back);
      pane.append(status);
      const tabs = box.querySelector(".spaceTabs");
      if (tabs) tabs.outerHTML = forumTabs("support");
    }
    for (const p of [topic, ...comments]) {
      const row = document.createElement("div");
      row.className = "item";
      row.innerHTML =
        "<small>" +
        (topic.category === "help"
          ? p === topic
            ? "문의 · "
            : official(p)
              ? "운영진 공식 답변 · "
              : p.author === topic.author
                ? "작성자 추가 설명 · "
                : "회원 답변 · "
          : "") +
        stamp(p) +
        "</small><p>" +
        esc(p.body) +
        "</p>";
      pane.append(row);
    }
    if (!topic.closed) {
      const reply = compose(topic);
      if (topic.category === "help")
        reply.querySelector("h2")!.textContent = "공개 답변 작성";
      pane.append(reply);
    }
    if (currentMember()) {
      const check = await client.rpc("wiki_admin", {
        op: "overview",
        item: "",
      });
      if (
        !check.error &&
        topic.category === "help" &&
        !topic.closed &&
        !supportFlagMissing
      ) {
        const heading = pane.querySelector("form h2");
        if (heading) heading.textContent = "운영진 공식 답변 작성";
      }
      if (!check.error)
        pane.append(
          btn(topic.closed ? "다시 열기" : "마감", async () => {
            const { error } = await client.rpc("topic_state", {
              topic: id,
              done: !topic.closed,
            });
            if (error) toast("관리 권한을 확인하세요.");
            else open(id);
          }),
        );
    }
  }
  if (mode === "thread") {
    open(q);
    return;
  }
  const head = document.createElement("div");
  head.className = "sbar";
  head.innerHTML = room
    ? "<h2>글 목록</h2>"
    : "<h1>" + (mode === "support" ? "공개 문의" : names[category]) + "</h1>";
  const search = document.createElement("input"),
    state = document.createElement("select"),
    list = document.createElement("div"),
    form = compose();
  search.type = "search";
  search.placeholder = "제목 검색";
  search.setAttribute("aria-label", "토론 검색");
  search.value = category === "help" ? "" : q;
  state.setAttribute("aria-label", "진행 상태");
  state.innerHTML =
    '<option value="">전체</option><option value="open">열림</option><option value="closed">닫힘</option>';
  form.hidden = !(
    (q && category === "help") ||
    sessionStorage.getItem("topic:" + category + ":" + (room?.id || q))
  );
  head.append(
    search,
    state,
    btn("글쓰기", () => {
      form.hidden = false;
      form.querySelector("input")?.focus();
    }),
  );
  if (room && !room.write) {
    head.querySelector("button")?.remove();
    form.hidden = true;
  }
  pane.append(head, form, list);
  list.textContent = "불러오는 중…";
  const query = client
    .from(room?.topicsSource ?? "wiki_posts")
    .select("id,author,subject,created_at,closed")
    .eq("category", category);
  if (room) query.eq("space_id", room.id);
  query
    .is("parent", null)
    .order("created_at", { ascending: false })
    .limit(100)
    .then(({ data, error }) => {
      if (error) {
        list.textContent = "목록을 가져오지 못했습니다.";
        return;
      }
      const draw = () =>
        (list.innerHTML =
          data
            .filter(
              (p) =>
                p.subject
                  .toLowerCase()
                  .includes(search.value.trim().toLowerCase()) &&
                (!state.value || p.closed === (state.value === "closed")),
            )
            .map(
              (p) =>
                '<div class="row"><a href="#thread/' +
                p.id +
                '">' +
                esc(p.subject) +
                "</a><small>" +
                stamp(p as Post) +
                " · " +
                (p.closed ? "닫힘" : "열림") +
                "</small></div>",
            )
            .join("") ||
          (data.length
            ? "최근 100건 중 일치하는 글이 없습니다."
            : "아직 올라온 글이 없습니다."));
      search.oninput = state.onchange = draw;
      draw();
    });
}
