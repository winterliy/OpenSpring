import type { SupabaseClient } from "@supabase/supabase-js";

export function mountPrivacy(host: HTMLElement, client: SupabaseClient) {
  const details = document.createElement("details");
  details.innerHTML = `<summary>이용 조건·개인정보와 탈퇴</summary>
 <p>본인이 공개할 권리가 있는 자료만 게시하세요. 게시한 문서와 토론에는 필명과 시각이 표시됩니다. 탈퇴해도 공개 글과 편집 이력이 남을 수 있습니다.</p>
 <p>로그인과 회원 자료 저장에는 Supabase를 사용합니다. 로그아웃 후에도 이 기기의 초안과 검색 기록이 남습니다. 공용 기기에서는 필요한 자료를 내보내고 브라우저의 사이트 데이터를 지워 주세요.</p>
 <p>비밀번호 로그인 후 15분 안에 신청하세요. 관리자 계정은 신청할 수 없습니다. 운영자가 신청을 검토하며 소유 파일이 있으면 처리가 보류됩니다. 상대에게 전송된 메시지와 공개 기여는 유지됩니다. 삭제가 처리되면 계정과 개인 자료를 되돌리지 못할 수 있습니다. 신청만으로 즉시 삭제되지는 않습니다.</p>
 <button type="button" data-status>탈퇴 신청 상태 확인</button>
 <button type="button" data-action hidden></button>
 <p role="status"></p>`;
  host.append(details);
  const status = details.querySelector("p[role]")!;
  const [check, action] = details.querySelectorAll("button");
  let pending = false;
  async function update(op: "status" | "request" | "cancel") {
    if (check.disabled || !details.isConnected) return;
    if (
      op === "request" &&
      !confirm("개인 자료를 백업하셨나요? 계정 삭제 검토를 신청할까요?")
    )
      return;
    check.disabled = action.disabled = true;
    try {
      const { data, error } = await client.rpc("account_closure", {
        operation: op,
      });
      if (
        error?.message?.includes("RECENT_LOGIN") ||
        error?.message?.includes("PROTECTED_ACCOUNT")
      ) {
        status.textContent = error.message.includes("RECENT_LOGIN")
          ? "비밀번호로 다시 로그인한 후 15분 안에 신청하세요."
          : "관리자 또는 인증되지 않은 계정은 탈퇴할 수 없습니다.";
        return;
      }
      if (error || typeof data !== "boolean") throw Error();
      pending = data;
      status.textContent = pending
        ? "신청을 접수했습니다. 최종 삭제 전까지 취소할 수 있습니다."
        : "대기 중인 신청이 없습니다.";
      action.textContent = pending ? "탈퇴 신청 취소" : "탈퇴 신청";
      action.hidden = false;
    } catch {
      action.hidden = true;
      status.textContent =
        "신청 상태를 확인할 수 없습니다. 고객센터에 문의하세요.";
    } finally {
      check.disabled = action.disabled = false;
    }
  }
  check.onclick = () => void update("status");
  action.onclick = () => void update(pending ? "cancel" : "request");
}
