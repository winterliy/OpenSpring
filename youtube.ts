import { media } from "./media";
import { esc, url } from "./wiki";
import { btn } from "./blocks";
import type { Doc } from "./portal";

type Video = { id: string; title: string; doc?: string };
export function youtube(
  host: HTMLElement,
  q: string,
  posts: Doc[],
  page: number,
) {
  const term = q.replace(/^(유튜브|youtube)\s*/i, "").trim();
  const videos = new Map<string, Video>();
  const pattern =
    /(?:\[youtube\(|youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^ \n]*?&)?v=|shorts\/|embed\/|live\/))([\w-]{11})(?![\w-])/gi;
  for (const p of posts) {
    for (const match of p.body.matchAll(pattern)) {
      const id = match[1],
        index = match.index!;
      const line = p.body
        .slice(p.body.lastIndexOf("\n", index) + 1)
        .split("\n", 1)[0];
      const caption = line.split("|")[1]?.trim().slice(0, 160);
      if (
        term
          .toLowerCase()
          .split(/\s+/)
          .every((word) =>
            (
              p.Title +
              " " +
              p.desc +
              " " +
              line +
              " " +
              p.body.slice(Math.max(0, index - 100), index + 150)
            )
              .toLowerCase()
              .includes(word),
          )
      )
        videos.set(id, { id, title: caption || p.Title, doc: p.Title });
    }
  }
  for (const m of q.matchAll(pattern))
    videos.set(m[1], { id: m[1], title: m[1] });
  const area = document.createElement("section");
  area.className = "ytResults";
  area.innerHTML =
    "<h2>유튜브 · 문서 속 영상 " +
    videos.size +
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
  const list = Array.from(videos.values());
  for (const item of list.slice((page - 1) * 10, page * 10))
    area.append(row(item));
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
  const key = import.meta.env.VITE_YOUTUBE_API_KEY;
  if (!key || !term) return;
  const api = document.createElement("div");
  area.append(api);
  async function load(token = "") {
    api.textContent = "YouTube 검색 중…";
    try {
      const params = new URLSearchParams({
        part: "snippet",
        type: "video",
        videoEmbeddable: "true",
        q: term,
        maxResults: "10",
        relevanceLanguage: "ko",
        key,
      });
      if (token) params.set("pageToken", token);
      const res = await fetch(
        "https://www.googleapis.com/youtube/v3/search?" + params,
        { signal: AbortSignal.timeout(12000), credentials: "omit" },
      );
      if (!res.ok) throw Error();
      const data = await res.json();
      api.replaceChildren();
      for (const item of data.items)
        if (/^[\w-]{11}$/.test(item.id.videoId)) {
          const title = document.createElement("textarea");
          title.innerHTML = esc(String(item.snippet.title)).replaceAll(
            "&amp;",
            "&",
          );
          api.append(row({ id: item.id.videoId, title: title.value }));
        }
      if (!data.items.length) api.textContent = "YouTube 검색 결과가 없습니다.";
      if (data.prevPageToken)
        api.append(btn("이전 영상", () => load(data.prevPageToken)));
      if (data.nextPageToken)
        api.append(btn("다음 영상", () => load(data.nextPageToken)));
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
