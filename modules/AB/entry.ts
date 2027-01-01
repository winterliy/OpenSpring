import { client, currentMember } from "../../cloud";
import { createInbox, createFeed } from "./notifications.mjs";
import { mountInbox } from "./panel.mjs";
import { pushControls } from "./push.mjs";

const topics = new Map([
  ["mail", "메일"],
  ["note", "쪽지"],
  ["chat", "대화"],
  ["response", "폼 응답"],
  ["comment", "댓글"],
  ["signal", "활동"],
]);

type PushConfig = {
  registration: ServiceWorkerRegistration;
  applicationServerKey: Uint8Array;
  save: (
    user: string,
    sub: PushSubscriptionJSON,
    channels: string[],
  ) => Promise<void>;
  remove: (user: string, endpoint?: string) => Promise<void>;
};
let push: PushConfig | undefined;
// MAIN supplies authenticated, device-scoped callbacks after configuring its worker.
export function configurePush(config?: PushConfig) {
  push = config;
}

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
  const config = push;
  let revoke: (() => Promise<void>) | undefined;
  if (config && config.registration.pushManager) {
    const controls = pushControls({
      ...config,
      save: async (sub: PushSubscriptionJSON) => {
        if (closed || !active() || !channels().length) throw Error();
        const selection = channels();
        await config.save(uid, sub, selection);
        if (
          closed ||
          !active() ||
          selection.some((t) => !channels().includes(t))
        ) {
          await config.remove(uid, sub.endpoint);
          throw Error("알림 설정이 변경되었습니다.");
        }
      },
      remove: (endpoint?: string) => config.remove(uid, endpoint),
    });
    const toggle = async (enable: boolean) => {
      if (!active()) return;
      if (enable && !channels().length) {
        note.textContent = "먼저 주제를 구독하세요.";
        return;
      }
      try {
        if (enable) await controls.enable();
        else await controls.disable();
        note.textContent = enable
          ? "푸시를 등록했습니다."
          : "푸시를 해제했습니다.";
      } catch {
        note.textContent = "푸시 설정 실패. 권한을 확인하고 다시 시도하세요.";
      }
    };
    revoke = () => toggle(false);
    for (const enable of [true, false]) {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = enable ? "푸시 등록" : "푸시 해제";
      b.onclick = () => toggle(enable);
      root.append(b);
    }
  } else if ("Notification" in window && window.isSecureContext) {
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
    const removed = previous
      .split(",")
      .some((v) => v && !channels().includes(v));
    previous = next;
    if (!next) stopWatch();
    if (removed && revoke) void revoke();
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
