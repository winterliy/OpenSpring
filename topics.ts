import { client, currentMember } from "./cloud";
import { url } from "./wiki";
import { toast } from "./blocks";
export function trends() {
  const nav = document.querySelector("main .projectNav");
  if (!nav) return;
  const panel = document.createElement("div");
  panel.className = "panel trends";
  panel.innerHTML =
    '<h3>실시간 인기 검색 <small>최근 1시간</small></h3><ol></ol><details><summary>집계 설정</summary><label><input type="checkbox"> 공개 문서 제목과 일치하는 검색만 집계에 참여</label><p>로그인한 회원 3명 이상이 검색한 제목만 표시합니다. 참여를 끄면 현재 계정의 집계 기록을 삭제합니다.</p></details>';
  nav.after(panel);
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
  async function refresh() {
    if (!panel.isConnected) return;
    const { data, error } = await client.rpc("hot_topics");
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
    if (panel.isConnected) setTimeout(refresh, 60000);
  }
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
