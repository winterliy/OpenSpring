import type { SupabaseClient } from "@supabase/supabase-js";
type RequestRow = {
  ticket: string;
  alias: string | null;
  requested_at: string;
  mine: boolean;
  files: boolean;
};
export function closureQueue(host: HTMLElement, client: SupabaseClient) {
  const status = document.createElement("p"),
    list = document.createElement("section");
  status.setAttribute("role", "status");
  function button(text: string, fn: () => void) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = text;
    b.onclick = fn;
    return b;
  }
  const reload = button("신청 새로고침", () => void run("list"));
  host.append(
    "본인 신청만 처리합니다. 삭제 시 개인 자료는 복구할 수 없습니다. 공개 글과 이력, 상대가 받은 메시지는 유지됩니다.",
    reload,
    status,
    list,
  );
  let busy = false;
  async function run(op: "list" | "review" | "finish", row?: RequestRow) {
    if (busy) return;
    let confirmation: string | null = null;
    if (op === "finish" && row) {
      const suffix = row.ticket.slice(-8);
      confirmation = prompt(
        "최종 삭제할 신청 번호의 마지막 8자 " + suffix + " 를 입력하세요.",
      );
      if (
        confirmation !== suffix ||
        !confirm(
          (row.alias || row.ticket) + " 계정과 개인 자료를 영구 삭제할까요?",
        )
      )
        return;
    }
    busy = true;
    reload.disabled = true;
    list.inert = true;
    status.textContent = "처리 중…";
    try {
      const { data, error } = await client.rpc("review_closure", {
        op,
        token: row?.ticket ?? null,
        confirmation,
      });
      if (error) throw error;
      if (!host.isConnected) return;
      if (op !== "list") {
        list.replaceChildren();
        status.textContent =
          op === "finish"
            ? "삭제를 완료했습니다."
            : "검토를 기록했습니다. 새로고침 후 최종 처리할 수 있습니다.";
        return;
      }
      if (!Array.isArray(data)) throw Error();
      list.replaceChildren();
      status.textContent = data.length
        ? "오래된 순으로 최대 100건을 표시합니다."
        : "대기 중인 신청이 없습니다.";
      for (const item of data as RequestRow[]) {
        const card = document.createElement("article");
        card.className = "panel";
        card.textContent =
          (item.alias || "필명 없음") +
          " · " +
          new Date(item.requested_at).toLocaleString("ko-KR") +
          " · 신청 " +
          item.ticket.slice(-8) +
          " ";
        if (item.files)
          card.append(
            "소유한 파일이 있어 삭제를 보류합니다. 저장소에서 이전 여부를 검토하세요.",
          );
        else
          card.append(
            button(
              item.mine ? "최종 삭제" : "검토 확인",
              () => void run(item.mine ? "finish" : "review", item),
            ),
          );
        list.append(card);
      }
    } catch (e) {
      const msg = String((e as Error)?.message);
      status.textContent = msg.includes("RECENT_LOGIN")
        ? "비밀번호로 다시 로그인한 후 15분 안에 처리하세요."
        : msg.includes("STALE")
          ? "취소되었거나 이미 처리된 신청입니다."
          : "처리 상태를 확인하지 못했습니다. 권한과 신청 목록을 다시 확인하세요.";
    } finally {
      busy = false;
      reload.disabled = false;
      list.inert = false;
    }
  }
  void run("list");
}
