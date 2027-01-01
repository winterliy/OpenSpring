import { wikidataPages } from "./modules/J/wikidata";
import { citationPages } from "./modules/J/citations";
import { provider } from "./modules/J/providers";
import { media } from "./media";
import { esc, url } from "./wiki";
import { btn } from "./blocks";
import type { Doc } from "./portal";

import { localVideos, videoPage, type Video } from "./modules/J/video-search";
export function youtube(
  host: HTMLElement,
  q: string,
  posts: Doc[],
  page: number,
) {
  const term = q.replace(/^(유튜브|youtube)\s*/i, "").trim();
  const list = localVideos(posts, term);
  const area = document.createElement("section");
  area.className = "ytResults";
  area.innerHTML =
    "<h2>유튜브 · 문서 속 영상 " +
    list.length +
    '건</h2><a target="_blank" rel="noreferrer" href="https://www.youtube.com/results?search_query=' +
    url(term) +
    '">YouTube에서 ' +
    esc(term || "전체 영상") +
    " 검색 ↗</a>";
  host.append(area);
  function row(v: Video) {
    const article = document.createElement("article");
    article.className = "card";
    article.innerHTML =
      '<h3><a target="_blank" rel="noreferrer" href="https://www.youtube.com/watch?v=' +
      v.id +
      '">' +
      esc(v.title) +
      "</a></h3>";
    if (v.doc)
      article.insertAdjacentHTML(
        "beforeend",
        '<a href="#w/' + url(v.doc) + '">출처 · ' + esc(v.doc) + "</a> ",
      );
    const video = document.createElement("div");
    const play = btn("영상 미리보기", () => {
      play.remove();
      media(video, "youtube", "https://youtu.be/" + v.id);
    });
    article.append(play, video);
    return article;
  }

  const visible = list.slice((page - 1) * 10, page * 10);
  for (const item of visible) area.append(row(item));
  if (!list.length)
    area.insertAdjacentHTML(
      "beforeend",
      "<p>일치하는 첨부 영상이 없습니다. 영상 주소를 검색창에 넣어 미리 볼 수도 있습니다.</p>",
    );
  const nav = document.createElement("nav");
  for (const n of [page - 1, page + 1])
    if (n > 0 && (n < page || n <= Math.ceil(list.length / 10))) {
      const a = document.createElement("a");
      a.href = "#search/" + url(q) + "/youtube/score/" + n;
      a.textContent = n < page ? "이전" : "다음";
      nav.append(a);
    }
  area.append(nav);
  if (
    term &&
    term.length <= 100 &&
    !/@|\d[\d -]{7,}\d|https?:\/\//i.test(term)
  ) {
    function preview(item: HTMLElement, address: URL) {
      if (
        address.origin !== "https://www.youtube.com" ||
        address.pathname !== "/watch"
      )
        return;
      const id = address.searchParams.get("v") ?? "";
      if (!/^[\w-]{11}$/.test(id)) return;
      const player = document.createElement("div");
      const play = btn("영상 미리보기", () => {
        play.remove();
        media(player, "youtube", "https://youtu.be/" + id);
      });
      item.append(" ", play, player);
    }
    provider(
      area,
      "Wikidata 등록 YouTube 영상",
      wikidataPages(term, true),
      preview,
    );
    provider(
      area,
      "한국어 위키백과 인용 YouTube 영상",
      citationPages(term, true),
      preview,
    );
  }
  const key = import.meta.env.VITE_YOUTUBE_API_KEY;
  if (!key || !term) {
    const note = document.createElement("p");
    note.textContent = !key
      ? "API 키 없이 Wikidata 등록 영상과 위키백과 인용 영상을 찾을 수 있습니다. 버튼을 누르면 해당 서비스에 검색어를 보냅니다. 전체 검색은 YouTube에서 확인하세요."
      : "검색어를 입력하면 YouTube 실시간 검색을 사용할 수 있습니다.";
    area.append(note);
    return;
  }
  const api = document.createElement("div");
  api.setAttribute("aria-live", "polite");
  area.append(api);
  const history: string[] = [];
  async function load(token = "") {
    api.textContent = "YouTube 검색 중…";
    try {
      const data = await videoPage(term, token, key);
      if (!area.isConnected) return;
      api.replaceChildren();
      for (const item of data.videos) {
        if (visible.some((v) => v.id === item.id)) continue;
        const title = document.createElement("textarea");
        title.innerHTML = esc(item.title).replaceAll("&amp;", "&");
        api.append(row({ id: item.id, title: title.value }));
      }
      if (!api.childElementCount)
        api.textContent = data.videos.length
          ? "이 페이지의 영상은 위 문서 결과에 모두 표시되어 있습니다."
          : "YouTube 검색 결과가 없습니다.";
      if (history.length || data.previous)
        api.append(
          btn("이전 영상", () => load(history.pop() ?? data.previous)),
        );
      if (data.next && data.next !== token)
        api.append(
          btn("다음 영상", () => {
            history.push(token);
            void load(data.next);
          }),
        );
      api.scrollIntoView({ block: "start" });
    } catch {
      api.replaceChildren(
        "YouTube API 연결 또는 할당량을 확인하세요. ",
        btn("다시 시도", () => load(token)),
      );
    }
  }
  api.append(btn("YouTube 실시간 결과 불러오기", () => load()));
}
