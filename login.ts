import type { SupabaseClient } from "@supabase/supabase-js";
import { createElement, Eye, EyeOff, X } from "lucide";
import { modal } from "./blocks";
import "./login.css";

const field = (name: string, input: string) =>
  `<label class="field"><input placeholder=" " ${input}><span>${name}</span></label>`;

export function loginDialog(
  client: SupabaseClient,
  native: boolean,
  recovery: () => SupabaseClient,
) {
  const d = modal("로그인", "member signin");
  const close = d.querySelector("button")!;
  close.replaceChildren(createElement(X));
  close.setAttribute("aria-label", "닫기");
  close.className = "signinClose";
  d.setAttribute("aria-labelledby", "signinTitle");
  d.innerHTML = `<div class="signinBox"><img src="./brand/openspring.svg" alt="OpenSpring" class="wordmark"><h1 id="signinTitle"></h1><form>
 <div class="fields">${field("이메일", 'type="email" name="email" required autocomplete="username"')}
 <div class="secret">${field("비밀번호", 'type="password" name="password" required')}<button type="button"></button></div>
 ${field("비밀번호 확인", 'type="password" name="confirm" required autocomplete="new-password"')}</div>
 <p class="rule">비밀번호는 12자 이상으로 정하세요.</p>
 <output role="status"></output>
 <button type="submit"></button>
 <p class="signinSwitch"><span></span> <button type="button"></button></p></form><p class="signinNote"></p></div>`;
  d.prepend(close);
  const form = d.querySelector("form")!,
    [eye, submit, swap] = form.querySelectorAll("button"),
    [email, password, confirmation] = form.querySelectorAll("input"),
    message = form.querySelector("output")!;
  const forgot = document.createElement("button");
  forgot.type = "button";
  forgot.className = "signinForgot";
  forgot.textContent = "비밀번호 찾기";
  form.append(forgot);
  forgot.onclick = async () => {
    if (!email.reportValidity()) return;
    forgot.disabled = true;
    try {
      const { error } = await recovery().auth.resetPasswordForEmail(
        email.value.trim(),
        { redirectTo: new URL("./", location.href).href },
      );
      say(
        error
          ? "메일을 요청할 수 없습니다. 잠시 후 다시 시도하세요."
          : "등록된 주소라면 복구 메일이 발송됩니다. 같은 브라우저에서 최신 링크를 여세요.",
        !!error,
      );
    } finally {
      forgot.disabled = false;
    }
  };
  let create = false;
  const say = (text: string, bad = false) => {
    message.value = text;
    message.classList.toggle("bad", bad);
  };
  const reveal = (show: boolean) => {
    password.type = show ? "text" : "password";
    eye.replaceChildren(createElement(show ? EyeOff : Eye));
    eye.setAttribute("aria-label", show ? "비밀번호 숨기기" : "비밀번호 보기");
  };
  function mode(joining: boolean) {
    create = joining;
    forgot.hidden = joining;
    d.querySelector("h1")!.textContent = native
      ? "관리자 로그인"
      : create
        ? "회원가입"
        : "로그인";
    swap.textContent = create ? "로그인" : "회원가입";
    swap.previousElementSibling!.textContent = create
      ? "이미 계정이 있나요?"
      : "아직 계정이 없나요?";
    confirmation.disabled = confirmation.parentElement!.hidden = !create;
    confirmation.value = "";
    d.querySelector<HTMLElement>(".rule")!.hidden = !create;
    password.minLength = create ? 12 : 8;
    password.autocomplete = create ? "new-password" : "current-password";
    submit.textContent = create ? "가입 인증 메일 받기" : "로그인";
    d.querySelector(".signinNote")!.textContent = native
      ? "등록된 관리자 전용 이메일 계정만 사용할 수 있습니다."
      : create
        ? "인증 메일은 현재 Supabase 조직 팀원에게만 발송됩니다. 인증을 마치면 바로 문서를 편집할 수 있습니다."
        : "로그인은 이 탭에서만 유지되며, 탭을 닫으면 로그아웃됩니다.";
    reveal(false);
    say("");
  }
  swap.parentElement!.hidden = native;
  swap.onclick = () => {
    mode(!create);
    (email.value ? password : email).focus();
  };
  eye.onclick = () => {
    reveal(password.type === "password");
    password.focus();
  };
  const caps = "Caps Lock이 켜져 있습니다.";
  password.onkeyup = (e) => {
    if (e.getModifierState?.("CapsLock")) say(caps);
    else if (message.value === caps) say("");
  };
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (submit.disabled) return;
    if (create && password.value !== confirmation.value) {
      say("비밀번호가 서로 다릅니다. 다시 입력하세요.", true);
      confirmation.focus();
      return;
    }
    const fields = { email: email.value.trim(), password: password.value };
    submit.disabled = swap.disabled = true;
    say("확인 중…");
    try {
      const { data, error } = create
        ? await client.auth.signUp({
            ...fields,
            options: { emailRedirectTo: new URL("./", location.href).href },
          })
        : await client.auth.signInWithPassword(fields);
      if (error) {
        say(
          error.status === 429
            ? "요청이 많습니다. 잠시 후 다시 시도하세요."
            : create
              ? "인증 메일을 보내지 못했습니다. 발송 가능한 주소인지, 비밀번호가 12자 이상인지 확인하세요."
              : "이메일 또는 비밀번호가 맞지 않습니다. 가입 직후라면 메일 인증을 마쳤는지 확인하세요.",
          true,
        );
        if (!create) password.select();
        return;
      }
      if (data.session) {
        d.close();
        return;
      }
      password.value = confirmation.value = "";
      say(
        "인증 메일을 보냈습니다. 메일의 링크를 연 뒤 이 탭에서 로그인하세요.",
      );
    } catch {
      say("서버에 연결하지 못했습니다. 다시 시도하세요.", true);
    } finally {
      submit.disabled = swap.disabled = false;
    }
  };
  mode(false);
  email.focus();
}
