import { disablePush, pushOwner } from "./modules/AB/client";
import { publishRevision } from "./modules/B/publish";
import { names as hubNames } from "./catalog";
import { profile } from "./my";
import { manage } from "./admin";
import { createClient, type User } from "@supabase/supabase-js";
import { modal, btn, toast } from "./blocks";
import { parse, url } from "./wiki";
import type { Doc } from "./portal";
import { adminLogin } from "./admin";
import { loginDialog, authSteps } from "./login";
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
const memory = new Map<string, string>();
let resetClient: ReturnType<typeof createClient> | undefined;
function recovery() {
  return (resetClient ??= createClient(api, publicKey, {
    auth: {
      storageKey: "os-recovery",
      autoRefreshToken: false,
      detectSessionInUrl: false,
      flowType: "pkce",
      storage: {
        getItem: (k) =>
          k.endsWith("-code-verifier")
            ? localStorage.getItem(k)
            : (memory.get(k) ?? null),
        setItem: (k, v) => {
          if (k.endsWith("-code-verifier")) localStorage.setItem(k, v);
          else memory.set(k, v);
        },
        removeItem: (k) => {
          if (k.endsWith("-code-verifier")) localStorage.removeItem(k);
          else memory.delete(k);
        },
      },
    },
  }));
}
export function takeRecovery() {
  const code = new URL(location.href).searchParams.get("code");
  if (!code) return;
  history.replaceState(null, "", location.pathname + location.hash);
  return async () => {
    if (!localStorage.getItem("os-recovery-code-verifier")) {
      toast(
        "인증을 요청한 브라우저에서 링크를 열어 주세요. 가입 인증 후 비밀번호를 설정하지 못했다면 비밀번호 찾기를 이용하세요.",
      );
      return;
    }
    const auth = recovery().auth;
    const { data, error } = await auth.exchangeCodeForSession(code);
    if (
      error ||
      !("redirectType" in data) ||
      (data.redirectType !== null && data.redirectType !== "recovery") ||
      !data.user?.email_confirmed_at ||
      !data.session
    ) {
      await auth.signOut({ scope: "local" });
      toast("링크가 만료되었거나 유효하지 않습니다. 다시 요청하세요.");
      return;
    }
    const signup = data.redirectType === null;
    const d = modal(
      signup ? "가입 비밀번호 설정" : "비밀번호 재설정",
      "member",
    );
    const f = document.createElement("form"),
      who = document.createElement("p");
    f.className = "memberFields";
    who.className = "sheetNote";
    who.textContent = data.user.email || "";
    f.innerHTML =
      '<label>새 비밀번호<input required type="password" minlength="12" autocomplete="new-password"></label><label>새 비밀번호 확인<input required type="password" minlength="12" autocomplete="new-password"></label><output role="status">12자 이상 입력하세요.</output><button class="cloudPrimary">변경 후 로그아웃</button>';
    if (signup)
      f.querySelector("button")!.textContent = "가입 완료 후 로그아웃";
    d.append(authSteps(2), who, f);
    f.querySelector("input")!.focus();
    d.addEventListener("close", () => void auth.signOut({ scope: "local" }), {
      once: true,
    });
    f.onsubmit = async (e) => {
      e.preventDefault();
      const [a, b] = f.querySelectorAll("input"),
        out = f.querySelector("output")!,
        save = f.querySelector("button")!;
      if (a.value !== b.value) {
        out.value = "비밀번호가 다릅니다.";
        return;
      }
      save.disabled = true;
      const result = await auth.updateUser({ password: a.value });
      if (result.error) {
        out.value =
          "변경하지 못했습니다. 새 비밀번호나 링크 유효기간을 확인하세요.";
        save.disabled = false;
        return;
      }
      await auth.signOut();
      await signOutLocal();
      d.close();
      toast(
        signup
          ? "가입했습니다. 설정한 비밀번호로 로그인하세요."
          : "변경했습니다. 새 비밀번호로 로그인하세요.",
      );
    };
  };
}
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
export async function signOutLocal() {
  const uid = currentMember()?.id;
  if (uid && pushOwner() === uid) {
    try {
      await Promise.race([
        disablePush(uid, client),
        new Promise((resolve) => setTimeout(resolve, 2000)),
      ]);
    } catch {
      toast("푸시 해제를 확인할 수 없습니다. 브라우저 알림 권한을 확인하세요.");
    }
  }
  return client.auth.signOut({ scope: "local" });
}

export async function mountAccount() {
  const button = btn("로그인", () => account(location.hash === "#admin"));
  button.dataset.account = "";
  document.querySelector(".top")!.append(button);
  client.auth.onAuthStateChange((event, session) => {
    const previous = user?.id;
    user = session?.user || null;
    if (previous && previous !== user?.id && pushOwner() === previous)
      void disablePush(previous).catch(() =>
        toast("브라우저 알림 권한을 확인하세요."),
      );
    if (
      [
        "#admin",
        "#notifications",
        "#language",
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
            "#notifications",
            "#language",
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
  loginDialog(client, native, recovery);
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
    if (original === revision && existing?.Source === source) {
      message.value = "변경된 내용이 없습니다.";
      return;
    }
    if (existing) {
      const note = document.createElement("p");
      note.textContent =
        "기준 r" + original + " · 다른 편집자의 변경과 줄 단위로 병합합니다.";
      d.append(note);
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
        let error;
        if (existing) {
          const origin =
            original === revision
              ? existing.Source
              : (
                  await client
                    .from("wiki_revisions")
                    .select("source")
                    .eq("title", name)
                    .eq("revision", original)
                    .single()
                ).data?.source;
          if (typeof origin !== "string") {
            message.value = "기준 버전을 찾지 못했습니다. 원문을 비교하세요.";
            return;
          }
          try {
            const result = await publishRevision(
              client, name, { revision: original, source: origin }, source, summary,
              (next) => {
                if (!d.open || !area.isConnected || area.value !== source) return false;
                const parsed = parse(next);
                return parsed.title === name && !!parsed.body.trim();
              },
            );
            if (result !== "saved") {
              message.value = {
                cancelled: "저장을 중단했습니다. 초안의 제목과 본문을 확인하세요.",
                unchanged: "최신 버전에 이미 반영된 변경입니다.",
                stale: "다른 편집이 먼저 저장됐습니다. 초안은 유지됩니다.",
              }[result];
              return;
            }
          } catch (cause) {
            if (!cause || typeof cause !== "object" || !("code" in cause)) throw cause;
            error = { code: cause.code, message: "message" in cause ? String(cause.message) : "" };
          }
        } else {
          ({ error } = await client
            .from("wiki_revisions")
            .insert({ title: name, revision: 1, source, summary })
            .abortSignal(AbortSignal.timeout(12000)));
        }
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
      } catch (err) {
        if (err instanceof Error && err.message === "PATCH_LIMIT") {
          message.value = "변경 범위가 큽니다. 나누어 게시하세요.";
          return;
        }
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
