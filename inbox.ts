import { display } from "./catalog";
import { client, currentMember, account } from "./cloud";
import { btn, toast } from "./blocks";
import { names } from "./catalog";
export async function inbox(host: HTMLElement, kind: string, peer: string) {
  const chat = kind === "chat",
    mail = kind === "mail";
  if (!currentMember()) {
    host.append(btn("로그인", () => account()));
    return;
  }
  const { data: me } = await client.rpc("portal_identity");
  if (!me) {
    host.append("계정과 활동 권한을 확인하세요.");
    return;
  }
  host.innerHTML = `<nav><a href="#mail">${display("mail")}</a><a href="#note">${display("note")}</a><a href="#chat">${display("chat")}</a></nav><p></p><form class="memberFields">
<label>받는 회원 필명<input maxlength="60" required placeholder="회원-xxxxxxxx"></label>${chat ? "" : '<label>제목<input required maxlength="120"></label>'}
<label>내용<textarea required rows="4" maxlength="6000"></textarea></label><button class="cloudPrimary">${kind === "chat" ? "메시지" : names[kind]} 보내기</button><output></output></form><div class="sbar"></div><div class="hubMessages"></div>`;
  host.querySelector("p")!.textContent =
    "내 필명 " +
    me +
    " · OpenSpring 회원끼리만 주고받습니다. 회수 시 상대의 수신함에서도 사라집니다.";
  const form = host.querySelector("form")!,
    [to, title] = form.querySelectorAll("input"),
    body = form.querySelector("textarea")!,
    send = form.querySelector("button")!,
    out = form.querySelector("output")!,
    list = host.querySelector<HTMLElement>(".hubMessages")!,
    bar = host.querySelector(".sbar")!;
  to.value = peer;
  let sent = false,
    serial = 0,
    last = "";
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
      list.textContent = "메시지를 불러오지 못했습니다.";
      return;
    }
    const key = JSON.stringify([data.map((r) => r.id), to.value, sent]);
    if (key === last) return;
    last = key;
    list.replaceChildren();
    for (const r of data) {
      const mine = r.sender === me,
        other = mine ? r.recipient : r.sender;
      if (chat && to.value.trim() && to.value.trim() !== other) continue;
      const item = document.createElement("div");
      item.className = "hubBody";
      const who = document.createElement("strong");
      who.textContent =
        (mine ? "받는 사람 " : "보낸 사람 ") +
        other +
        " · " +
        new Date(r.created_at).toLocaleString("ko-KR");
      const text = document.createElement("p");
      text.textContent = [r.subject, r.body].filter(Boolean).join("\n");
      item.append(
        who,
        text,
        btn("답장", () => {
          to.value = other;
          if (title) title.value = ("Re " + r.subject).slice(0, 120);
          body.focus();
          show();
        }),
      );
      if (mine)
        item.append(
          btn("회수", async () => {
            if (confirm("메시지를 회수할까요?")) {
              const { error } = await client
                .from("portal_letters")
                .delete()
                .eq("id", r.id);
              if (error) toast("회수 실패");
              else show();
            }
          }),
        );
      list.append(item);
    }
    if (!list.childElementCount)
      list.textContent = "최근 100건에 메시지가 없습니다.";
  }
  form.onsubmit = async (e) => {
    e.preventDefault();
    send.disabled = true;
    const { error } = await client.from("portal_letters").insert({
      channel: kind,
      recipient: to.value.trim(),
      subject: title?.value.trim() || "",
      body: body.value.trim(),
    });
    send.disabled = false;
    if (error) {
      out.value = "전송 실패 · 필명과 전송 빈도를 확인하세요.";
      return;
    }
    body.value = "";
    if (title) title.value = "";
    sent = true;
    out.value = "전송했습니다.";
    show();
  };
  if (!chat)
    bar.append(
      btn("받은함", () => {
        sent = false;
        show();
      }),
      btn("보낸함", () => {
        sent = true;
        show();
      }),
    );
  else {
    to.onchange = show;
    bar.append(
      btn("모든 대화", () => {
        to.value = "";
        show();
      }),
    );
    const timer = setInterval(() => {
      if (!host.isConnected) clearInterval(timer);
      else if (!document.hidden) show();
    }, 5000);
  }
  bar.append(btn("새로고침", show));
  if (mail) {
    const write = document.createElement("a");
    write.href = "mailto:";
    write.textContent = "외부 메일 앱 열기 ↗";
    bar.append(write);
  }
  show();
}
