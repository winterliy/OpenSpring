import type { SupabaseClient, User } from "@supabase/supabase-js";

function localTime(value: unknown) {
  const date = new Date(typeof value === "string" ? value : "");
  return Number.isFinite(date.valueOf())
    ? date.toLocaleString("ko-KR")
    : "시각 미상";
}

export function mountDevices(
  host: HTMLElement,
  client: SupabaseClient,
  user: User,
) {
  const section = document.createElement("section");
  const control = document.createElement("button");
  control.type = "button";
  control.textContent = "기기별 로그인 기록 보기";
  const status = document.createElement("p");
  status.setAttribute("role", "status");
  const list = document.createElement("ol");
  section.append(control, status, list);
  host.append(section);

  // Fetch only on explicit request, never persist session metadata in browser storage.
  control.onclick = async () => {
    if (control.disabled || !section.isConnected) return;
    control.disabled = true;
    list.replaceChildren();
    status.textContent = "로그인 기록을 조회하고 있습니다.";
    try {
      const { data, error } = await client.rpc("account_devices");
      if (error || !Array.isArray(data)) throw new Error();
      if (!section.isConnected) return;
      const items = data.slice(0, 20).map((row) => {
        const item = document.createElement("li");
        item.textContent = [
          row.is_current === true ? "현재 세션" : "",
          row.platform,
          row.browser,
          localTime(row.signed_in_at),
        ]
          .filter(Boolean)
          .join(" · ");
        return item;
      });
      list.replaceChildren(...items);
      status.textContent = items.length
        ? "인증 서버에 남아 있는 최근 세션 최대 20개입니다. 로그아웃한 기기는 빠질 수 있으며 기기명은 브라우저 정보로 추정합니다."
        : "표시할 세션 기록이 없습니다.";
      control.textContent = "로그인 기록 새로고침";
    } catch {
      if (!section.isConnected) return;
      status.textContent = user.last_sign_in_at
        ? "기기 목록을 조회하지 못했습니다. 최근 로그인 · " +
          localTime(user.last_sign_in_at)
        : "기기 목록을 조회하지 못했습니다.";
      control.textContent = "로그인 기록 다시 시도";
    } finally {
      control.disabled = false;
    }
  };
}
