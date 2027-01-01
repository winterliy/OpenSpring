import { btn, modal, note, sheetRow } from "../../blocks";
import { client, currentMember } from "../../cloud";

type Room = { room: string; title: string; invited: boolean; creator: string };
type Message = { id: number; sender: string; body: string; sent_at: string };

export function groups(uid: string): void {
  if (currentMember()?.id !== uid) return;
  const dialog = modal("그룹 대화", "side");
  const status = document.createElement("output"),
    content = document.createElement("section");
  const home = btn("대화 목록", () => run(list));
  dialog.append(home, status, content);
  const {
    data: { subscription },
  } = client.auth.onAuthStateChange((_, session) => {
    if (session?.user.id !== uid) dialog.close();
  });
  dialog.addEventListener(
    "close",
    () => {
      subscription.unsubscribe();
      content.replaceChildren();
    },
    { once: true },
  );
  const active = () => dialog.open && currentMember()?.id === uid;
  let busy = false;
  function run(job: () => Promise<void>) {
    if (busy || !active()) return;
    busy = true;
    content.inert = home.disabled = true;
    status.value = "확인 중…";
    void job()
      .then(() => {
        status.value = "";
      })
      .catch((error) => {
        if (!active()) return;
        const unavailable = ["PGRST202", "42883"].includes(error?.code);
        if (
          unavailable ||
          error?.code === "42501" ||
          error?.message === "NOT_A_MEMBER"
        ) {
          content.replaceChildren();
          status.value = unavailable
            ? "그룹 대화가 아직 활성화되지 않았습니다. 개인 대화를 이용하세요."
            : "참여 권한을 확인할 수 없습니다. 대화 목록을 다시 확인하세요.";
        } else {
          status.value =
            error?.message === "SLOW_DOWN"
              ? "잠시 후 다시 시도하세요."
              : "요청 결과를 확인하지 못했습니다. 새로고침 후 다시 시도하세요.";
        }
      })
      .finally(() => {
        busy = false;
        content.inert = home.disabled = false;
      });
  }
  async function rpc<T>(
    action: string,
    target: string | null = null,
    value: string | null = null,
  ): Promise<T> {
    if (!active()) throw Error("CLOSED");
    const { data, error } = await client.rpc("q_conversation", {
      target,
      action,
      content: value,
    });
    if (!active()) throw Error("CLOSED");
    if (error) throw error;
    return data as T;
  }
  function leave(r: Room) {
    return btn(r.invited ? "거절" : "나가기", () => {
      if (
        !confirm(
          r.invited
            ? "초대를 거절할까요?"
            : "나가면 이 대화의 메시지를 다시 확인할 수 없습니다. 나갈까요?",
        )
      )
        return;
      run(async () => {
        content.replaceChildren();
        await rpc("leave", r.room);
        await list();
      });
    });
  }
  async function list() {
    const rooms = await rpc<Room[]>("list");
    content.replaceChildren();
    for (const r of rooms) {
      content.append(
        sheetRow(
          r.title,
          "개설자 " + r.creator,
          btn(r.invited ? "초대 수락" : "열기", () =>
            run(async () => {
              if (r.invited) await rpc("accept", r.room);
              await openRoom({ ...r, invited: false });
            }),
          ),
          leave(r),
        ),
      );
    }
    if (!rooms.length)
      content.append(note("참여 중인 대화와 초대가 없습니다."));
    const form = document.createElement("form");
    form.className = "memberFields";
    form.innerHTML =
      '<label>새 대화 이름<input required maxlength="60"></label><label>초대할 회원 필명<textarea required maxlength="1200" placeholder="본인 제외 1~19명, 쉼표 또는 줄바꿈으로 구분"></textarea></label><button class="cloudPrimary">만들고 초대</button>';
    form.onsubmit = (e) => {
      e.preventDefault();
      const title = form.querySelector("input")!.value.trim();
      const aliases = [
        ...new Set(
          form
            .querySelector("textarea")!
            .value.split(/[,\n]/)
            .map((s) => s.trim())
            .filter(Boolean),
        ),
      ];
      if (!title || !aliases.length || aliases.length > 19) {
        status.value = "대화 이름과 회원 필명 1~19개를 입력하세요.";
        return;
      }
      run(async () => {
        const { room } = await rpc<{ room: string }>(
          "create",
          null,
          JSON.stringify({ title, aliases }),
        );
        form.reset();
        await openRoom({ room, title, invited: false, creator: "" });
      });
    };
    content.append(form);
  }
  async function openRoom(r: Room) {
    const log = document.createElement("div"),
      form = document.createElement("form");
    form.className = "memberFields";
    form.innerHTML =
      '<label>그룹 메시지<textarea required maxlength="6000"></textarea></label><button class="cloudPrimary">그룹에 보내기</button>';
    const input = form.querySelector("textarea")!;
    async function refresh() {
      const rows = await rpc<Message[]>("read", r.room);
      log.replaceChildren();
      if (!rows.length) log.append(note("참여 이후 메시지가 없습니다."));
      for (const row of rows) {
        const item = sheetRow(
          row.sender + " · " + new Date(row.sent_at).toLocaleString("ko-KR"),
          row.body,
        );
        item.style.whiteSpace = "pre-wrap";
        item.style.overflowWrap = "anywhere";
        log.append(item);
      }
    }
    form.onsubmit = (e) => {
      e.preventDefault();
      const text = input.value.trim();
      if (!text) {
        status.value = "메시지를 입력하세요.";
        return;
      }
      run(async () => {
        await rpc("post", r.room, text);
        input.value = "";
        await refresh();
      });
    };
    content.replaceChildren(
      sheetRow(
        r.title,
        "최근 100건",
        btn("새로고침", () => run(refresh)),
        leave(r),
      ),
      log,
      form,
    );
    await refresh();
  }
  run(list);
}
