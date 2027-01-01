import "./auth/auth.css";
import { names as hubNames } from "./catalog";
import { profile } from "./my";
import { manage } from "./admin";
import { createClient, type User } from "@supabase/supabase-js";
import { modal, btn, toast } from "./blocks";
import { parse, url } from "./wiki";
import type { Doc } from "./portal";
import { adminLogin } from "./admin";
import "./cloud.css";

const api = "https://ajpopxowvacbpeovkokm.supabase.co";
const publicKey = "sb_publishable_yLhN2hFuK66cr2yG7THqZw_yZg23e6f";
export const currentMember = () => user;
export const client = createClient(api, publicKey, {
  auth: {
    storage: sessionStorage,
    flowType: "pkce",
    detectSessionInUrl: false,
  },
});
type Entry = {
  title: string;
  revision: number;
  source: string;
  summary: string;
  author: string;
  edited_at: string;
};
const live = new Map<string, Entry>();
let user: User | null = null;
let online = false;
function refreshAccount() {
  document.querySelectorAll<HTMLElement>("[data-account]").forEach((el) => {
    el.textContent = user
      ? "내 계정"
      : el.closest(".login")
        ? "OpenSpring 로그인"
        : "로그인";
    el.onclick = () => account();
  });
  profile();
}
export async function mountAccount() {
  const button = btn("로그인", () => account(location.hash === "#admin"));
  button.dataset.account = "";
  document.querySelector(".top")!.append(button);
  client.auth.onAuthStateChange((event, session) => {
    const previous = user?.id;
    user = session?.user || null;
    if (
      [
        "#admin",
        "#memo",
        ...Object.keys(hubNames).map((k) => "#" + k),
        "#calendar",
        "#keep",
        "#account",
        "#blog",
        "#cafe",
      ].includes(location.hash.split("/")[0]) &&
      event !== "INITIAL_SESSION" &&
      previous !== user?.id
    )
      setTimeout(() => {
        if (
          [
            "#admin",
            "#memo",
            ...Object.keys(hubNames).map((k) => "#" + k),
            "#calendar",
            "#keep",
            "#account",
            "#blog",
            "#cafe",
          ].includes(location.hash.split("/")[0])
        )
          window.dispatchEvent(new Event("hashchange"));
      }, 0);
    refreshAccount();
  });
}
export function administrator(main: HTMLElement, posts: Doc[]) {
  if (user) {
    manage(
      main,
      client,
      posts.map((p) => p.Title).sort((a, b) => a.localeCompare(b, "ko")),
      () => account(true),
    );
    return;
  }
  adminLogin(main, () => account(true));
}
export function showAccount() {
  refreshAccount();
  if (online && location.hash !== "#admin") {
    const notice = document.createElement("div");
    notice.hidden = true;
    notice.className = "cloudNotice";
    document.querySelector("main")!.prepend(notice);
    client
      .from("wiki_policy")
      .select("notice,paused")
      .single()
      .then(({ data }) => {
        if (!data || !notice.isConnected) return;
        notice.textContent = [
          data.paused ? "일반 회원의 문서 편집이 일시 중지됐습니다." : "",
          data.notice,
        ]
          .filter(Boolean)
          .join(" · ");
        notice.hidden = !notice.textContent;
      });
  }
  if (!online) {
    const alert = document.createElement("div");
    alert.className = "cloudNotice";
    alert.textContent =
      "서버 연결 실패 · 백업 문서를 표시합니다. 게시하려면 새로고침하세요.";
    document.querySelector("main")!.prepend(alert);
  }
}
export async function loadWiki() {
  try {
    const fresh: Entry[] = [];
    for (let offset = 0; ; offset += 100) {
      const { data, error } = await client
        .from("wiki_current")
        .select("*")
        .order("title")
        .range(offset, offset + 99)
        .abortSignal(AbortSignal.timeout(6500));
      if (error || !data) throw error;
      fresh.push(...data);
      if (data.length < 100) break;
    }
    if (!fresh.length) throw Error("empty");
    const docs: Doc[] = [];
    for (const row of fresh) {
      live.set(row.title, row);

      const doc = {
        ...parse(row.source),
        Title: row.title,
        Source: row.source,
        Path: "",
        Date: row.edited_at,
      };
      docs.push(doc);
    }
    online = true;
    try {
      localStorage.osWikiCache = JSON.stringify(fresh);
    } catch {
      /* Storage unavailable */
    }
    return docs.sort((a, b) => Date.parse(b.Date) - Date.parse(a.Date));
  } catch {
    try {
      return JSON.parse(localStorage.osWikiCache || "[]").map((row: Entry) => ({
        ...parse(row.source),
        Title: row.title,
        Source: row.source,
        Path: "",
        Date: row.edited_at,
      })) as Doc[];
    } catch {
      return [] as Doc[];
    }
  }
}
export async function changesFeed() {
  if (!online) return [];
  const { data, error } = await client
    .from("wiki_revisions")
    .select("title,summary,author,edited_at,revision")
    .neq("author", "OpenSpring")
    .order("edited_at", { ascending: false })
    .limit(300);
  if (error) throw error;
  const archive = await client
    .from("wiki_archive")
    .select("title,summary,author,edited_at,snapshot")
    .order("edited_at", { ascending: false });
  if (archive.error) throw archive.error;
  const seen = new Set<string>();
  const past = archive.data
    .reverse()
    .map((r) => {
      const type = seen.has(r.title) ? "수정" : "생성";
      seen.add(r.title);
      return {
        type,
        hash: r.snapshot,
        date: r.edited_at,
        path: r.title,
        summary: r.summary,
        author: r.author,
      };
    })
    .reverse();
  return [
    ...data.map((r) => ({
      type: r.revision === 1 ? "생성" : "수정",
      hash: "r" + r.revision,
      date: r.edited_at,
      path: r.title,
      summary: r.summary,
      author: r.author,
    })),
    ...past,
  ];
}
export async function wikiHistory(title: string) {
  if (!online) return [];
  const { data, error } = await client
    .from("wiki_revisions")
    .select("*")
    .eq("title", title)
    .order("revision", { ascending: false })
    .limit(50);
  if (error) throw error;
  const archive = await client
    .from("wiki_archive")
    .select("*")
    .eq("title", title)
    .order("edited_at", { ascending: false });
  if (archive.error) throw archive.error;
  return [
    ...(data as Entry[])
      .filter((x) => x.author !== "OpenSpring")
      .map((x) => ({
        Hash: "r" + x.revision,
        Date: x.edited_at,
        Text: x.source,
        Author: x.author,
        Summary: x.summary,
      })),
    ...archive.data.map((x) => ({
      Hash: x.snapshot,
      Date: x.edited_at,
      Text: x.source,
      Author: x.author,
      Summary: x.summary,
    })),
  ];
}
export function account(native = false) {
  if (user) {
    location.hash = "account";
    return;
  }
  const d = modal(native ? "관리자 로그인" : "OpenSpring", "member");
  d.classList.add("auth-shell");
  const close = d.querySelector("button")!;
  d.innerHTML = `<div class="auth-visual" aria-hidden="true"><div class="auth-scene"><img src="./brand/openspring.svg" alt=""></div></div>
  <section class="auth-panel"><header class="auth-wordmark"><img class="auth-logo" src="./brand/openspring.svg" alt="OpenSpring"></header><div class="auth-body"><h1>${native ? "관리자 로그인" : "로그인"}</h1></div><footer class="auth-foot">nO Springs attached</footer></section>`;
  d.querySelector("header")!.append(close);
  const scene = d.querySelector<HTMLElement>(".auth-scene")!;
  if (
    matchMedia("(min-width:901px) and (prefers-reduced-motion:no-preference)")
      .matches
  ) {
    import("./auth/loginScene3d")
      .then(({ mountLoginScene }) => {
        if (!d.open) return;
        let stopped = false;
        const stop = () => {
          if (stopped) return;
          stopped = true;
          dispose();
          scene.classList.remove("is-3d");
        };
        const dispose = mountLoginScene(scene, stop);
        scene.classList.add("is-3d");
        d.addEventListener("close", stop, { once: true });
      })
      .catch(() => scene.classList.remove("is-3d"));
  }
  const form = document.createElement("form");
  form.className = "auth-form";
  form.innerHTML = `<div class="sbar"><button type="button" aria-pressed="true">로그인</button><button type="button" aria-pressed="false">회원가입</button></div>
 <label>이메일<input type="email" required autocomplete="email" placeholder="name@example.com"></label>
 <label>비밀번호<span class="auth-secret"><input type="password" required minlength="8" autocomplete="current-password" placeholder="8자 이상"><button class="auth-eye" type="button" aria-label="비밀번호 보기">보기</button></span></label>
 <label hidden>비밀번호 확인<input disabled type="password" autocomplete="new-password" required></label>
 <small>이메일 인증 후 바로 편집할 수 있습니다. 이메일 가입용 인증 메일은 현재 Supabase 조직 팀원에게만 발송됩니다. 로그인은 이 탭에서 유지됩니다.</small>
 <button type="submit" class="auth-primary">로그인</button><output role="status"></output>`;
  const [login, join, eye, submit] = form.querySelectorAll("button"),
    [email, password, confirmation] = form.querySelectorAll("input"),
    msg = form.querySelector("output")!;
  eye.onclick = () => {
    password.type = password.type === "password" ? "text" : "password";
    eye.textContent = password.type === "password" ? "보기" : "숨김";
    eye.setAttribute("aria-label", "비밀번호 " + eye.textContent);
  };
  function mode(create: boolean) {
    d.querySelector("h1")!.textContent = create ? "회원가입" : "로그인";
    confirmation.disabled = confirmation.parentElement!.hidden = !create;
    confirmation.value = "";
    if (password.type === "text") eye.click();
    password.minLength = create ? 12 : 8;
    password.placeholder = create ? "12자 이상" : "8자 이상";
    login.setAttribute("aria-pressed", String(!create));
    join.setAttribute("aria-pressed", String(create));
    password.autocomplete = create ? "new-password" : "current-password";
    submit.textContent = create ? "가입 인증 메일 받기" : "로그인";
    msg.value = "";
  }
  login.onclick = () => mode(false);
  join.onclick = () => mode(true);
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (submit.disabled) return;
    const create = join.getAttribute("aria-pressed") === "true",
      fields = { email: email.value.trim(), password: password.value };
    if (create && password.value !== confirmation.value) {
      msg.value = "비밀번호가 일치하지 않습니다.";
      return;
    }
    submit.disabled = login.disabled = join.disabled = true;
    msg.value = "확인 중…";
    try {
      const { data, error } = create
        ? await client.auth.signUp({
            ...fields,
            options: {
              emailRedirectTo: new URL("./", location.href).href,
            },
          })
        : await client.auth.signInWithPassword(fields);
      if (error) {
        msg.value =
          error.status === 429
            ? "요청이 많습니다. 잠시 후 다시 시도하세요."
            : create
              ? "가입 메일 발송에 실패했습니다. 발송 가능 주소와 비밀번호를 확인하세요."
              : "이메일과 비밀번호 또는 메일 인증 여부를 확인하세요.";
        return;
      }
      if (data.session) {
        d.close();
        return;
      }
      msg.value = "인증 메일의 링크를 연 뒤 이 탭으로 돌아와 로그인하세요.";
      password.value = "";
    } catch {
      msg.value = "연결 실패 · 다시 시도하세요.";
    } finally {
      submit.disabled = login.disabled = join.disabled = false;
    }
  };
  if (native) {
    login.hidden = join.hidden = true;
    form.querySelector("small")!.textContent =
      "관리자 전용 이메일 계정만 사용할 수 있습니다.";
  }
  d.querySelector(".auth-body")!.append(form);
  email.focus();
}
export function publishing(
  area: HTMLTextAreaElement,
  q: string,
  key: string,
  existing?: Doc,
) {
  const title = existing?.Title ?? q;
  const base = "base:" + key,
    revision = live.get(title)?.revision ?? 0;
  if (online && !localStorage.getItem(base))
    localStorage.setItem(base, String(revision));
  const original = Number(localStorage.getItem(base));
  const publish = btn("사이트에 게시", () => {
    if (/\.\/media\/[a-f0-9-]{36}-/.test(area.value)) {
      toast("게시 전 첨부 공개 업로드를 완료하세요.");
      return;
    }
    if (!user) {
      account();
      return;
    }
    const source = area.value.replace(/\r\n/g, "\n"),
      parsed = parse(source),
      name = parsed.title;
    const d = modal("사이트에 게시", "member");
    const message = document.createElement("output");
    message.setAttribute("role", "status");
    const head = document.createElement("h3");
    head.textContent = name || "제목 없음";
    d.append(head, message);
    if (!online) {
      message.value = "오프라인에서는 게시할 수 없습니다.";
      return;
    }
    if (
      !name ||
      !parsed.body.trim() ||
      !source.startsWith("---\ntitle: " + name + "\n") ||
      new Blob([source]).size > 150000 ||
      /[<>#|\[\]]/.test(name) ||
      name.length > 100
    ) {
      message.value =
        "두 번째 줄의 title과 본문을 확인하세요. 제목 100자, 전체 150 KB까지입니다.";
      return;
    }
    if (existing && name !== title) {
      message.value =
        "기존 문서 제목은 변경할 수 없습니다. 새 초안을 사용하세요.";
      return;
    }
    if (!existing && live.has(name)) {
      message.value = "같은 제목의 문서가 있습니다. 해당 문서에서 편집하세요.";
      return;
    }
    if (existing?.Source === source) {
      message.value = "변경된 내용이 없습니다.";
      return;
    }
    if (existing && original !== revision) {
      message.value =
        "초안 작성 후 문서가 변경됐습니다. 초안을 내려받고 최신 버전과 비교하세요.";
      return;
    }
    const form = document.createElement("form");
    form.className = "memberFields";
    form.innerHTML =
      '<label>편집 요약<input required maxlength="160" placeholder="수정한 내용을 간단히 적어주세요"></label><small>본문과 요약, 자동 부여된 회원 필명은 공개 기록에 남습니다. 비밀 정보는 게시하지 마세요.</small><button class="cloudPrimary">지금 공개하기</button>';
    const save = form.querySelector("button")!;
    form.onsubmit = async (e) => {
      e.preventDefault();
      const summary = form.querySelector("input")!.value.trim();
      if (!summary || save.disabled) return;
      save.disabled = true;
      message.value = "저장 중…";
      try {
        const { error } = await client
          .from("wiki_revisions")
          .insert({
            title: name,
            revision: (existing ? original : 0) + 1,
            source,
            summary,
          })
          .abortSignal(AbortSignal.timeout(12000));
        if (error) {
          message.value = error.message.includes("EDIT_LOCKED")
            ? "관리자가 편집을 제한한 문서입니다."
            : error.message.includes("BLOCKED")
              ? "편집 권한이 제한된 계정입니다."
              : error.code === "23505" ||
                  error.message.includes("STALE_REVISION")
                ? "다른 편집이 먼저 저장됐습니다. 초안을 내려받은 뒤 새로고침하세요."
                : error.message.includes("SLOW_DOWN")
                  ? "5초 후 다시 시도하세요."
                  : error.code === "42501"
                    ? "이메일 인증과 로그인 상태를 확인하세요."
                    : "저장 실패 · 문서 제목, 문법과 네트워크를 확인하세요.";
          return;
        }
        if (localStorage.getItem(key)?.replace(/\r\n/g, "\n") === source) {
          localStorage.removeItem(key);
          localStorage.removeItem(base);
        }
        history.replaceState(null, "", "#w/" + url(name));
        location.reload();
      } catch {
        message.value =
          "저장 결과를 확인할 수 없습니다. 새로고침 후 확인하세요.";
      } finally {
        save.disabled = false;
      }
    };
    d.append(form);
    form.querySelector("input")!.focus();
  });
  publish.className = "cloudPrimary";
  publish.disabled = !online;
  document.querySelector("main > nav")!.prepend(publish);
  if (existing) {
    const reset = btn("최신 원문으로 시작", () => {
      if (confirm("기존 초안을 최신 공개 원문으로 교체할까요?")) {
        localStorage.removeItem(key);
        localStorage.removeItem(base);
        location.reload();
      }
    });
    publish.after(reset);
  }
}
export function restoreBase(title: string) {
  localStorage.setItem(
    "base:draft:" + title,
    String(live.get(title)?.revision || 0),
  );
}
