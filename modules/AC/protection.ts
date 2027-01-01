import type { SupabaseClient, User } from "@supabase/supabase-js";

export function profileSnapshot(user: User) {
  return {
    email: user.email,
    emailConfirmedAt: user.email_confirmed_at,
    createdAt: user.created_at,
    lastSignInAt: user.last_sign_in_at,
  };
}

export function securityPanel(
  page: HTMLElement,
  user: User,
  client: SupabaseClient,
  notify: (message: string) => void,
) {
  const panel = document.createElement("details");
  panel.className = "accountProtection";
  panel.innerHTML = `<summary>계정 보안과 개인정보</summary>
    <p>계정의 최근 로그인 <time></time></p>
    <p>다른 세션을 종료해도 이미 발급된 접근 토큰은 만료될 때까지 유효할 수 있습니다. 이 탭과 기기에 저장한 초안은 유지됩니다.</p>
    <button type="button" data-others>다른 세션 로그아웃</button>
    <p role="status"></p>
    <p>기본 정보 파일에는 이메일, 인증일, 가입일, 최근 로그인 시각이 포함됩니다. 작성한 글과 개인 보관함은 포함되지 않습니다.</p>
    <button type="button" data-export>기본 정보 다운로드</button>
    <a href="#privacy">개인정보센터</a>`;
  const time = panel.querySelector("time")!;
  time.textContent = user.last_sign_in_at
    ? new Date(user.last_sign_in_at).toLocaleString("ko-KR")
    : "기록 없음";
  const revoke = panel.querySelector<HTMLButtonElement>("[data-others]")!;
  const output = panel.querySelector<HTMLElement>('[role="status"]')!;
  revoke.onclick = async () => {
    if (
      revoke.disabled ||
      !panel.isConnected ||
      !confirm("현재 세션을 제외한 모든 로그인 세션을 종료할까요?")
    )
      return;
    revoke.disabled = true;
    output.textContent = "종료 요청 중…";
    try {
      const { error } = await client.auth.signOut({ scope: "others" });
      if (error) throw error;
      output.textContent = "다른 세션의 갱신을 중단했습니다.";
    } catch {
      output.textContent = "종료하지 못했습니다. 다시 시도해 주세요.";
      revoke.disabled = false;
    }
  };
  panel.querySelector<HTMLButtonElement>("[data-export]")!.onclick = () => {
    if (!panel.isConnected) return;
    const blob = new Blob([JSON.stringify(profileSnapshot(user), null, 2)], {
      type: "application/json",
    });
    const anchor = document.createElement("a");
    anchor.href = URL.createObjectURL(blob);
    anchor.download = "openspring-account.json";
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(anchor.href), 30000);
    notify("개인정보가 포함된 파일입니다. 공용 기기에서는 사용 후 삭제하세요.");
  };
  panel.ontoggle = async () => {
    if (!panel.open) return;
    panel.ontoggle = null;
    try {
      const [devices, mfa, archive, privacy] = await Promise.all([
        import("./devices"),
        import("./mfa"),
        import("./export"),
        import("./privacy"),
      ]);
      if (!panel.isConnected) return;
      devices.mountDevices(panel, client, user);
      mfa.mountMfa(panel, client, user);
      archive.mountExport(panel, client, user);
      privacy.mountPrivacy(panel, client);
    } catch {
      notify("계정 도구를 열지 못했습니다. 새로고침 후 다시 시도하세요.");
    }
  };
  page.querySelector(".accountGrid > div:last-child")!.append(panel);
}
