import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { createElement, Eye, EyeOff, X } from "lucide";
import { modal } from "./blocks";
import "./login.css";

// Same publishable project configuration as cloud.ts. No persistent session
// or auth-state broadcasts until the password and enrolled TOTP both pass.
const api = "https://ajpopxowvacbpeovkokm.supabase.co";
const publicKey = "sb_publishable_yLhN2hFuK66cr2yG7THqZw_yZg23e6f";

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
</div>

 <output role="status"></output>
 <button type="submit"></button>
 <p class="signinSwitch"><span></span> <button type="button"></button></p></form><p class="signinNote"></p></div>`;
  d.prepend(close);
  const form = d.querySelector("form")!,
    [eye, submit, swap] = form.querySelectorAll("button"),
    [email, password] = form.querySelectorAll("input"),
    message = form.querySelector("output")!;
  const forgot = document.createElement("button");
  forgot.type = "button";
  forgot.className = "signinForgot";
  forgot.textContent = "비밀번호 찾기";
  form.append(forgot);
  let state: "login" | "register" | "reset" = "login";
  const progress = document.createElement("div");
  form.prepend(progress);
  const say = (text: string, bad = false) => {
    message.value = text;
    message.classList.toggle("bad", bad);
  };
  const reveal = (show: boolean) => {
    password.type = show ? "text" : "password";
    eye.setAttribute("aria-pressed", String(show));
    eye.replaceChildren(createElement(show ? EyeOff : Eye));
    eye.setAttribute("aria-label", show ? "비밀번호 숨기기" : "비밀번호 보기");
  };
  function mode(next: typeof state) {
    state = next;
    const login = state === "login",
      create = state === "register";
    forgot.hidden = !login;
    d.querySelector("h1")!.textContent = login
      ? native
        ? "관리자 로그인"
        : "다시 만나서 반갑습니다"
      : create
        ? "회원가입"
        : "비밀번호 재설정";
    progress.replaceChildren(...(login ? [] : [authSteps(0)]));
    swap.parentElement!.hidden = native && login;
    swap.textContent = login ? "회원가입" : "로그인";
    swap.previousElementSibling!.textContent = login
      ? "아직 계정이 없나요?"
      : "";
    password.disabled = password.closest<HTMLElement>(".secret")!.hidden =
      !login;
    password.value = "";
    password.autocomplete = "current-password";
    password.minLength = 8;
    email.readOnly = false;
    submit.hidden = false;
    submit.textContent = login
      ? "로그인"
      : create
        ? "가입 인증 메일 받기"
        : "복구 메일 받기";
    d.querySelector(".signinNote")!.textContent = login
      ? native
        ? "등록된 관리자 전용 이메일 계정만 사용할 수 있습니다."
        : "이 탭을 닫으면 로그아웃됩니다."
      : "이메일 확인 후 비밀번호를 설정합니다. 현재 Supabase 조직 팀원 주소로만 메일을 보낼 수 있습니다.";
    reveal(false);
    say("");
    email.focus();
  }
  swap.onclick = () => mode(state === "login" ? "register" : "login");
  forgot.onclick = () => mode("reset");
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
    if (submit.disabled || submit.hidden) return;
    const address = email.value.trim();
    submit.disabled = swap.disabled = forgot.disabled = true;
    email.readOnly = true;
    say("확인 중…");
    try {
      if (state !== "login") {
        const auth = recovery().auth;
        const redirect = new URL("./", location.href).href;
        const signup = state === "register";
        // Supabase requires a password at signup. Never retain this random value.
        const result = signup
          ? await auth.signUp({
              email: address,
              password: crypto.randomUUID() + crypto.randomUUID(),
              options: { emailRedirectTo: redirect },
            })
          : await auth.resetPasswordForEmail(address, { redirectTo: redirect });
        if (result.error) {
          say(
            result.error.status === 429
              ? "요청이 많습니다. 잠시 후 다시 시도하세요."
              : "메일을 요청할 수 없습니다. 주소와 발송 제한을 확인하세요.",
            true,
          );
          return;
        }
        if (result.data && "session" in result.data && result.data.session) {
          await auth.signOut({ scope: "local" });
          say(
            "이메일 인증 설정을 확인할 수 없습니다. 고객센터에 문의하세요.",
            true,
          );
          return;
        }
        progress.replaceChildren(authSteps(1));
        submit.hidden = true;
        say(
          (signup
            ? "가입할 수 있는 주소라면 인증 메일이 발송됩니다."
            : "등록된 주소라면 복구 메일이 발송됩니다.") +
            " 같은 브라우저에서 최신 링크를 여세요. 기존 회원은 비밀번호 찾기를 이용하세요.",
        );
        return;
      }
      const pending = createClient(api, publicKey, {
        auth: {
          storageKey: "os-login-" + crypto.randomUUID(),
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false,
        },
      });
      const { data, error } = await pending.auth.signInWithPassword({
        email: address,
        password: password.value,
      });
      if (error || !data.session) {
        say(
          error?.status === 429
            ? "요청이 많습니다. 잠시 후 다시 시도하세요."
            : "이메일 또는 비밀번호가 맞지 않습니다. 가입 직후라면 메일 인증을 확인하세요.",
          true,
        );
        password.select();
        return;
      }
      let transferred = false;
      try {
        if (!d.open) return;
        if (
          data.user.factors?.some(
            (f) => f.status === "verified" && f.factor_type === "totp",
          )
        ) {
          const { secondStep } = await import("./modules/AC/challenge");
          if (!(await secondStep(d, pending, data.user))) return;
        }
        const {
          data: { session },
        } = await pending.auth.getSession();
        if (!d.open || !session) return;
        const result = await client.auth.refreshSession({
          refresh_token: session.refresh_token,
        });
        if (result.error || !result.data.session) throw Error();
        transferred = true;
      } finally {
        if (!transferred) {
          await pending.auth.signOut({ scope: "local" });
          if (d.open) {
            d.close();
            alert("로그인을 완료할 수 없습니다. 다시 시도하세요.");
          }
        }
      }
      d.close();
    } catch {
      say("서버에 연결하지 못했습니다. 다시 시도하세요.", true);
    } finally {
      submit.disabled = swap.disabled = forgot.disabled = false;
      email.readOnly = !!submit.hidden;
    }
  };
  mode("login");
  email.focus();
}

export function authSteps(current: number) {
  const steps = document.createElement("ol");
  steps.className = "authSteps";
  steps.setAttribute("aria-label", "인증 진행 단계");
  for (const [i, label] of [
    "본인 확인",
    "인증 대기",
    "비밀번호 설정",
  ].entries()) {
    const item = document.createElement("li");
    item.textContent = label;
    if (i === current) item.setAttribute("aria-current", "step");
    steps.append(item);
  }
  return steps;
}
