import { client, currentMember } from "../../cloud";
import { createInbox, createFeed } from "./notifications.mjs";
import { mountInbox } from "./panel.mjs";
import {
  disablePush,
  enablePush,
  pushChannels,
  pushOwner,
  supported,
} from "./client";

const topics = new Map([
  ["mail", "메일"],
  ["note", "쪽지"],
  ["chat", "대화"],
  ["response", "폼 응답"],
  ["comment", "댓글"],
  ["signal", "활동"],
]);

export function mount(
  host: HTMLElement,
  ctx: { mode: string; query: string; userId: string | null },
): void | (() => void) {
  if (ctx.mode !== "notifications") return;
  const uid = ctx.userId;
  if (!uid || currentMember()?.id !== uid) {
    host.textContent = "로그인 후 내 알림을 확인하세요.";
    return;
  }
  const root = document.createElement("div");
  const panel = document.createElement("div");
  const refresh = document.createElement("button");
  refresh.type = "button";
  refresh.textContent = "새 알림 확인";
  const status = document.createElement("output");
  const note = document.createElement("output");
  root.append(panel, refresh, status, document.createElement("hr"), note);
  host.replaceChildren(root);
  let inbox: ReturnType<typeof createInbox>;
  try {
    inbox = createInbox(uid);
  } catch {
    root.textContent = "브라우저 저장소를 허용하고 다시 시도하세요.";
    return;
  }
  const unmount = mountInbox(panel, inbox, topics);
  const active = () => currentMember()?.id === uid && root.parentNode === host;
  const channels = () =>
    inbox.muted() ? [] : [...topics.keys()].filter(inbox.subscribed);
  let identity: string | undefined;
  const feed = createFeed(
    inbox,
    async (cursor: string | undefined, signal: AbortSignal) => {
      const selected = channels();
      if (!active() || !selected.length) return { events: [], cursor };
      if (!identity) {
        const { data, error } = await client
          .rpc("portal_identity")
          .abortSignal(signal);
        if (error || typeof data !== "string" || !data) throw Error();
        identity = data;
      }
      if (!active() || signal.aborted) return { events: [], cursor };
      let query = client
        .from("portal_letters")
        .select("id,channel,created_at")
        .eq("recipient", identity)
        .in("channel", selected)
        .order("created_at", { ascending: false })
        .order("id")
        .limit(100);
      if (cursor) query = query.gte("created_at", cursor);
      const { data, error } = await query.abortSignal(signal);
      if (error || !data || !active()) throw Error();
      const events = data
        .map((row) => ({
          id: row.id,
          topic: row.channel,
          at: Date.parse(row.created_at),
          title: "새 " + topics.get(row.channel) + " 알림",
        }))
        .filter((e) => e.at >= inbox.since(e.topic));
      return { events, cursor: data[0]?.created_at ?? cursor };
    },
  );
  let monitor: number | undefined;
  let alert: Notification | undefined;
  const toggleWatch = document.createElement("button");
  function stopWatch() {
    window.clearInterval(monitor);
    monitor = undefined;
    alert?.close();
    toggleWatch.textContent = "이 화면에서 알림 켜기";
    toggleWatch.setAttribute("aria-pressed", "false");
  }
  async function update(background = false) {
    if (refresh.disabled || !active()) return;
    if (!channels().length) {
      status.textContent = "수신할 주제를 선택하세요.";
      return;
    }
    refresh.disabled = true;
    status.textContent = "확인 중…";
    try {
      const changed = await feed.refresh();
      if (
        background &&
        changed &&
        monitor !== undefined &&
        active() &&
        channels().length &&
        Notification.permission === "granted"
      ) {
        alert?.close();
        try {
          alert = new Notification("OpenSpring", {
            body: "새 알림이 있습니다.",
            tag: "openspring-inbox",
          });
        } catch {
          stopWatch();
          note.textContent = "이 기기에서는 알림함을 직접 확인하세요.";
        }
      }
      status.textContent = changed
        ? "알림을 갱신했습니다."
        : "새 알림이 없습니다.";
    } catch {
      status.textContent = "알림을 가져오지 못했습니다. 다시 시도하세요.";
    } finally {
      refresh.disabled = false;
    }
  }
  refresh.onclick = () => void update();
  let previous = channels().join(",");
  let closed = false;
  let revoke: (() => Promise<void>) | undefined;
  if (supported()) {
    const section = document.createElement("section");
    const result = document.createElement("output");
    result.setAttribute("role", "status");
    const register = document.createElement("button"),
      remove = document.createElement("button");
    register.type = remove.type = "button";
    register.textContent = "푸시 등록·갱신";
    remove.textContent = "푸시 해제";
    section.append(
      "메일·쪽지·대화 중 구독한 주제를 이 기기로 받습니다. 등록하면 기기별 푸시 주소와 선택한 주제를 서버에 저장합니다. 브라우저 푸시 서비스에는 메시지 내용과 발신자를 보내지 않습니다. 주제를 추가하면 다시 등록하세요. ",
      register,
      remove,
      result,
    );
    root.append(section);
    const change = async (enable: boolean) => {
      if (!active() || closed || register.disabled) return;
      if (enable && !pushChannels(channels()).length) {
        result.textContent = "먼저 메일, 쪽지 또는 대화를 구독하세요.";
        return;
      }
      register.disabled = remove.disabled = true;
      result.textContent = "기기 설정 중…";
      try {
        if (enable) {
          await enablePush(client, uid, () => !closed && active(), channels);
          result.textContent = "이 기기에서 푸시를 받습니다.";
        } else {
          await disablePush(uid, client);
          result.textContent = "이 기기에서 푸시를 받지 않습니다.";
        }
      } catch {
        result.textContent = enable
          ? "등록에 실패했습니다. 알림 권한과 서버 연결을 확인하세요."
          : "기기와 서버의 해제 상태를 모두 확인하지 못했습니다.";
      } finally {
        register.disabled = remove.disabled = false;
      }
    };
    register.onclick = () => void change(true);
    revoke = () => change(false);
    remove.onclick = () => void change(false);
    if (pushOwner() === uid)
      result.textContent = "이 기기에 등록한 기록이 있습니다.";
  }
  if ("Notification" in window && window.isSecureContext) {
    note.textContent =
      "알림센터를 열어 둔 동안만 1분마다 확인합니다. 다른 화면으로 이동하면 종료됩니다.";
    stopWatch();
    toggleWatch.type = "button";
    toggleWatch.onclick = async () => {
      if (monitor !== undefined) return stopWatch();
      if (!channels().length) {
        status.textContent = "먼저 주제를 구독하세요.";
        return;
      }
      toggleWatch.disabled = true;
      try {
        if ((await Notification.requestPermission()) !== "granted") {
          status.textContent = "알림 권한이 없습니다.";
          return;
        }
        if (!active() || closed || !channels().length) return;
        toggleWatch.textContent = "이 화면 알림 끄기";
        toggleWatch.setAttribute("aria-pressed", "true");
        monitor = window.setInterval(() => {
          if (
            !active() ||
            !channels().length ||
            Notification.permission !== "granted"
          )
            return stopWatch();
          void update(true);
        }, 60000);
      } catch {
        status.textContent = "알림 권한을 확인하세요.";
      } finally {
        toggleWatch.disabled = false;
      }
    };
    root.append(toggleWatch);
  } else note.textContent = "이 브라우저에서는 알림함을 직접 확인하세요.";
  const off = inbox.watch(() => {
    const next = channels().join(",");
    if (next === previous) return;
    const removed = pushChannels(previous.split(",")).some(
      (v) => !channels().includes(v),
    );
    previous = next;
    if (!next) stopWatch();
    if (removed && revoke && pushOwner() === uid) void revoke();
    status.textContent = next
      ? "구독한 시점부터 알림을 받습니다."
      : "알림 수신이 꺼져 있습니다.";
  });
  function cleanup() {
    if (closed) return;
    closed = true;
    stopWatch();
    feed.stop();
    off();
    unmount();
    root.remove();
    subscription.unsubscribe();
  }
  const {
    data: { subscription },
  } = client.auth.onAuthStateChange((_event, session) => {
    if (session?.user.id !== uid) cleanup();
  });
  void update();
  return cleanup;
}
