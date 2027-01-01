import { changesFeed } from "./cloud";
import { esc, url } from "./wiki";
const repo = "https://github.com/winterliy/OpenSpring";
export async function changes(host: HTMLElement) {
  const box = document.createElement("section");
  host.replaceChildren(box);
  box.innerHTML =
    '<h2>문서 변경 기록</h2><input aria-label="기여자 또는 경로" placeholder="기여자 또는 파일명"><select aria-label="유형"><option>전체</option><option>생성</option><option>수정</option><option>이동</option><option>삭제</option><option>복사</option></select><p>사이트 편집과 GitHub 변경 기록</p><div></div>';
  const list = box.querySelector("div")!,
    filter = box.querySelector("select")!,
    input = box.querySelector("input")!;
  try {
    const rows: {
      hash: string;
      date: string;
      author: string;
      summary: string;
      path: string;
      type: string;
    }[] = await (await fetch("./changes.json")).json();
    rows.unshift(...(await changesFeed()));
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
              (r.hash.startsWith("r")
                ? "#history/" + url(r.path)
                : repo + "/commit/" + r.hash) +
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
