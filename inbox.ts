import { client, currentMember } from "./cloud";
import { btn, toast } from "./blocks";
import { names } from "./catalog";
import { esc } from "./wiki";
import { avatar } from "./spaces";
import { empty, gate, split } from "./shell";
type Letter = {
  id: string;
  sender: string;
  recipient: string;
  subject: string;
  body: string;
  created_at: string;
};
const time = (s: string) =>
  new Date(s).toLocaleString("ko-KR", {
    dateStyle: "medium",
    timeStyle: "short",
  });
export async function inbox(host: HTMLElement, kind: string, peer: string) {
  const chat = kind === "chat",
    mail = kind === "mail";
  if (!currentMember()) {
    host.append(gate("로그인하면 회원과 주고받은 메시지를 볼 수 있습니다."));
    return;
  }
  const { data: me } = await client.rpc("portal_identity");
  if (!me) {
    host.append(empty("계정과 활동 권한을 확인하세요."));
    return;
  }
  const [body, side] = split(host);
  // 상대를 지정해 들어오면 좁은 화면에서도 쓰기 칸이 먼저 보인다
  if (peer) side.classList.add("first");
  body.innerHTML =
    '<div class="sbar"></div><div class="hubMessages"></div><p class="hubNotice"></p>';
  side.innerHTML = `<h2>${chat ? "메시지" : names[kind]} 쓰기</h2><form class="memberFields">
<label>받는 회원 필명<input maxlength="60" required placeholder="회원-xxxxxxxx"></label>${chat ? "" : '<label>제목<input required maxlength="120"></label>'}
<label>내용<textarea required rows="5" maxlength="6000"></textarea></label><button class="cloudPrimary">${chat ? "메시지" : names[kind]} 보내기</button><output></output></form>`;
  host.querySelector(".hubNotice")!.textContent =
    "내 필명 " +
    me +
    " · OpenSpring 회원끼리만 주고받습니다. 회수 시 상대의 수신함에서도 사라집니다.";
  const form = host.querySelector("form")!,
    [to, title] = form.querySelectorAll("input"),
    text = form.querySelector("textarea")!,
    send = form.querySelector("button")!,
    out = form.querySelector("output")!,
    list = host.querySelector<HTMLElement>(".hubMessages")!,
    bar = host.querySelector(".sbar")!;
  to.value = peer;
  let sent = false,
    serial = 0,
    last = "",
    // 대화 상대는 입력 중인 필명이 아니라 확정한 필명을 따른다
    open = peer.trim();
  list.append(empty("불러오는 중…"));
  const recall = (r: Letter) =>
    btn("회수", async () => {
      if (!confirm("메시지를 회수할까요?")) return;
      const { error } = await client
        .from("portal_letters")
        .delete()
        .eq("id", r.id);
      if (error) toast("회수 실패");
      else show();
    });
  function rooms(data: Letter[]) {
    const seen = new Set<string>();
    for (const r of data) {
      const other = r.sender === me ? r.recipient : r.sender;
      if (seen.has(other)) continue;
      seen.add(other);
      const row = btn("", () => talkTo(other));
      row.className = "chatRoom";
      row.innerHTML = `${avatar(other, "blog")}<span><strong>${esc(other)}</strong><span>${esc(r.body)}</span></span><small>${time(r.created_at)}</small>`;
      list.append(row);
    }
  }
  function talk(data: Letter[]) {
    for (const r of data.toReversed()) {
      const mine = r.sender === me;
      if ((mine ? r.recipient : r.sender) !== open) continue;
      const item = document.createElement("div");
      item.className = "hubBody bubble" + (mine ? " mine" : "");
      item.innerHTML = `<p>${esc(r.body)}</p><small>${time(r.created_at)}</small>`;
      if (mine) item.append(recall(r));
      list.append(item);
    }
  }
  function letters(data: Letter[]) {
    for (const r of data) {
      const mine = r.sender === me,
        other = mine ? r.recipient : r.sender;
      const item = document.createElement("div");
      item.className = "hubBody";
      item.innerHTML = `<div><strong>${mine ? "받는 사람 " : ""}${esc(other)}</strong><small>${time(r.created_at)}</small></div><b>${esc(r.subject)}</b><p>${esc(r.body)}</p>`;
      const acts = document.createElement("div");
      acts.className = "quiet";
      acts.append(
        btn("답장", () => {
          to.value = other;
          title.value = (
            r.subject.startsWith("Re ") ? r.subject : "Re " + r.subject
          ).slice(0, 120);
          text.focus();
        }),
      );
      if (mine) acts.append(recall(r));
      item.append(acts);
      list.append(item);
    }
  }
  function talkTo(name: string) {
    open = to.value = name;
    show();
  }
  async function show() {
    const ticket = ++serial;
    let request = client
      .from("portal_letters")
      .select("*")
      .eq("channel", kind)
      .order("created_at", { ascending: false })
      .limit(100);
    if (!chat) request = request.eq(sent ? "sender" : "recipient", me);
    const { data, error } = await request;
    if (ticket !== serial || !host.isConnected) return;
    if (error) {
      last = "";
      list.replaceChildren(empty("메시지를 불러오지 못했습니다."));
      return;
    }
    const key = JSON.stringify([data.map((r) => r.id), open, sent]);
    if (key === last) return;
    last = key;
    const bottom =
      list.scrollHeight - list.scrollTop - list.clientHeight < 40 ||
      !list.querySelector(".bubble");
    const keep = list.scrollTop;
    list.replaceChildren();
    list.classList.toggle("talk", chat && !!open);
    all.hidden = !chat || !open;
    (chat ? (open ? talk : rooms) : letters)(data as Letter[]);
    list.scrollTop = bottom ? list.scrollHeight : keep;
    if (!list.childElementCount)
      list.append(empty("최근 100건에 메시지가 없습니다."));
  }
  form.onsubmit = async (e) => {
    e.preventDefault();
    send.disabled = true;
    const { error } = await client.from("portal_letters").insert({
      channel: kind,
      recipient: to.value.trim(),
      subject: title?.value.trim() || "",
      body: text.value.trim(),
    });
    send.disabled = false;
    if (error) {
      out.value = "전송 실패 · 필명과 전송 빈도를 확인하세요.";
      return;
    }
    text.value = "";
    if (title) title.value = "";
    out.value = "전송했습니다.";
    if (chat) open = to.value.trim();
    else box(true);
    show();
  };
  const all = btn("모든 대화", () => talkTo(""));
  const inBox = btn("받은함", () => {
      box(false);
      show();
    }),
    outBox = btn("보낸함", () => {
      box(true);
      show();
    });
  function box(value: boolean) {
    sent = value;
    inBox.setAttribute("aria-pressed", String(!sent));
    outBox.setAttribute("aria-pressed", String(sent));
  }
  box(false);
  if (!chat) bar.append(inBox, outBox);
  else {
    to.onchange = () => talkTo(to.value.trim());
    bar.append(all);
    const timer = setInterval(() => {
      if (!host.isConnected) clearInterval(timer);
      else if (!document.hidden) show();
    }, 5000);
  }
  const write = btn("쓰기", () => {
    side.scrollIntoView({ block: "start" });
    (to.value ? text : to).focus({ preventScroll: true });
  });
  write.classList.add("writeJump");
  bar.append(btn("새로고침", show), write);
  if (mail) {
    const app = document.createElement("a");
    app.href = "mailto:";
    app.textContent = "외부 메일 앱 열기 ↗";
    const file = document.createElement("input");
    file.type = "file";
    file.accept = ".eml,message/rfc822";
    file.hidden = true;
    file.onchange = async () => {
      const message = file.files?.[0];
      file.value = "";
      if (!message) return;
      if (message.size > 8000000) {
        toast("8 MB 이하 메일만 열 수 있습니다.");
        return;
      }
      try {
        const { default: PostalMime } = await import("postal-mime");
        const data = await PostalMime.parse(await message.arrayBuffer());
        const { modal } = await import("./blocks");
        const d = modal("메일 파일 읽기", "side");
        const pre = document.createElement("pre");
        pre.style.whiteSpace = "pre-wrap";
        pre.textContent = data.text || "일반 텍스트 본문이 없습니다.";
        d.append(
          data.subject || "제목 없음",
          " · ",
          data.from?.address || "발신자 미상",
          pre,
          "첨부 파일 " +
            data.attachments.length +
            "개 · 자동 실행하지 않습니다.",
        );
      } catch {
        toast("메일 파일을 읽지 못했습니다.");
      }
    };
    host.append(file);
    bar.append(
      btn("메일 파일 열기", () => file.click()),
      btn("외부 메일 작성", () => {
        const email = prompt("받는 이메일 주소")?.trim();
        if (!email || !/^[a-z0-9._+%-]+@[a-z0-9.-]+$/i.test(email)) return;
        location.href =
          "mailto:" +
          email +
          "?subject=" +
          encodeURIComponent(title.value) +
          "&body=" +
          encodeURIComponent(text.value);
      }),
      app,
    );
  }
  show();
}
