import { client, currentMember } from "../../cloud";
import { btn, modal, toast } from "../../blocks";

const prefix = "[일정 사본] ";
function guard(dialog: HTMLDialogElement, owner: string) {
  const { data } = client.auth.onAuthStateChange((event, session) => {
    if (event !== "INITIAL_SESSION" && session?.user.id !== owner) {
      dialog.replaceChildren();
      dialog.close();
    }
  });
  dialog.addEventListener("close", () => data.subscription.unsubscribe(), {
    once: true,
  });
  return () => dialog.open && currentMember()?.id === owner;
}

async function notebook(params: Record<string, unknown>) {
  try {
    const { data, error } = await client.rpc("notebook", params);
    if (!error) return data;
  } catch {
    // A network failure may leave a write with an unknown outcome.
  }
  return null;
}

export function shareCopy(
  owner: string,
  title: string,
  day: string,
  body: string,
) {
  if (currentMember()?.id !== owner) return;
  const dialog = modal("일정 사본 공유", "member");
  const active = guard(dialog, owner);
  const form = document.createElement("form");
  form.className = "memberFields";
  form.innerHTML =
    '<label>받는 사람의 편집자 별칭<input required maxlength="80" pattern="[^,]+"></label><p>선택한 날짜와 제목, 내용을 Writer 공동 초안으로 복사합니다. 원본은 비공개로 유지되며 수정·삭제가 사본에 반영되지 않습니다.</p><button class="cloudPrimary">사본 공유</button><output role="status"></output>';
  dialog.append(form);
  const field = form.querySelector("input")!;
  field.focus();
  form.onsubmit = async (e) => {
    e.preventDefault();
    const guest = field.value.trim();
    if (!active()) return;
    const out = form.querySelector("output")!;
    if (!guest || guest.includes(",")) {
      out.value = "한 명의 별칭을 입력하세요.";
      return;
    }
    const send = form.querySelector("button")!;
    if (
      send.disabled ||
      !confirm(guest + " 님과 " + day + " 일정 사본을 공유할까요?")
    )
      return;
    if (!active()) return;
    field.readOnly = send.disabled = true;
    out.value = "공유 중…";
    const result = await notebook({
      action: "create",
      heading: (prefix + day + " " + title).slice(0, 150),
      content: [day, title, body].join("\n"),
      collaborator: guest,
    });
    if (!active()) return;
    field.readOnly = send.disabled = false;
    if (!result?.id) {
      out.value =
        "공유를 확인하지 못했습니다. 중복 방지를 위해 공유 관리에서 확인 후 별칭과 초안 한도(30개)를 점검하세요.";
      return;
    }
    dialog.close();
    toast("Writer 공동 초안에 공유했습니다.");
  };
}

export async function manageCopies(owner: string) {
  if (currentMember()?.id !== owner) return;
  const d = modal("일정 사본 관리", "member");
  const active = guard(d, owner);
  const out = document.createElement("p"),
    list = document.createElement("div");
  out.setAttribute("role", "status");
  const refresh = btn("목록 새로고침", load);
  d.append(out, refresh, list);
  await load();

  async function load() {
    if (!active() || refresh.disabled) return;
    refresh.disabled = true;
    list.replaceChildren();
    out.textContent = "불러오는 중…";
    const data = await notebook({ action: "list" });
    if (!active()) return;
    refresh.disabled = false;
    if (!Array.isArray(data)) {
      out.textContent = "공유 목록을 불러오지 못했습니다. 다시 시도하세요.";
      return;
    }
    const entries = data.filter(
      (x) =>
        typeof x?.label === "string" &&
        x.label.startsWith(prefix) &&
        typeof x.id === "string" &&
        typeof x.mine === "boolean" &&
        x.guest,
    );
    out.textContent = entries.length
      ? "공유 취소 후에도 내려받은 사본은 남습니다. 내 초안은 Writer에서 관리하세요."
      : "공유 중인 일정 사본이 없습니다.";
    for (const record of entries) {
      const row = document.createElement("div");
      row.textContent =
        record.label +
        (record.mine ? " · " + record.guest : " · 공유받음") +
        " ";
      list.append(row);
      const preview = document.createElement("pre");
      preview.style.whiteSpace = "pre-wrap";
      preview.style.overflowWrap = "anywhere";
      preview.hidden = true;
      const read = btn("사본 보기", async () => {
        if (!active() || read.disabled) return;
        if (!preview.hidden) {
          preview.hidden = true;
          preview.textContent = "";
          read.textContent = "사본 보기";
          return;
        }
        read.disabled = true;
        const copy = await notebook({ action: "read", book: record.id });
        if (!active() || !row.isConnected) return;
        read.disabled = false;
        if (typeof copy?.body !== "string" || copy.id !== record.id) {
          out.textContent =
            "사본을 열 수 없습니다. 공유 상태를 새로고침하세요.";
          return;
        }
        preview.textContent = copy.body;
        preview.hidden = false;
        read.textContent = "사본 닫기";
      });
      if (!record.mine) {
        row.append(read, preview);
        continue;
      }
      const cancel = btn("공유 취소", async () => {
        if (
          !active() ||
          cancel.disabled ||
          !confirm(record.label + "의 공유를 취소할까요?") ||
          !active()
        )
          return;
        cancel.disabled = true;
        const result = await notebook({
          action: "revoke",
          book: record.id,
          version: record.rev,
        });
        if (!active() || !row.isConnected) return;
        if (result?.id !== record.id) {
          cancel.disabled = false;
          out.textContent =
            "공유 취소 실패 · 목록을 새로고침하고 다시 확인하세요.";
          return;
        }
        row.textContent = record.label + " · 공유 취소됨";
      });
      row.append(cancel);
    }
  }
}
