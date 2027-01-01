import { brand, descriptions, display } from "./catalog";
import { planner, saveButton } from "./planner";
import { names, internal, publishingKinds, sections } from "./catalog";
import { esc, url } from "./wiki";
import { btn } from "./blocks";
import { currentMember, account } from "./cloud";
import { openSettings } from "./settings";
import "./hub.css";

const links: Record<string, string[][]> = {
  realty: [
    ["국토교통부 실거래가", "https://rt.molit.go.kr/"],
    ["공시가격", "https://www.realtyprice.kr/"],
    ["청약홈", "https://www.applyhome.co.kr/"],
    ["지역 지도", "#places"],
  ],
  stocks: [
    ["한국거래소 시장 데이터", "https://data.krx.co.kr/"],
    ["기업 공시 DART", "https://dart.fss.or.kr/"],
    [
      "종목 검색",
      "https://finance.naver.com/search/searchList.naver?query={q}",
    ],
  ],
  bank: [
    ["금융감독원 금융상품 한눈에", "https://finlife.fss.or.kr/"],
    ["은행연합회 소비자포털", "https://portal.kfb.or.kr/"],
    ["서민금융진흥원", "https://www.kinfa.or.kr/"],
    ["가계부", "#ledger"],
  ],
  donate: [
    ["해피빈", "https://happybean.naver.com/"],
    ["같이가치", "https://together.kakao.com/"],
    ["사랑의열매", "https://www.chest.or.kr/"],
  ],
  travel: [
    ["대한민국 구석구석", "https://korean.visitkorea.or.kr/"],
    ["여행 수첩", "#trip"],
    ["맛집과 음식", "#food"],
    ["지도에서 찾기", "#places/{q}"],
  ],
  hotel: [
    ["숙소 검색", "https://www.booking.com/searchresults.ko.html?ss={q}"],
    ["호텔 지도", "#places/{q}"],
    ["여행 수첩", "#trip"],
  ],
  tickets: [
    ["공연 예매 · YES24", "https://ticket.yes24.com/"],
    ["티켓링크", "https://www.ticketlink.co.kr/"],
    ["공연 정보 · KOPIS", "https://www.kopis.or.kr/"],
    [display("calendar"), "#calendar"],
  ],
  flight: [
    ["항공권 검색", "https://www.google.com/travel/flights?q={q}"],
    ["인천공항", "https://www.airport.kr/"],
    ["한국공항공사", "https://www.airport.co.kr/"],
  ],
  ship: [
    ["여객선 예매 · 가보고 싶은 섬", "https://island.haewoon.co.kr/"],
    ["항구 찾기", "#places/{q}"],
  ],
  train: [
    ["코레일", "https://www.korail.com/"],
    ["SRT", "https://etk.srail.kr/"],
    ["역 찾기", "#places/{q}"],
  ],
  bus: [
    ["고속버스", "https://www.kobus.co.kr/"],
    ["시외버스", "https://www.bustago.or.kr/"],
    ["터미널 찾기", "#places/{q}"],
  ],
  news: [
    ["정책브리핑", "https://www.korea.kr/"],
    ["뉴스 검색", "https://search.naver.com/search.naver?where=news&query={q}"],
  ],
  education: [
    ["문법 실습", "#w/문법 안내"],
    ["코드 실습", "#writer"],
    ["컴포넌트", "#components"],
  ],
  developers: [
    ["컴포넌트", "#components"],
    ["Writer", "#writer"],
    ["문서 도구", "#w/문서 도구"],
    ["변경 기록", "#changes"],
    ["개발 문의", "#support"],
  ],
  privacy: [
    ["내 계정", "#account"],
    ["고객센터", "#help"],
  ],
  membership: [
    ["내 계정", "#account"],
    ["구독 문서", "#watch"],
    ["내 서재", "#shelf"],
    ["회원 공간", "#cafe"],
    [display("blog"), "#blog"],
  ],
  food: [["음식점 지도", "#places/{q}"]],
  shop: [
    ["중고거래", "#market"],
    ["구매 문의함", "#note"],
  ],
  dictionary: [
    [
      "국립국어원 표준국어대사전",
      "https://stdict.korean.go.kr/search/searchResult.do?searchKeyword={q}",
    ],
  ],
  books: [
    ["내 서재", "#shelf"],
    ["도서 검색", "https://search.kyobobook.co.kr/search?keyword={q}"],
  ],
  encyclopedia: [["위키 통합검색", "#search/{q}"]],
};
const labels: Record<string, string> = {
  membership:
    "기본 회원은 무료입니다. 이메일 인증 후 문서 편집, 개인 도구, 작품 등록과 메시지를 사용할 수 있습니다.",
  privacy:
    "문서, 공개 글과 첨부 파일은 누구나 볼 수 있습니다. 다이어리, 주소록, 가계부는 계정에 저장합니다. 공개 문의에는 개인정보를 적지 마세요.",
  developers:
    "문서 도구와 컴포넌트를 시험하거나 문서 편집과 서비스 오류를 제보하세요.",
  stocks: "시세와 공시는 원문에서 확인하세요. 이곳에서는 주문을 받지 않습니다.",
  bank: "금융기관 정보와 상품 비교로 연결합니다. 대출 신청이나 개인정보 입력은 받지 않습니다.",
  realty: "지역과 거래 가격은 공식 열람 서비스에서 확인하세요.",
  donate: "기부처 선택, 결제와 영수증 발급은 해당 기관에서 진행합니다.",
  tickets: "공연 일정과 잔여석을 확인하고 예매처에서 구매하세요.",
};
function resources(host: HTMLElement, mode: string, q: string) {
  const choices = links[mode] || [];
  if (!choices.length) return;
  const bar = document.createElement("div"),
    input = document.createElement("input"),
    grid = document.createElement("div");
  grid.className = "hubLinks";
  bar.className = "sbar";
  input.type = "search";
  input.placeholder = "검색어 또는 장소 입력";
  input.value = q;
  if (choices.some(([, path]) => path.includes("{q}"))) {
    bar.append(input);
    host.append(bar);
  }
  const redraw = () => {
    grid.replaceChildren();
    for (const [name, path] of choices) {
      const a = document.createElement("a");
      const external = path.startsWith("https:");
      a.textContent =
        (!external && brand[path.slice(1)] ? display(path.slice(1)) : name) +
        (external ? " ↗" : " →");
      a.href = path.replace("{q}", url(input.value.trim()));
      if (external) {
        a.target = "_blank";
        a.rel = "noopener noreferrer";
      }
      grid.append(a);
    }
  };
  input.oninput = redraw;
  redraw();
  host.append(grid);
  if (
    ["travel", "hotel", "train", "bus", "flight", "ship", "tickets"].includes(
      mode,
    )
  ) {
    const nav = document.createElement("nav");
    nav.innerHTML =
      Object.entries(sections["여행과 교통"])
        .filter(([key]) => key !== mode)
        .map(([k]) => `<a href="#${k}">${display(k)}</a>`)
        .join("") + `<a href="#trip">${display("trip")}</a>`;
    host.append(nav);
  }
}
function lookup(host: HTMLElement, kind: string, q: string) {
  const input = document.createElement("input"),
    list = document.createElement("div"),
    bar = document.createElement("div");
  input.type = "search";
  input.value = q;
  input.placeholder = brand[kind] + " 검색";
  input.maxLength = 120;
  list.className = "hubList";
  bar.className = "sbar";
  const books = kind === "books",
    wiki = kind === "dictionary" ? "ko.wiktionary.org" : "ko.wikipedia.org";
  let seq = 0;
  async function go() {
    const term = input.value.trim();
    if (!term) return;
    const n = ++seq;
    list.textContent = "검색 중…";
    try {
      const address = books
        ? "https://openlibrary.org/search.json?limit=12&fields=key,title,author_name,first_publish_year&q=" +
          url(term)
        : "https://" +
          wiki +
          "/w/api.php?action=query&list=search&format=json&origin=*&srsearch=" +
          url(term);
      const res = await fetch(address, { signal: AbortSignal.timeout(9000) });
      if (!res.ok) throw Error();
      const data = await res.json();
      if (n !== seq) return;
      list.replaceChildren();
      for (const result of books ? data.docs : data.query.search) {
        const tile = document.createElement("a");
        tile.className = "hubTile";
        tile.target = "_blank";
        tile.rel = "noreferrer";
        tile.href = books
          ? "https://openlibrary.org" + result.key
          : "https://" + wiki + "/wiki/" + url(result.title);
        tile.innerHTML = `<small>${books ? "Open Library" : wiki}</small><h3>${esc(result.title)} ↗</h3><p>${esc(books ? [...(result.author_name || []), result.first_publish_year].filter(Boolean).join(" · ") : result.snippet.replace(/<[^>]*>/g, ""))}</p>`;
        if (books) {
          const card = document.createElement("div");
          card.className = "bookCard";
          card.append(
            tile,
            saveButton("내 서재에 저장", "shelf", () => ({
              title: result.title,
              body: [
                ...(result.author_name || []),
                result.first_publish_year,
                tile.href,
              ]
                .filter(Boolean)
                .join("\n"),
            })),
          );
          list.append(card);
        } else list.append(tile);
      }
      if (!list.childElementCount)
        list.textContent = "일치하는 항목이 없습니다.";
    } catch {
      list.textContent =
        "자료를 불러오지 못했습니다. 아래 링크에서 직접 검색하세요.";
    }
  }
  input.onkeydown = (e) => {
    if (e.key === "Enter" && !e.isComposing) go();
  };
  bar.append(input, btn("찾기", go));
  host.append(bar, list);
  if (q) go();
}
function translator(host: HTMLElement) {
  host.innerHTML =
    '<div class="sbar"><select aria-label="원문 언어"></select>→<select aria-label="번역 언어"></select></div><textarea rows="7" maxlength="3500" placeholder="번역할 글"></textarea><div class="sbar"></div><p class="hubBody">기기 내 번역을 사용합니다. 외부 번역 버튼을 선택하면 입력한 문장이 해당 사이트로 전달됩니다.</p>';
  const [from, to] = host.querySelectorAll("select"),
    field = host.querySelector("textarea")!,
    out = host.querySelector("p")!;
  for (const s of [from, to])
    for (const [key, v] of Object.entries({
      ko: "한국어",
      en: "영어",
      ja: "일본어",
      zh: "중국어",
      fr: "프랑스어",
      es: "스페인어",
      de: "독일어",
    }))
      s.add(new Option(v, key));
  to.value = "en";
  host.querySelectorAll(".sbar")[1].append(
    btn("번역", async () => {
      if (!field.value.trim()) return;
      if (from.value === to.value) {
        out.textContent = field.value;
        return;
      }
      try {
        out.textContent = "번역 준비 중…";
        const api = (window as any).Translator;
        const opts = { sourceLanguage: from.value, targetLanguage: to.value };
        const status = await api.availability(opts);
        if (
          status === "downloadable" &&
          !confirm("기기 번역 언어 팩을 다운로드할까요?")
        ) {
          out.textContent = "취소했습니다.";
          return;
        }
        const model = await api.create(opts);
        try {
          out.textContent = await model.translate(field.value);
        } finally {
          model.destroy();
        }
      } catch {
        out.textContent =
          "이 브라우저 또는 언어 조합은 기기 번역을 지원하지 않습니다.";
      }
    }),
    btn("언어 바꾸기", () => {
      const a = from.value;
      from.value = to.value;
      to.value = a;
    }),
    btn("외부 번역 ↗", () =>
      window.open(
        "https://translate.google.com/?sl=" +
          from.value +
          "&tl=" +
          to.value +
          "&text=" +
          url(field.value),
        "_blank",
        "noopener,noreferrer",
      ),
    ),
  );
}
export async function hub(main: HTMLElement, mode: string, q: string) {
  document.title = display(mode) + " · OpenSpring";
  const host = document.createElement("section");
  host.className = "studio serviceHub";
  main.replaceChildren(host);
  host.innerHTML = `<div class="hubHead"><a href="#special">OpenSpring　/　전체서비스</a><h1>${brand[mode]}</h1><strong>${descriptions[mode]}</strong>${labels[mode] ? "<p>" + labels[mode] + "</p>" : ""}</div>`;
  if (internal[mode]) {
    host.insertAdjacentHTML(
      "beforeend",
      `<a href="${internal[mode]}">INAZINA 내부망 열기 ↗</a>`,
    );
    return;
  }
  const pane = document.createElement("div");
  host.append(pane);
  if (mode === "places") {
    const { places } = await import("./places");
    if (pane.isConnected) places(pane, q);
    return;
  }
  if (mode === "translate") translator(pane);
  if (["dictionary", "books", "encyclopedia"].includes(mode))
    lookup(pane, mode, q);
  if (mode === "membership")
    pane.append(
      currentMember()
        ? "이메일 회원 · 기본 멤버십"
        : btn("로그인 · 회원가입", () => account()),
    );
  if (mode === "privacy") {
    pane.append(
      btn("개인정보 설정", openSettings),
      btn("검색·열람 기록 지우기", () => {
        if (confirm("이 브라우저의 검색 및 열람 기록을 삭제할까요?")) {
          localStorage.removeItem("osQueries");
          localStorage.removeItem("readOS");
          location.reload();
        }
      }),
      btn("저장한 핀 삭제", () => {
        if (confirm("모든 핀을 삭제할까요?")) localStorage.removeItem("osPins");
      }),
    );
  }
  if (
    [
      "travel",
      "hotel",
      "train",
      "bus",
      "ship",
      "flight",
      "tickets",
      "bank",
      "realty",
      "stocks",
      "donate",
    ].includes(mode)
  )
    planner(pane, mode);
  resources(host, mode, publishingKinds.includes(mode) ? "" : q);
  if (["mail", "note", "chat"].includes(mode)) {
    const { inbox } = await import("./inbox");
    if (pane.isConnected) inbox(pane, mode, q);
  }
  if (publishingKinds.includes(mode)) {
    const { publish } = await import("./publish");
    if (pane.isConnected) publish(pane, mode, q);
  }
}
