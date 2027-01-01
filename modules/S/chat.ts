import { client, currentMember } from "../../cloud";

// Public entry comments only. The caller supplies a selected live entry ID.
export function mountChat(
  host: HTMLElement,
  id: string,
  userId: string | null,
): () => void {
  const panel = document.createElement("section");
  panel.className = "hubBody";
  host.append(panel);
  const stop = new AbortController();
  const dispose = () => {
    stop.abort();
    panel.remove();
  };
  const signedIn = () => !!userId && currentMember()?.id === userId;
  if (!signedIn()) {
    panel.textContent = "로그인 후 방송 대화에 참여할 수 있습니다.";
    return dispose;
  }
  const fields = "sender,body,created_at";
  const refresh = document.createElement("button");
  const log = document.createElement("ol");
  const status = document.createElement("output");
  const form = document.createElement("form");
  const input = document.createElement("textarea");
  const submit = document.createElement("button");
  refresh.type = "button";
  refresh.textContent = "최근 대화 새로고침";
  log.setAttribute("aria-label", "최근 공개 댓글 30개");
  log.style.maxHeight = "16rem";
  log.style.overflowY = "auto";
  form.className = "memberFields";
  input.required = true;
  input.maxLength = 1500;
  input.setAttribute("aria-label", "방송 공개 댓글");
  input.placeholder = "방송 소개에도 공개 댓글로 등록됩니다.";
  submit.type = "submit";
  submit.textContent = "공개 댓글 보내기";
  submit.className = "cloudPrimary";
  form.append(input, submit);
  panel.append(refresh, log, form, status);

  function append(row: { sender: string; body: string; created_at: string }) {
    const line = document.createElement("li");
    const time = new Date(row.created_at).toLocaleString("ko-KR");
    line.textContent = row.sender + " · " + time + "\n" + row.body;
    line.style.whiteSpace = "pre-wrap";
    line.style.overflowWrap = "anywhere";
    log.append(line);
    if (log.childElementCount > 30) log.firstElementChild?.remove();
  }

  async function request(body?: string) {
    if (stop.signal.aborted || refresh.disabled) return;
    if (!signedIn()) return dispose();
    refresh.disabled = submit.disabled = input.readOnly = true;
    status.value = body ? "보내는 중…" : "불러오는 중…";
    try {
      const table = client.from("portal_letters");
      const result = body
        ? await table
            .insert({ channel: "comment", entry: id, body })
            .select(fields)
            .abortSignal(stop.signal)
        : await table
            .select(fields)
            .eq("channel", "comment")
            .eq("entry", id)
            .order("created_at", { ascending: false })
            .limit(30)
            .abortSignal(stop.signal);
      if (stop.signal.aborted || !signedIn()) return dispose();
      if (result.error || !result.data || (body && !result.data.length))
        throw Error();
      if (!body) log.replaceChildren();
      for (const row of result.data.reverse()) append(row);
      log.scrollTop = log.scrollHeight;
      if (body) input.value = "";
      status.value = body
        ? "공개 댓글을 보냈습니다."
        : log.childElementCount
          ? "최근 대화를 불러왔습니다."
          : "첫 댓글을 남겨 보세요.";
    } catch {
      if (!stop.signal.aborted)
        status.value = body
          ? "등록 여부를 확인하지 못했습니다. 새로고침 후 확인하세요."
          : "대화를 불러오지 못했습니다. 다시 시도하세요.";
    } finally {
      refresh.disabled = submit.disabled = input.readOnly = false;
    }
  }
  refresh.onclick = () => void request();
  form.onsubmit = (e) => {
    e.preventDefault();
    const body = input.value.trim();
    if (!body) {
      status.value = "내용을 입력하세요.";
      return;
    }
    void request(body);
  };
  void request();
  return dispose;
}
