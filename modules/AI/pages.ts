// Only the route that still owns this placeholder may replace it.
export async function showPage(
  main: HTMLElement,
  load: () => Promise<() => void>,
) {
  const pending = document.createElement("p");
  pending.setAttribute("role", "status");
  pending.textContent = "안내를 불러오는 중…";
  main.replaceChildren(pending);
  const route = location.hash;
  const active = () => pending.parentNode === main && location.hash === route;
  try {
    const render = await load();
    if (active()) render();
  } catch {
    if (!active()) return;
    const offline = navigator.onLine === false;
    pending.innerHTML =
      (offline
        ? "인터넷 연결을 확인한 뒤 다시 시도하세요."
        : "안내를 열 수 없습니다. 계속 실패하면 페이지를 새로고침하세요.") +
      ' <button type="button">다시 시도</button> <button type="button">새로고침</button> · <a href="#projects">프로젝트 목록</a>';
    const [retry, reload] = pending.querySelectorAll("button");
    retry.onclick = () => {
      if (active()) void showPage(main, load);
    };
    // A cached import failure or a retired chunk needs a fresh module graph.
    reload.onclick = () => {
      if (active()) location.reload();
    };
  }
}
