import { changesFeed } from "./cloud";
import { esc, url } from "./wiki";
// Reuse concurrent reads only; a later visit must see newly published edits.
let reading: ReturnType<typeof changesFeed> | undefined;
export async function changes(host: HTMLElement) {
  const box = document.createElement("section");
  box.className = "studio forum spacePage";
  host.replaceChildren(box);
  box.innerHTML =
    '<div class="spaceHead"><div><h1>문서 변경 기록</h1><p>문서 편집 이력</p></div></div><div class="sbar"><input type="search" aria-label="기여자 또는 경로" placeholder="기여자 또는 문서명"><select aria-label="유형"><option>전체</option><option>생성</option><option>수정</option><option>이동</option><option>삭제</option><option>복사</option></select></div><div class="changeList"></div>';
  const list = box.querySelector<HTMLElement>(".changeList")!,
    filter = box.querySelector("select")!,
    input = box.querySelector("input")!;
  try {
    reading ??= changesFeed().finally(() => {
      reading = undefined;
    });
    const rows = await reading;
    if (!box.isConnected) return;
    const paint = () => {
      list.innerHTML =
        rows
          .filter(
            (r) =>
              (!filter.selectedIndex || filter.value === r.type) &&
              (r.author + " " + r.path)
                .toLowerCase()
                .includes(input.value.toLowerCase()),
          )
          .map(
            (r) =>
              '<div class="panel"><a href="' +
              "#history/" +
              url(r.path) +
              '">' +
              esc(r.type) +
              " · " +
              esc(r.path) +
              "</a><p>" +
              esc(r.summary) +
              "</p><small>" +
              esc(r.date.slice(0, 10)) +
              " · " +
              esc(r.author) +
              "</small></div>",
          )
          .join("") || "해당 변경이 없습니다.";
    };
    input.oninput = paint;
    filter.onchange = paint;
    paint();
  } catch {
    list.textContent = "기록을 가져오지 못했습니다.";
  }
}
