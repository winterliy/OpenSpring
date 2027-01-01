import { wikidataPages } from "./wikidata";
import { citationPages } from "./citations";
import { google } from "./google";
import { discover } from "./discovery";
import { provider, naverPage } from "./providers";

export function mount(host: HTMLElement, query: string) {
  const q = query.trim();
  if (
    !q ||
    q.length > 100 ||
    /@|\d[\d -]{7,}\d|https?:\/\//i.test(q) ||
    host.querySelector("[data-j-search]")
  )
    return;
  const panel = document.createElement("details");
  panel.dataset.jSearch = "";
  const heading = document.createElement("summary");
  heading.textContent = "외부 결과 더 찾기";
  panel.append(
    heading,
    "원하는 검색 버튼을 누르면 해당 서비스로 검색어가 전송됩니다.",
  );
  host.append(panel);
  provider(panel, "Wikidata 공식 사이트", wikidataPages(q));
  provider(panel, "한국어 위키백과 인용 웹사이트", citationPages(q));
  google(panel, q, import.meta.env.VITE_GOOGLE_CSE_ID || "");
  if (import.meta.env.VITE_NAVER_SEARCH_READY === "true") {
    provider(panel, "네이버 웹", async (page) => {
      const { client, currentMember } = await import("../../cloud");
      if (!currentMember()) throw Error("login");
      const { data, error } = await client.functions.invoke("naver-search", {
        body: { q, page },
      });
      if (error)
        throw Error(error.context?.status === 429 ? "quota" : "unavailable");
      return naverPage(data);
    });
    panel.append("네이버 웹 검색은 로그인 후 사용할 수 있습니다.");
  } else {
    const link = document.createElement("a");
    link.href =
      "https://search.naver.com/search.naver?query=" + encodeURIComponent(q);
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = "네이버에서 검색 ↗";
    panel.append(link);
  }
  provider(panel, "한국어 위키뉴스", (page) => discover("news", q, page));
  provider(panel, "Wikimedia Commons 이미지", (page) =>
    discover("image", q, page),
  );
}
