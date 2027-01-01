import { groups } from "./modules/Q/groups";
import { client, currentMember } from "./cloud";
import { btn, toast, modal } from "./blocks";
import { names } from "./catalog";
import { esc } from "./wiki";
import { avatar } from "./spaces";
import { empty, gate, split } from "./shell";
import { pickContact } from "./modules/Q/contacts";
import {
  letterFields,
  chatFields,
  sameIds,
  mailboxKey,
  loadFlags,
  pack,
  unpack,
  type Attachment,
} from "./modules/Q/model";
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
  const uid = currentMember()?.id;
  if (!uid) {
    host.append(gate("로그인하면 회원과 주고받은 메시지를 볼 수 있습니다."));
    return;
  }
  const { data: me } = await client.rpc("portal_identity");
  if (!host.isConnected || currentMember()?.id !== uid) return;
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
  const key = mailboxKey(uid, kind);
  let flags = loadFlags(null);
  try {
    if (!chat) flags = loadFlags(localStorage.getItem(key));
  } catch {}
  let archive = false;
  let remote: boolean | undefined;
  const saving = new Set<string>();
  const sync = document.createElement("span");
  const localNotice =
    " 읽음·보관은 이 기기 계정별로 최근 설정 500건을 기억하며 받은 메시지 최근 100건을 분류합니다.";
  let cached: Letter[] = [];
  let cachedView = "";
  let pending = "";
  let interval = 5000,
    nextPoll = 0;
  let attachment: Attachment | undefined;
  const attachmentNote = document.createElement("span");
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
      else show(false, true);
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
      const state = flags.get(r.id) || {};
      if (!sent && Boolean(state.archived) !== archive) continue;
      const mine = r.sender === me,
        other = mine ? r.recipient : r.sender;
      const item = document.createElement("div");
      item.className = "hubBody";
      const content = mail
        ? unpack(r.body)
        : { message: r.body, file: undefined };
      item.innerHTML = `<div><strong>${mine ? "받는 사람 " : ""}${esc(other)}</strong><small>${time(r.created_at)}</small></div><b>${esc(r.subject)}</b><p>${esc(content.message)}</p>`;
      const file = content.file;
      if (file)
        item.append(
          btn("텍스트 첨부 열기 · " + file.name, () => {
            const d = modal("첨부 파일", "side");
            const preview = document.createElement("pre");
            preview.textContent = file.text;
            d.append(
              preview,
              btn("텍스트 저장", () => {
                const a = document.createElement("a");
                a.href = URL.createObjectURL(
                  new Blob([file.text], { type: "text/plain;charset=utf-8" }),
                );
                a.download = "openspring-" + r.id + ".txt";
                a.click();
                setTimeout(() => URL.revokeObjectURL(a.href), 10000);
              }),
            );
          }),
        );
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
      if (!sent) {
        const change = async (field: "read" | "archived") => {
          if (saving.has(r.id) || currentMember()?.id !== uid) return;
          if (remote) {
            saving.add(r.id);
            try {
              const { error } = await client.rpc("q_mailbox", {
                expected_owner: uid,
                kind,
                target: r.id,
                attribute: field,
                enabled: !state[field],
              });
              if (error) throw error;
              if (
                !item.isConnected ||
                currentMember()?.id !== uid ||
                cached !== data
              )
                return;
            } catch {
              toast("메일 상태를 저장하지 못했습니다.");
              return;
            } finally {
              saving.delete(r.id);
            }
          }
          last = "";
          flags.delete(r.id);
          flags.set(r.id, { ...state, [field]: !state[field] });
          try {
            if (!remote)
              localStorage.setItem(key, JSON.stringify([...flags].slice(-500)));
          } catch {
            toast("이 화면에만 반영했습니다.");
          }
          list.replaceChildren();
          letters(data);
          if (!list.childElementCount)
            list.append(empty("최근 100건에 메시지가 없습니다."));
        };
        acts.append(
          btn(state.read ? "안 읽음으로 표시" : "읽음으로 표시", () =>
            change("read"),
          ),
          btn(archive ? "받은함으로" : "보관", () => change("archived")),
        );
      }
      if (mine) acts.append(recall(r));
      item.append(acts);
      list.append(item);
    }
  }
  function talkTo(name: string) {
    open = to.value = name;
    show();
  }
  async function show(poll = false, force = false) {
    const view = JSON.stringify([open, sent, archive]);
    if (!force && pending === view) return;
    if (cachedView && cachedView !== view) {
      list.replaceChildren(empty("불러오는 중…"));
      last = cachedView = "";
      cached = [];
    }
    if (!poll) {
      interval = 5000;
      nextPoll = 0;
    }
    pending = view;
    const ticket = ++serial;
    const valid = () =>
      ticket === serial && host.isConnected && currentMember()?.id === uid;
    const query = (fields: string) => {
      let request = client
        .from("portal_letters")
        .select(fields)
        .eq("channel", kind)
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .limit(100);
      if (!chat) return request.eq(sent ? "sender" : "recipient", me);
      if (
        open &&
        [me, open].every((alias) => /^회원-[a-zA-Z0-9]+$/.test(alias))
      ) {
        const peerFilter =
          "and(sender.eq." +
          me +
          ",recipient.eq." +
          open +
          "),and(sender.eq." +
          open +
          ",recipient.eq." +
          me +
          ")";
        request = request.or(peerFilter);
      }
      return request;
    };
    let data: Letter[];
    try {
      if (poll && cachedView === view) {
        const ids = await query("id");
        if (!valid()) return;
        if (ids.error) throw ids.error;
        if (sameIds(cached, ids.data as unknown as { id: string }[])) {
          interval = Math.min(20000, interval * 2);
          return;
        }
        interval = 5000;
      }
      let rows: (Letter & { seen: boolean })[] | undefined;
      if (!sent && !chat && remote !== false) {
        const response = await client.rpc("q_mailbox", {
          expected_owner: uid,
          kind,
          folder: archive,
        });
        if (!valid()) return;
        if (response.error && response.error.code !== "PGRST202")
          throw response.error;
        if (Array.isArray(response.data)) {
          remote = true;
          rows = response.data;
          sync.textContent =
            " 읽음·보관은 계정에 저장되며 각 폴더에서 최근 100건을 표시합니다.";
          for (const row of response.data)
            flags.set(row.id, { read: row.seen, archived: archive });
        } else {
          remote = false;
          sync.textContent = localNotice;
        }
      }
      const result = rows
        ? { data: rows, error: null }
        : await query(chat ? chatFields : letterFields);
      if (!valid()) return;
      if (result.error) throw result.error;
      data = result.data as unknown as Letter[];
    } catch {
      if (!valid()) return;
      last = cachedView = "";
      cached = [];
      list.replaceChildren(empty("메시지를 불러오지 못했습니다."));
      return;
    } finally {
      if (ticket === serial) {
        pending = "";
        nextPoll = Date.now() + interval;
      }
    }
    const signature = JSON.stringify([
      data.map((r) => [r.id, flags.get(r.id)?.read]),
      view,
    ]);
    if (signature === last) return;
    // Keep handlers bound to the displayed array on an unchanged refresh.
    cachedView = view;
    cached = data;
    last = signature;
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
    if (send.disabled || currentMember()?.id !== uid) return;
    const recipient = to.value.trim();
    const message = text.value.trim();
    const subject = title?.value.trim() || "";
    if (!message || !recipient) {
      out.value = "필명과 내용을 입력하세요.";
      return;
    }
    let payload: string;
    try {
      payload = pack(message, attachment);
    } catch {
      out.value = "첨부 파일이 너무 큽니다.";
      return;
    }
    send.disabled = true;
    const { data: delivery, error } = await client.from("portal_letters").insert({
      channel: kind,
      recipient,
      subject,
      body: payload,
    }).select("id").single();
    send.disabled = false;
    if (error) {
      out.value = "전송 실패 · 필명과 전송 빈도를 확인하세요.";
      return;
    }
    if (delivery?.id) void client.functions.invoke("notify",{body:{op:"send",msg:delivery.id}}).catch(()=>{});
    if (text.value.trim() === message) text.value = "";
    attachment = undefined;
    attachmentNote.replaceChildren();
    if (title && title.value.trim() === subject) title.value = "";
    out.value = "전송했습니다.";
    if (chat) open = recipient;
    else box(true);
    show(false, true);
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
  const savedBox = btn("보관함", () => {
    box(false, true);
    show();
  });
  function box(value: boolean, saved = false) {
    archive = saved;
    savedBox.setAttribute("aria-pressed", String(saved));
    sent = value;
    inBox.setAttribute("aria-pressed", String(!sent && !archive));
    outBox.setAttribute("aria-pressed", String(sent));
  }
  box(false);
  if (!chat) {
    bar.append(inBox, outBox, savedBox);
    host.querySelector(".hubNotice")!.append(sync);
  } else {
    to.onchange = () => talkTo(to.value.trim());
    bar.append(
      all,
      btn("그룹 대화", () => groups(uid)),
    );
    const timer = setInterval(() => {
      if (!host.isConnected || currentMember()?.id !== uid) {
        clearInterval(timer);
        list.replaceChildren();
      } else if (!document.hidden && !pending && Date.now() >= nextPoll)
        show(true);
    }, 5000);
  }
  const write = btn("쓰기", () => {
    side.scrollIntoView({ block: "start" });
    (to.value ? text : to).focus({ preventScroll: true });
  });
  write.classList.add("writeJump");
  bar.append(
    btn("새로고침", () => show()),
    write,
    btn("주소록", () =>
      pickContact(uid, (alias) => {
        if (chat) talkTo(alias);
        else to.value = alias;
      }),
    ),
  );
  if (mail) {
    const attach = btn("텍스트 첨부 · 12 KiB 이하", () => {
      const picker = document.createElement("input");
      picker.type = "file";
      picker.accept = ".txt,.md,.csv";
      picker.onchange = async () => {
        const file = picker.files?.[0];
        if (!file || send.disabled) return;
        try {
          if (
            file.size > 12288 ||
            file.name.length > 120 ||
            !/\.(txt|md|csv)$/i.test(file.name)
          )
            throw Error();
          const value = new TextDecoder("utf-8", { fatal: true }).decode(
            await file.arrayBuffer(),
          );
          if (send.disabled || !form.isConnected) return;
          attachment = { name: file.name, text: value };
          attachmentNote.replaceChildren(
            file.name,
            btn("첨부 삭제", () => {
              attachment = undefined;
              attachmentNote.replaceChildren();
            }),
          );
        } catch {
          toast("12 KiB 이하의 UTF-8 TXT, MD, CSV만 첨부할 수 있습니다.");
        }
      };
      picker.click();
    });
    send.before(attach, attachmentNote);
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
        const { note } = await import("./blocks");
        const d = modal("메일 파일 읽기", "side");
        const pre = document.createElement("pre");
        const title = document.createElement("h2");
        title.textContent = data.subject || "제목 없음";
        pre.className = "sheetMail";
        pre.textContent = data.text || "일반 텍스트 본문이 없습니다.";
        d.append(
          title,
          note(data.from?.address || "발신자 미상"),
          pre,
          note(
            "첨부 파일 " +
              data.attachments.length +
              "개 · 자동 실행하지 않습니다.",
          ),
        );
      } catch {
        toast("메일 파일을 읽지 못했습니다.");
      }
    };
    host.append(file);
    bar.append(btn("메일 파일 열기", () => file.click()));
  }
  show();
}
