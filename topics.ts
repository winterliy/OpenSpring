import { client, currentMember } from "./cloud";
import { url } from "./wiki";
import { toast } from "./blocks";
export function trends() {
  const panel = document.querySelector<HTMLElement>("main .trendBox");
  if (!panel) return;
  panel.innerHTML =
    '<div class="trendLine"><strong>실시간 인기 검색</strong><span class="trendNow">집계 중…</span><button type="button" aria-label="인기 검색어 펼치기" aria-expanded="false" aria-controls="trendList">⌄</button></div><div id="trendList" hidden><small>최근 1시간 · 1분마다 갱신</small><ol></ol><details><summary>집계 설정</summary><label><input type="checkbox"> 공개 문서 제목 검색 집계에 참여</label><p>동의한 회원 3명 이상이 검색한 제목만 표시합니다. 참여를 끄면 현재 계정의 집계 기록을 삭제합니다.</p></details></div>';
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
  const key = "os:trends:" + currentMember()?.id;
  toggle.checked = !!currentMember() && localStorage.getItem(key) === "on";
  toggle.onchange = async () => {
    if (!currentMember()) {
      toggle.checked = false;
      toast("로그인 후 참여하세요.");
      return;
    }
    if (toggle.checked) localStorage.setItem(key, "on");
    else {
      localStorage.removeItem(key);
      const { error } = await client.rpc("topic_vote", { topic_name: null });
      if (error) toast("참여는 중지됐지만 이전 기록 삭제에 실패했습니다.");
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
  async function refresh() {
    if (!panel?.isConnected) return;
    const { data, error } = await client.rpc("hot_topics");
    if (!panel?.isConnected) return;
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
    timer = window.setTimeout(refresh, 60000);
  }
  const rotation = setInterval(() => {
    if (!panel?.isConnected) {
      clearInterval(rotation);
      clearTimeout(timer);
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
  void refresh();
}
export function vote(title: string) {
  if (
    currentMember() &&
    localStorage.getItem("os:trends:" + currentMember()?.id) === "on"
  )
    void client.rpc("topic_vote", { topic_name: title }).then(({ error }) => {
      if (error) toast("검색 집계에 실패했습니다.");
    });
}
