import { BookOpen, Search, PenLine, createElement } from "lucide";
import "./about.css";

const repo = "https://github.com/winterliy/OpenSpring";
const features = [
  [
    Search,
    "찾기",
    "제목이 떠오르지 않을 땐 초성으로 검색하세요. ㅅㄱㅎ를 입력하면 시각화 문서를 찾을 수 있어요.",
    "검색해 보기",
    "#search/ㅅㄱㅎ",
  ],
  [
    BookOpen,
    "읽기",
    "관심 있는 문서를 구독하고, 함께 읽기와 역링크로 연결된 문서를 따라가 보세요.",
    "문서 관계도",
    "#map",
  ],
  [
    PenLine,
    "쓰기",
    "Spring Writer에서 표와 그래프를 넣고 결과를 바로 확인하세요. 원문은 .ispr 파일로 간직할 수 있어요.",
    "Writer 열기",
    "#writer",
  ],
] as const;

export function about(main: HTMLElement, part: string, count: number) {
  document.title = "OpenSpring · 프로젝트 소개";
  main.innerHTML = `
 <div class="about">
 <nav aria-label="프로젝트 안내"><a href="#about">프로젝트</a><a href="#about/team">팀</a><a href="#about/join">참여하기</a><a href="${repo}">GitHub ↗</a></nav>
 <div class="aboutHero" id="overview">
 <div><small>OPENSPRING　 /　 오픈스프링</small>
 <h1 tabindex="-1">nO Springs<br>attached<span>.</span></h1>
 <p>누구나 문서를 제안하고, 함께 검토한 지식을 <br>자유롭게 읽고 검색할 수 있는 공개 위키입니다.</p>
 <div class="aboutActions"><a href="#all">문서 ${count}개 둘러보기 →</a><a href="#about/join">기여 방법</a></div></div>
 <svg viewBox="0 0 420 380" aria-hidden="true">
 <defs><linearGradient id="oLeaf" x2=".9" y2="1"><stop stop-color="#00ca83"/><stop offset="1" stop-color="#008957"/></linearGradient></defs>
 <g transform="translate(212 195) rotate(-12)">
 <circle r="172" fill="none" stroke="#008252" stroke-opacity=".22" stroke-dasharray="3 7"/>
 <rect x="-115" y="-91" width="230" height="230" rx="62" fill="#126148" opacity=".13"/>
 <rect x="-115" y="-102" width="230" height="230" rx="62" fill="#00754d"/>
 <rect x="-115" y="-115" width="230" height="230" rx="62" fill="url(#oLeaf)"/>
 <path fill="white" d="M-66 60Q-90 -69 68 -69Q79 72 -66 60Z"/>
 </g>
 <path fill="#6ccf78" d="M58 136Q-4 131 10 63Q74 73 58 136Z"/>
 <path fill="#00af78" d="M325 69Q325 9 397 17Q386 81 325 69Z"/>
 <path fill="#629ef1" d="M365 293l8 24 24 8-24 8-8 24-8-24-24-8 24-8Z"/>
 <circle cx="51" cy="282" r="10" fill="#00ae68"/></svg>
 </div>
 <div class="aboutFeatures">${features.map(([icon, name, text, action, href]) => `<div>${createElement(icon).outerHTML}<h2>${name}</h2><p>${text}</p><a href="${href}">${action} →</a></div>`).join("")}</div>
 <div class="aboutSplit" id="team"><div><small>01　/　TEAM</small><h2>오픈스프링을 만드는 사람들</h2></div>
 <div><h3>Winter Lanuarii Lee　<a href="https://github.com/winterliy">@winterliy ↗</a></h3>
 <p>OpenSpring 저장소를 관리하고 문서 변경을 검토합니다. 공개 프로젝트와 개발 활동은 인물 문서에서 볼 수 있어요.</p>
 <a href="#w/winterliy">인물 문서 →</a>　<a href="#projects">공개 프로젝트 →</a>
 <h3>문서 작성자와 개발 기여자</h3><p>오타 한 줄을 고치거나 새 도구를 만드는 일까지, 기여한 내용은 공개 기록에 남습니다.</p>
 <a href="#changes">문서 변경 기록 →</a>　<a href="${repo}/graphs/contributors">GitHub 기여자 ↗</a></div></div>
 <div class="aboutSplit" id="join"><div><small>02　/　CONTRIBUTE</small><h2>첫 문서를 제안해 보세요</h2><a href="#writer">Spring Writer 열기 →</a></div>
 <div><ol><li><b>작성</b><p>Writer에서 새 문서를 쓰거나 기존 문서의 ‘편집 제안’을 누르세요.</p></li>
 <li><b>검토 요청</b><p>미리보기를 확인한 뒤 .ispr 파일을 내려받고, GitHub의 <a href="${repo}/tree/main/posts">posts 폴더</a>에 변경을 제안하세요.</p></li>
 <li><b>게시</b><p>관리자 검토를 거쳐 병합되면 사이트와 검색 결과에 자동으로 반영됩니다.</p></li></ol>
 <a href="#w/기여하기">기여 안내 →</a>　<a href="#help">오류 신고·기능 제안 →</a></div></div>
 <footer><a href="#">← OpenSpring 홈</a>　·　<a href="#w/OpenSpring">프로젝트 문서</a></footer></div>`;
  const target = part === "team" || part === "join" ? part : "overview";
  const heading = main.querySelector<HTMLElement>(
    "#" + target + " :is(h1,h2)",
  )!;
  heading.tabIndex = -1;
  heading.focus({ preventScroll: true });
  if (target !== "overview") document.getElementById(target)?.scrollIntoView();
}
