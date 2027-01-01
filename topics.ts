import { client, currentMember } from "./cloud";
import { url } from "./wiki";
import { toast } from "./blocks";
import { ChevronDown, createElement } from "lucide";
const interval = 60_000;
let expires = 0;
let snapshot: Promise<{ topic: string }[] | null> | undefined;
let activeRefresh: (() => Promise<void>) | undefined;
let dispose: (() => void) | undefined;
const pending = new Map<string, Promise<void>>();

function ranking() {
  if (!snapshot || Date.now() >= expires) {
    expires = Date.now() + interval;
    snapshot = (async () => {
      try {
        const { data, error } = await client.rpc("hot_topics");
        return error ? null : data;
      } catch {
        return null;
      }
    })();
  }
  return snapshot;
}

export function trends() {
  dispose?.();
  const panel = document.querySelector<HTMLElement>("main .trendBox");
  if (!panel) return;
  panel.innerHTML =
    '<div class="trendLine"><strong>실시간 인기 검색</strong><span class="trendNow">집계 중…</span><button type="button" aria-label="인기 검색어 펼치기" aria-expanded="false" aria-controls="trendList">' +
    createElement(ChevronDown).outerHTML +
    '</button></div><div id="trendList" hidden><small>최근 1시간 · 1분마다 갱신</small><ol></ol><details><summary>집계 설정</summary><label><input type="checkbox"> 공개 문서 제목 검색 집계에 참여</label><p>동의한 회원 3명 이상이 검색한 제목만 표시합니다. 참여를 끄면 현재 계정의 집계 기록을 삭제합니다.</p></details></div>';
  const expand = panel.querySelector("button")!,
    body = panel.querySelector<HTMLElement>("#trendList")!,
    now = panel.querySelector<HTMLElement>(".trendNow")!;
  expand.onclick = () => {
    body.hidden = !body.hidden;
    expand.setAttribute("aria-expanded", String(!body.hidden));
    expand.setAttribute(
      "aria-label",
      body.hidden ? "인기 검색어 펼치기" : "인기 검색어 접기",
    );
  };
  const toggle = panel.querySelector("input")!;
  const owner = currentMember()?.id;
  const key = "os:trends:" + owner;
  toggle.checked = !!currentMember() && localStorage.getItem(key) === "on";
  function syncConsent(event: StorageEvent) {
    if (!owner || currentMember()?.id !== owner) return;
    if (event.key !== null && event.key !== key) return;
    toggle.checked = localStorage.getItem(key) === "on";
  }
  window.addEventListener("storage", syncConsent);
  toggle.onchange = async () => {
    if (!owner || currentMember()?.id !== owner) {
      toggle.checked = false;
      toast("로그인 후 참여하세요.");
      return;
    }
    if (toggle.checked) localStorage.setItem(key, "on");
    else {
      localStorage.removeItem(key);
      toggle.disabled = true;
      await Promise.all(pending.values());
      if (owner !== currentMember()?.id) {
        toggle.disabled = false;
        toast("계정이 변경되어 이전 기록을 삭제하지 못했습니다.");
        return;
      }
      try {
        const { error } = await client.rpc("topic_vote", { topic_name: null });
        if (error) throw error;
      } catch {
        toast("참여는 중지됐지만 이전 기록 삭제에 실패했습니다.");
      } finally {
        toggle.disabled = false;
        snapshot = undefined;
        void activeRefresh?.();
      }
    }
  };
  const list = panel.querySelector("ol")!;
  let index = 0,
    timer = 0;
  function rotate() {
    const links = list.querySelectorAll("a");
    if (!links.length) return;
    index %= links.length;
    const rank = document.createElement("b");
    rank.textContent = String(index + 1);
    now.replaceChildren(rank, links[index].cloneNode(true));
    index++;
  }
  let stopped = false;
  async function refresh() {
    clearTimeout(timer);
    if (stopped || document.hidden) return;
    if (!panel?.isConnected) return;
    const request = ranking();
    const data = await request;
    if (stopped || !panel?.isConnected || document.hidden || request !== snapshot) return;
    const error = !data;
    // Short retry window on transient failures, keeping successful rankings for a minute.
    if (error) expires = Math.min(expires, Date.now() + 10_000);
    list.replaceChildren();
    for (const row of data || []) {
      const a = document.createElement("a"),
        li = document.createElement("li");
      a.textContent = row.topic;
      a.href = "#search/" + url(row.topic);
      li.append(a);
      list.append(li);
    }
    if (!list.childElementCount)
      list.textContent = error
        ? "순위를 가져오지 못했습니다."
        : "아직 집계된 검색어가 없습니다.";
    if (!list.childElementCount)
      now.textContent = error ? "조회 실패" : "집계 대기 중";
    else {
      index = 0;
      rotate();
    }
    clearTimeout(timer);
    timer = window.setTimeout(refresh, Math.max(1000, expires - Date.now()));
  }
  const rotation = setInterval(() => {
    if (!panel?.isConnected) {
      stop();
      return;
    }
    if (
      document.hidden ||
      !body.hidden ||
      panel.matches(":hover,:focus-within") ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    rotate();
  }, 5000);
  function stop() {
    stopped = true;
    clearInterval(rotation);
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", refresh);
    window.removeEventListener("storage", syncConsent);
    if (dispose === stop) {
      dispose = undefined;
      activeRefresh = undefined;
    }
  }
  dispose = stop;
  activeRefresh = refresh;
  document.addEventListener("visibilitychange", refresh);
  void refresh();
}
export function vote(title: string) {
  const id = currentMember()?.id;
  if (!id || localStorage.getItem("os:trends:" + id) !== "on") return;
  const key = JSON.stringify([id, title]);
  if (pending.has(key)) return;
  const task = (async () => {
    try {
      const { error } = await client.rpc("topic_vote", { topic_name: title });
      if (error) toast("검색 집계에 실패했습니다.");
    } catch {
      toast("검색 집계에 실패했습니다.");
    }
  })();
  pending.set(key, task);
  void task.finally(() => pending.delete(key));
}
