import type { SupabaseClient, User } from "@supabase/supabase-js";

export function mountMfa(
  host: HTMLElement,
  client: SupabaseClient,
  user: User,
) {
  const box = document.createElement("details");
  const summary = document.createElement("summary");
  summary.textContent = "인증 앱으로 2단계 인증";
  const status = document.createElement("p");
  status.setAttribute("role", "status");
  const content = document.createElement("div");
  box.append(summary, status, content);
  host.append(box);
  const { mfa } = client.auth;
  let busy = false;
  const active = () => box.isConnected && box.open;

  async function run(action: () => Promise<void>) {
    if (busy || !active()) return;
    busy = true;
    content.inert = true;
    status.textContent = "확인 중…";
    try {
      const { data, error } = await client.auth.getSession();
      if (error || data.session?.user.id !== user.id) {
        content.replaceChildren();
        status.textContent =
          "로그인 상태가 변경됐습니다. 계정을 다시 열어 주세요.";
        return;
      }
      if (active()) await action();
    } catch {
      status.textContent =
        "인증 요청에 실패했습니다. 연결 상태와 인증 설정을 확인하세요.";
    } finally {
      busy = false;
      content.inert = false;
    }
  }

  function button(label: string, action: () => Promise<void>) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = label;
    b.onclick = () => void run(action);
    content.append(b);
  }

  function promptCode(factorId: string, enrolling: boolean, remove = false) {
    const form = document.createElement("form");
    const input = document.createElement("input");
    input.required = true;
    input.inputMode = "numeric";
    input.autocomplete = "one-time-code";
    input.pattern = "[0-9]{6}";
    input.maxLength = 6;
    input.placeholder = "6자리 인증번호";
    input.setAttribute("aria-label", input.placeholder);
    const submit = document.createElement("button");
    submit.type = "submit";
    submit.textContent = remove
      ? "인증 후 해제"
      : enrolling
        ? "등록 완료"
        : "현재 세션 인증";
    form.append(input, submit);
    content.append(form);
    form.onsubmit = (e) => {
      e.preventDefault();
      if (!form.reportValidity()) return;
      void run(async () => {
        const code = input.value;
        input.value = "";
        const result = await mfa.challengeAndVerify({ factorId, code });
        if (result.error) {
          status.textContent = "인증번호를 확인하고 새 번호로 다시 시도하세요.";
          return;
        }
        content.replaceChildren();
        if (remove) {
          if (!active()) return;
          const { error } = await mfa.unenroll({ factorId });
          await load(
            error ? "해제하지 못했습니다." : "인증 앱을 해제했습니다.",
          );
        } else
          await load(
            enrolling
              ? "인증 앱을 등록했습니다."
              : "현재 세션 인증을 마쳤습니다.",
          );
      });
    };
    button("취소", async () => {
      if (enrolling) {
        content.replaceChildren();
        await mfa.unenroll({ factorId });
      }
      await load();
    });
  }

  async function load(message = "") {
    const { data, error } = await mfa.listFactors();
    if (!active()) return;
    content.replaceChildren();
    if (error) {
      status.textContent = "인증 앱 목록을 가져올 수 없습니다.";
      button("다시 시도", () => load());
      return;
    }
    status.textContent =
      message ||
      (data.totp.length ? "등록한 인증 앱" : "등록한 인증 앱이 없습니다.");
    for (const f of data.all.filter((f) => f.factor_type === "totp")) {
      const title = document.createElement("p");
      title.textContent =
        (f.friendly_name || "인증 앱") +
        (f.status === "verified" ? "" : " · 등록 미완료");
      content.append(title);
      if (f.status !== "verified") {
        button("미완료 등록 삭제", async () => {
          const { error } = await mfa.unenroll({ factorId: f.id });
          await load(
            error ? "삭제하지 못했습니다." : "미완료 등록을 삭제했습니다.",
          );
        });
        continue;
      }
      for (const remove of [false, true]) {
        button(remove ? "인증 앱 해제" : "인증번호 입력", async () => {
          content.replaceChildren();
          status.textContent = remove
            ? "해제할 앱의 인증번호를 입력하세요."
            : "인증 앱의 번호를 입력하세요.";
          promptCode(f.id, false, remove);
        });
      }
    }
    button("인증 앱 추가", async () => {
      const result = await mfa.enroll({
        factorType: "totp",
        issuer: "OpenSpring",
        friendlyName: "OpenSpring " + new Date().toISOString(),
      });
      if (result.error) {
        status.textContent =
          "등록할 수 없습니다. 기존 인증 앱이 있다면 먼저 현재 세션을 인증하세요.";
        return;
      }
      if (!active()) return;
      const { id, totp } = result.data;
      content.replaceChildren();
      status.textContent =
        "인증 앱에서 QR을 스캔한 뒤 번호를 입력하세요. 등록 키는 공유하지 마세요.";
      const qr = document.createElement("img");
      qr.alt = "인증 앱 등록 QR 코드";
      qr.width = 180;
      if (totp.qr_code.startsWith("data:image/svg+xml")) qr.src = totp.qr_code;
      const manual = document.createElement("details");
      const label = document.createElement("summary");
      label.textContent = "직접 입력할 등록 키";
      manual.append(label, document.createTextNode(totp.secret));
      content.append(qr, manual);
      promptCode(id, true);
    });
  }
  box.ontoggle = () => {
    content.replaceChildren();
    status.textContent = "";
    if (box.open) void run(() => load());
  };
}
