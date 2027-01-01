import { client, currentMember } from "../../cloud";
import { mountShelf, mountSchedule } from "./shelf";
import { loadRows } from "./library";
import { mountChat } from "./chat";
import { mountSync } from "./sync";

type Context = { mode: string; query: string; userId: string | null };

export function mount(host: HTMLElement, ctx: Context): void | (() => void) {
  const kind = ctx.mode;
  if (kind !== "live" && kind !== "series" && kind !== "clip") return;
  const panel = document.createElement("details");
  const title = document.createElement("summary");
  title.textContent =
    kind === "live"
      ? "방송 일정과 대화"
      : kind === "clip"
        ? "세로 피드와 보관함"
        : "채널과 내 재생목록";
  const area = document.createElement("div");
  const status = document.createElement("output");
  const retry = document.createElement("button");
  retry.type = "button";
  retry.textContent = "다시 불러오기";
  retry.hidden = true;
  panel.append(title, status, retry, area);
  host.append(panel);
  let controller: AbortController | undefined;
  let detach: (() => void) | undefined;
  let loaded = false;
  const activeUser = () => (currentMember()?.id ?? null) === ctx.userId;
  const {
    data: { subscription },
  } = client.auth.onAuthStateChange((_event, session) => {
    if ((session?.user.id ?? null) !== ctx.userId) {
      stop();
      panel.open = false;
      status.textContent = "계정이 변경되었습니다. 화면을 다시 열어 주세요.";
    }
  });
  function stop() {
    controller?.abort();
    controller = undefined;
    detach?.();
    detach = undefined;
    area.replaceChildren();
    loaded = false;
  }
  async function refresh() {
    stop();
    if (!activeUser()) return;
    const request = new AbortController();
    controller = request;
    const signal = request.signal;
    retry.hidden = true;
    status.textContent = "목록을 불러오는 중…";
    try {
      const rows = await loadRows(
        kind as "live" | "clip" | "series",
        ctx.userId,
        signal,
        ctx.query,
      );
      if (signal.aborted || !activeUser()) return;
      const id = ctx.userId || "";
      if (kind === "live") {
        const actor = id
          ? await client.rpc("portal_identity").abortSignal(signal)
          : null;
        if (signal.aborted || !activeUser()) return;
        const select = document.createElement("select");
        select.setAttribute("aria-label", "방송 소개 선택");
        select.add(new Option("방송을 선택하세요", ""));
        const content = document.createElement("div");
        for (const row of rows)
          select.add(new Option(row.title + " · " + row.author, row.id));
        select.onchange = () => {
          detach?.();
          detach = undefined;
          content.replaceChildren();
          const row = rows.find((item) => item.id === select.value);
          if (!row) return;
          mountSchedule(content, row, actor?.data || "", id);
          detach = mountChat(content, row.id, ctx.userId);
        };
        area.append(select, content);
        if (rows.some((row) => row.id === ctx.query.toLowerCase())) {
          select.value = ctx.query.toLowerCase();
          select.dispatchEvent(new Event("change"));
        }
        status.textContent = rows.length
          ? actor?.error
            ? "작성자 확인 실패 · 일정 관리 불가"
            : "실제 송출과 실시간 재생은 중지되어 있습니다."
          : "등록된 방송 소개가 없습니다.";
      } else {
        const query = document.createElement("input");
        query.type = "search";
        query.placeholder = "채널 또는 영상 검색";
        query.setAttribute("aria-label", query.placeholder);
        query.value = /^[\da-f-]{36}$/i.test(ctx.query) ? "" : ctx.query;
        const list = document.createElement("div");
        area.append(query, list);
        detach = mountShelf(
          list,
          query,
          rows,
          kind as "clip" | "series",
          id,
          true,
        );
        status.textContent = rows.length ? "" : "등록된 영상이 없습니다.";
      }
      if (id)
        mountSync(area, id, () => {
          if (!signal.aborted) void refresh();
        });
      loaded = true;
    } catch {
      if (signal.aborted || !activeUser()) return;
      stop();
      retry.hidden = false;
      status.textContent = "목록을 가져오지 못했습니다.";
    }
  }
  panel.ontoggle = () => {
    if (!panel.open) {
      stop();
      return;
    }
    if (!loaded && !controller) void refresh();
  };
  retry.onclick = () => void refresh();
  return () => {
    subscription.unsubscribe();
    panel.ontoggle = null;
    stop();
    panel.remove();
  };
}
