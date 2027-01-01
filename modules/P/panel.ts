export type Operation = (
  op: string,
  arg?: string,
  heading?: string,
  content?: string,
) => Promise<unknown>;
type Item = {
  alias: string;
  grade: string;
  subject: string;
  publish_at: string;
  id: string;
};
export function controls(
  page: HTMLElement,
  room: { kind: string; approval?: boolean; skin?: string },
  owner: boolean,
  run: Operation,
) {
  const blog = room.kind === "blog";
  const panel = document.createElement("details");
  panel.className = "spaceManager";
  panel.innerHTML =
    '<summary></summary><div class="spaceActions"></div><output role="status"></output><div class="spaceRoster"></div>';
  panel.querySelector("summary")!.textContent = blog
    ? "스킨 및 예약 발행"
    : "가입 심사 및 운영진";
  const actions = panel.querySelector<HTMLElement>(".spaceActions")!,
    list = panel.querySelector<HTMLElement>(".spaceRoster")!,
    note = panel.querySelector("output")!;
  page.append(panel);
  let busy = false;
  async function perform(job: () => Promise<void>) {
    if (busy) return;
    busy = true;
    panel.setAttribute("aria-busy", "true");
    note.value = "처리 중…";
    try {
      await job();
    } catch {
      list.replaceChildren();
      note.value =
        "처리하지 못했습니다. 권한과 최신 상태를 확인한 뒤 다시 시도하세요.";
    } finally {
      busy = false;
      panel.removeAttribute("aria-busy");
    }
  }
  function button(host: HTMLElement, text: string, job: () => Promise<void>) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = text;
    b.onclick = () => void perform(job);
    host.append(b);
    return b;
  }
  const size = 50;
  let offset = 0;
  async function refresh(start = offset): Promise<void> {
    const rows = await run(blog ? "queue" : "roster", String(start));
    if (!Array.isArray(rows)) throw Error("INVALID_PAGE");
    // A concurrent approval or cancellation can remove the last page.
    if (start && !rows.length) return refresh(0);
    offset = start;
    const items = rows.slice(0, size) as Item[];
    list.replaceChildren();
    if (!items.length) {
      note.value = blog
        ? "예약된 글이 없습니다."
        : "표시할 회원이나 가입 신청이 없습니다.";
      return;
    }
    const pageLabel = start / size + 1 + "페이지 · ";
    note.value =
      pageLabel +
      (blog
        ? "발행 예정 " + items.length + "건"
        : "가입 대기 " +
          items.filter((i) => i.grade === "pending").length +
          "명");
    for (const item of items) {
      const line = document.createElement("div");
      const label = document.createElement("span");
      line.append(label);
      const act = (title: string, op: string) =>
        button(line, title, async () => {
          if (op === "cancel" && !confirm("예약 글을 삭제할까요?")) {
            note.value = "예약을 유지합니다.";
            return;
          }
          await run(op, blog ? item.id : item.alias);
          await refresh();
        });
      if (blog) {
        label.textContent =
          new Date(item.publish_at).toLocaleString("ko-KR") +
          " · " +
          item.subject;
        act("예약 취소", "cancel");
      } else {
        label.textContent =
          item.alias +
          " · " +
          (item.grade === "pending"
            ? "가입 대기"
            : item.grade === "staff"
              ? "운영진"
              : "회원");
        if (item.grade === "pending") {
          act("승인", "accept");
          act("거절", "reject");
        } else if (owner) {
          if (item.grade === "staff") act("운영진 해제", "demote");
          else act("운영진 지정", "promote");
        }
      }
      list.append(line);
    }
    if (start || rows.length > size) {
      const nav = document.createElement("nav");
      nav.className = "spaceActions";
      nav.setAttribute(
        "aria-label",
        blog ? "예약 글 페이지" : "회원 목록 페이지",
      );
      if (start) button(nav, "이전", () => refresh(start - size));
      if (rows.length > size) button(nav, "다음", () => refresh(start + size));
      list.append(nav);
    }
  }
  if (blog) {
    const select = document.createElement("select");
    select.setAttribute("aria-label", "블로그 스킨");
    for (const [value, name] of Object.entries({
      plain: "기본",
      forest: "숲",
      ocean: "바다",
      plum: "자두",
    }))
      select.add(new Option(name, value));
    select.value = room.skin || "plain";
    actions.append(select);
    button(actions, "스킨 적용", async () => {
      const skin = select.value;
      await run("skin", skin);
      page.dataset.skin = skin;
      note.value = "스킨을 적용했습니다.";
    });
    const f = document.createElement("form");
    f.className = "memberFields";
    f.innerHTML =
      '<label>예약 제목<input required maxlength="150"></label><label>본문<textarea rows="4" required maxlength="6000"></textarea></label><label>이 기기의 현지 발행 시각<input type="datetime-local" required></label><small>1년 이내의 시각을 선택하세요. 발행 시각부터 누구나 읽을 수 있습니다.</small><button type="submit">발행 예약</button>';
    const [title, time] = f.querySelectorAll("input"),
      body = f.querySelector("textarea")!;
    f.onsubmit = (e) => {
      e.preventDefault();
      void perform(async () => {
        const date = new Date(time.value);
        if (
          !(date.getTime() > Date.now()) ||
          !title.value.trim() ||
          !body.value.trim()
        ) {
          note.value = "제목, 본문, 미래 시각을 확인하세요.";
          return;
        }
        await run(
          "schedule",
          date.toISOString(),
          title.value.trim(),
          body.value.trim(),
        );
        f.reset();
        await refresh();
      });
    };
    panel.insertBefore(f, note);
  } else if (owner) {
    const title = () =>
      room.approval ? "즉시 가입으로 전환" : "승인제로 전환";
    const b = button(actions, title(), async () => {
      if (
        room.approval &&
        !confirm("대기 신청을 모두 취소하고 즉시 가입으로 바꿀까요?")
      ) {
        note.value = "승인제를 유지합니다.";
        return;
      }
      await run("approval", String(!room.approval));
      room.approval = !room.approval;
      b.textContent = title();
      await refresh();
    });
  }
  button(actions, "새로고침", refresh);
  panel.ontoggle = () => {
    if (panel.open) void perform(refresh);
  };
}
