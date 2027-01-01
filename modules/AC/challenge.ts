import type { SupabaseClient, User } from "@supabase/supabase-js";

export async function secondStep(
  dialog: HTMLDialogElement,
  client: SupabaseClient,
  user: User,
) {
  const factors =
    user.factors?.filter(
      (f) => f.status === "verified" && f.factor_type === "totp",
    ) ?? [];
  if (!factors.length) return true;
  if (!dialog.open) return false;
  const form = document.createElement("form");
  form.innerHTML = `<label>인증 앱<select></select></label>
 <label class="field"><input required inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="one-time-code" placeholder=" "><span>인증번호 6자리</span></label>
 <output role="status"></output><button type="submit">인증 완료</button>`;
  dialog.querySelector("form")!.replaceWith(form);
  dialog.querySelector("h1")!.textContent = "2단계 인증";
  const select = form.querySelector("select")!;
  factors.forEach((f, i) =>
    select.add(new Option(f.friendly_name || "인증 앱 " + (i + 1), f.id)),
  );
  const input = form.querySelector("input")!,
    button = form.querySelector("button")!;
  input.focus();
  return new Promise<boolean>((resolve) => {
    const cancel = () => resolve(false);
    dialog.addEventListener("close", cancel, { once: true });
    form.onsubmit = async (event) => {
      event.preventDefault();
      if (button.disabled) return;
      button.disabled = true;
      try {
        const { error } = await client.auth.mfa.challengeAndVerify({
          factorId: select.value,
          code: input.value,
        });
        if (error) throw error;
        dialog.removeEventListener("close", cancel);
        resolve(dialog.open);
      } catch {
        form.querySelector("output")!.textContent =
          "인증에 실패했습니다. 새 번호를 확인하세요.";
        button.disabled = false;
        input.select();
      }
    };
  });
}
