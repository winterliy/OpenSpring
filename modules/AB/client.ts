import type { SupabaseClient } from "@supabase/supabase-js";
import { pushControls } from "./push.mjs";

const scope = () => new URL("./", location.href).href;
const ownerKey = () => "os:push-owner:" + scope();

export function pushOwner() {
  try {
    return localStorage.getItem(ownerKey());
  } catch {
    return null;
  }
}

export function supported() {
  return (
    window.isSecureContext &&
    "Notification" in window &&
    "PushManager" in window &&
    "serviceWorker" in navigator
  );
}

async function ownRegistration() {
  const base = scope();
  const worker = await navigator.serviceWorker.getRegistration(base);
  if (
    !worker?.pushManager ||
    worker.scope !== base ||
    worker.active?.scriptURL !== new URL("openspring-sw.js", base).href
  )
    throw Error("이 사이트의 알림 서비스가 아직 준비되지 않았습니다.");
  return worker;
}

async function invoke(client: SupabaseClient, body: Record<string, unknown>) {
  const { data, error } = await client.functions.invoke("notify", {
    body,
    timeout: 5000,
  });
  if (error || !data) throw Error("알림 서버 연결 실패");
  return data;
}

function applicationKey(value: unknown) {
  if (typeof value !== "string" || !/^B[A-Za-z0-9_-]{86}=?$/.test(value))
    throw Error("알림 키 오류");
  const key = Uint8Array.from(
    atob(value.replace(/-/g, "+").replace(/_/g, "/")),
    (c) => c.charCodeAt(0),
  );
  if (key.length !== 65 || key[0] !== 4) throw Error("알림 키 오류");
  return key;
}

export function pushChannels(topics: string[]) {
  return ["mail", "note", "chat"].filter((v) => topics.includes(v));
}

export async function enablePush(
  client: SupabaseClient,
  uid: string,
  active: () => boolean,
  channels: () => string[],
) {
  const selected = pushChannels(channels());
  const valid = () =>
    active() && selected.join() === pushChannels(channels()).join();
  if (!selected.length || !valid()) throw Error("수신 설정을 확인하세요.");
  // User activation must still be live at the permission request.
  if ((await Notification.requestPermission()) !== "granted")
    throw Error("알림 권한을 허용하세요.");
  const worker = await ownRegistration();
  const key = applicationKey((await invoke(client, { op: "key" })).key);
  if (!valid()) throw Error("수신 설정 변경");
  const existing = await worker.pushManager.getSubscription();
  if (existing && pushOwner() !== uid) {
    // Never rebind another signed-in account's endpoint to this user.
    if (!(await existing.unsubscribe()))
      throw Error("기존 기기 구독 해제 실패");
  }
  if (!valid()) throw Error("수신 설정 변경");
  const controls = pushControls({
    registration: worker,
    applicationServerKey: key,
    save: async (sub: PushSubscriptionJSON) => {
      if (!valid() || !sub.endpoint) throw Error("구독 변경");
      const { ok } = await invoke(client, {
        op: "save",
        endpoint: sub.endpoint,
        channels: selected,
      });
      if (ok !== true) throw Error("기기 등록 실패");
      if (!valid()) {
        // The view or account changed while the server committed.
        const current = await worker.pushManager.getSubscription();
        if (current?.endpoint === sub.endpoint) await current.unsubscribe();
        throw Error("구독 변경");
      }
      localStorage.setItem(ownerKey(), uid);
    },
    remove: async () => {},
  });
  await controls.enable();
}

// Local revocation wins even if the account has expired or the server is down.
// The server prunes expired endpoints after the push provider returns 404/410.
export async function disablePush(uid: string, client?: SupabaseClient) {
  if (pushOwner() !== uid) return;
  const worker = await ownRegistration();
  const sub = await worker.pushManager.getSubscription();
  if (pushOwner() !== uid) return;
  if (sub && !(await sub.unsubscribe())) throw Error("기기 구독 해제 실패");
  if (pushOwner() === uid) localStorage.removeItem(ownerKey());
  if (client && sub) {
    const { ok } = await invoke(client, {
      op: "remove",
      endpoint: sub.endpoint,
    });
    if (ok !== true) throw Error("서버 구독 해제 실패");
  }
}
