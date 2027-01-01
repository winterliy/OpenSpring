import { changesFeed } from "./cloud";
import { esc, url } from "./wiki";
const repo = "https://github.com/winterliy/OpenSpring";
type Thread = {
  number: number;
  title: string;
  state: string;
  body: string | null;
  user: { login: string } | null;
  updated_at: string;
  comments: number;
  pull_request?: { merged_at: string | null };
};
async function github(path: string) {
  const response = await fetch(
    "https://api.github.com/repos/winterliy/OpenSpring/" + path,
    { signal: AbortSignal.timeout(10000) },
  );
  if (!response.ok) throw Error();
  return response.json();
}
export async function community(host: HTMLElement, mode: string, q: string) {
  const box = document.createElement("section");
  host.replaceChildren(box);
  const pr = mode === "requests";
  const link = repo + (pr ? "/pulls" : "/issues");
  box.innerHTML =
    '<nav><a href="#talk">최근 토론</a><a href="#requests">편집 요청</a><a href="' +
    link +
    '">GitHub ↗</a><a href="#help">문의 작성</a></nav><h2>' +
    (pr ? "편집 요청" : "토론") +
    "</h2>";
  const result = document.createElement("div");
  box.append(result);
  result.textContent = "불러오는 중…";
  try {
    if (mode === "thread" && /^\d+$/.test(q)) {
      const [topic, comments] = await Promise.all([
        github("issues/" + q),
        github("issues/" + q + "/comments?per_page=100"),
      ]);
      result.innerHTML =
        "<h2>" +
        esc(topic.title) +
        "</h2>" +
        [topic, ...comments]
          .map(
            (c, i) =>
              '<div class="panel"><b>#' +
              i +
              " " +
              esc(c.user?.login || "") +
              "</b><pre>" +
              esc(c.body || "") +
              "</pre></div>",
          )
          .join("") +
        '<a href="' +
        repo +
        "/issues/" +
        q +
        '">GitHub에서 답글 작성 ↗</a>';
      return;
    }
    const threads: Thread[] = await github(
      "issues?state=all&sort=updated&per_page=100",
    );
    result.innerHTML =
      '<input aria-label="토론 검색" placeholder="제목 검색"><select aria-label="진행 상태"><option value="">전체</option><option value="open">열림</option><option value="closed">닫힘</option>' +
      (pr ? '<option value="merged">병합됨</option>' : "") +
      "</select><p>최근 업데이트 100건 기준</p><div></div>";
    const input = result.querySelector("input")!,
      status = result.querySelector("select")!,
      list = result.querySelector("div")!;
    input.value = q;
    const paint = () => {
      list.innerHTML =
        threads
          .filter(
            (t) =>
              !!t.pull_request === pr &&
              t.title.toLowerCase().includes(input.value.toLowerCase()) &&
              (!status.value ||
                status.value ===
                  (t.pull_request?.merged_at ? "merged" : t.state)),
          )
          .map(
            (t) =>
              '<div class="row"><a href="#thread/' +
              t.number +
              '">#' +
              t.number +
              " " +
              esc(t.title) +
              "</a><small>" +
              esc(t.user?.login || "") +
              " · " +
              (t.pull_request?.merged_at
                ? "병합됨"
                : t.state === "open"
                  ? "열림"
                  : "닫힘") +
              " · 댓글 " +
              t.comments +
              "</small></div>",
          )
          .join("") || "해당 항목이 없습니다.";
    };
    input.oninput = paint;
    status.onchange = paint;
    paint();
  } catch {
    result.innerHTML =
      '<a href="' +
      link +
      '">목록을 가져오지 못했습니다. GitHub에서 확인하기 ↗</a>';
  }
}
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
