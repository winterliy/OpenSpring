import type { SupabaseClient } from "@supabase/supabase-js";

const labels = {
  open: "접수",
  resolved: "처리",
  appealed: "이의신청",
  final: "최종 답변",
};
type Phase = keyof typeof labels;
type Ticket = {
  id: string;
  phase: Phase;
  target: string;
  updated_at: string;
  assignment?: "mine" | "other" | "self" | "free";
  history?: { phase: Phase; note: string; time: string }[];
};

export function reports(
  host: HTMLElement,
  client: SupabaseClient,
  staff = false,
) {
  const root = document.createElement("section");
  root.className = "reportDesk";
  host.append(root);
  const status = document.createElement("p");
  status.setAttribute("role", "status");
  root.append(status);
  let busy = false;

  function button(name: string, run: () => void) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = name;
    b.onclick = () => {
      if (!busy) run();
    };
    return b;
  }
  async function call(
    params: Record<string, string>,
    done: (value: Ticket | Ticket[]) => void,
  ) {
    if (busy || !root.isConnected) return;
    busy = true;
    status.textContent = "확인 중…";
    root.setAttribute("aria-busy", "true");
    try {
      const { data, error } = await client
        .rpc("wiki_reports", params)
        .abortSignal(AbortSignal.timeout(12000));
      if (!root.isConnected) return;
      if (error) throw error;
      status.textContent = "";
      done(data);
    } catch (e) {
      const msg = (e as Error)?.message || "";
      status.textContent = msg.includes("STALE")
        ? "처리 상태가 바뀌었습니다. 목록을 새로고침하세요."
        : msg.includes("SLOW_DOWN")
          ? "30초 뒤 다시 접수하세요."
          : "신고 서비스를 이용할 수 없습니다. 로그인과 처리 권한을 확인하세요.";
    } finally {
      busy = false;
      root.removeAttribute("aria-busy");
    }
  }
  function form(row?: Ticket) {
    const f = document.createElement("form");
    if (!row) {
      const target = document.createElement("input");
      target.name = "subject";
      target.placeholder = "신고 대상 문서 제목 또는 게시물 주소";
      target.setAttribute("aria-label", target.placeholder);
      target.maxLength = 200;
      target.required = true;
      f.append(target);
    }
    const reason = document.createElement("textarea");
    reason.required = true;
    reason.maxLength = 1000;
    reason.placeholder = staff
      ? "신고자에게 공개되는 처리 사유"
      : "사유를 입력하세요. 개인 정보는 제외하세요.";
    reason.setAttribute("aria-label", reason.placeholder);
    const send = document.createElement("button");
    send.textContent = !row ? "신고 접수" : staff ? "답변 등록" : "이의신청";
    f.append(reason, send);
    f.onsubmit = (ev) => {
      ev.preventDefault();
      const params: Record<string, string> = {
        op: !row ? "submit" : staff ? "resolve" : "appeal",
        reason: reason.value.trim(),
      };
      if (row) Object.assign(params, { ticket: row.id, expected: row.phase });
      else params.subject = f.querySelector("input")!.value.trim();
      if (!params.reason || params.subject === "") {
        status.textContent = "대상과 사유를 공백 없이 입력하세요.";
        return;
      }
      void call(params, (data) => {
        if (Array.isArray(data)) return;

        detail(data);
      });
    };
    return f;
  }
  function detail(row: Ticket) {
    const h = document.createElement("h3");
    h.textContent = row.target;
    root.replaceChildren(
      button("목록 새로고침", () => list()),
      h,
      status,
    );
    for (const item of row.history || []) {
      const p = document.createElement("p");
      p.textContent =
        labels[item.phase] +
        " · " +
        new Date(item.time).toLocaleString("ko-KR") +
        "\n" +
        item.note;
      root.append(p);
    }
    if (!staff) {
      if (row.phase === "resolved") root.append(form(row));
      return;
    }
    if (row.phase !== "open" && row.phase !== "appealed") return;
    if (row.assignment === "self" || row.assignment === "other") {
      status.textContent =
        row.assignment === "self"
          ? "본인 신고는 직접 처리할 수 없습니다."
          : "다른 관리자가 검토 중입니다.";
      return;
    }
    const mine = row.assignment === "mine";
    root.append(
      button(
        mine ? "담당 해제" : "내가 맡기",
        () =>
          void call(
            {
              op: mine ? "release" : "claim",
              ticket: row.id,
              expected: row.phase,
            },
            (value) => {
              if (!Array.isArray(value)) detail(value);
            },
          ),
      ),
    );
    if (mine) root.append(form(row));
  }
  function list(prior?: Ticket) {
    const params: Record<string, string> = { op: staff ? "queue" : "mine" };
    if (prior)
      Object.assign(params, { prior: prior.updated_at, ticket: prior.id });
    void call(params, (rows) => {
      if (!Array.isArray(rows)) return;
      if (!prior) {
        root.replaceChildren(
          status,
          button("새로고침", () => list()),
        );
        if (!staff)
          root.append(
            button("새 신고", () => {
              root.replaceChildren(
                button("목록으로", () => list()),
                status,
                form(),
              );
            }),
          );
      }
      root.querySelector(".moreCases")?.remove();
      for (const row of rows.slice(0, 20)) {
        const open = button(labels[row.phase] + " · " + row.target, () => {
          void call({ op: "read", ticket: row.id }, (value) => {
            if (Array.isArray(value)) return;

            detail(value);
          });
        });
        open.className = "caseRow";
        root.append(open);
      }
      if (!prior && !rows.length)
        status.textContent = "접수된 신고가 없습니다.";
      if (rows.length > 20) {
        const cursor = rows[19];
        const more = button("더 보기", () => list(cursor));
        more.className = "moreCases";
        root.append(more);
      }
    });
  }
  root.append(button("새로고침", () => list()));
  list();
}
