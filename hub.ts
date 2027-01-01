import { planner, saveButton } from "./planner";
import { names, internal, publishingKinds, sections } from "./catalog";
import { esc, url } from "./wiki";
import { btn, toast } from "./blocks";
import { empty, shell, split } from "./shell";
import {
  createElement,
  ArrowLeftRight,
  ArrowUpRight,
  ChevronRight,
} from "lucide";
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
    ["캘린더", "#calendar"],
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
    ["블로그", "#blog"],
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
  forms:
    "질문을 한 줄에 하나씩 입력하세요. 응답은 작성자와 응답자만 볼 수 있습니다.",
  ads: "회원이 직접 공개하는 무료 홍보 게시판입니다. 광고에는 출처 링크를 넣어 주세요.",
  shop: "판매할 상품과 가격을 등록하세요. 구매 문의는 쪽지로 보냅니다. 판매자가 등록한 Stripe 링크에서 외부 결제가 가능합니다. 배송은 판매자가 관리합니다.",
  market:
    "중고 물품의 상태와 거래 지역을 적어 주세요. 거래 문의는 쪽지로 주고받습니다.",
  news: "회원이 공유한 뉴스입니다. 원문 링크와 직접 쓴 요약을 올려 주세요.",
  education: "강의와 실습 자료를 공유하고 댓글로 질문하세요.",
  expert:
    "경험과 전문 분야를 소개하고 쪽지로 상담을 받습니다. 자격은 별도로 검증하지 않습니다.",
  qa: "질문을 올리고 공개 답변을 주고받으세요.",
  food: "레시피나 맛집의 위치, 메뉴와 가격을 소개하세요.",
  novel: "작품 제목과 회차를 적고 본문에 직접 쓴 이야기를 연재하세요.",
  webtoon: "공개 가능한 이미지 주소를 읽는 순서대로 한 줄씩 넣으세요.",
  series:
    "직접 만든 영상과 회차를 공유하세요. MP4 또는 WebM 주소로 재생합니다.",
  clip: "세로형 짧은 영상을 공유하세요. MP4 또는 WebM 주소로 재생합니다.",
  live: "공개 HLS 주소로 시청하거나 회원끼리 카메라와 마이크로 방송합니다. 직접 연결 시 상대방에게 IP 주소가 노출될 수 있습니다.",
  dictionary: "위키낱말사전에서 뜻을 찾습니다.",
  encyclopedia: "한국어 위키백과에서 찾습니다.",
  books: "Open Library에서 책을 찾아 내 서재에 저장하세요.",
  translate:
    "기기 내 번역을 사용합니다. 외부 번역 버튼을 선택하면 입력한 문장이 해당 사이트로 전달됩니다.",
  places: "장소를 찾아 핀으로 저장하고 위치 링크를 공유하세요.",
  travel: "갈 곳을 찾고 일정을 여행 수첩에 저장하세요.",
  hotel: "예약 사이트로 이동해 찾고, 일정은 여행 수첩에 저장하세요.",
  flight: "예약 사이트로 이동해 찾고, 일정은 여행 수첩에 저장하세요.",
  ship: "예약 사이트로 이동해 찾고, 일정은 여행 수첩에 저장하세요.",
  train: "예약 사이트로 이동해 찾고, 일정은 여행 수첩에 저장하세요.",
  bus: "예약 사이트로 이동해 찾고, 일정은 여행 수첩에 저장하세요.",
  works: "INAZINA 내부망에서만 열립니다.",
  plaza: "INAZINA 내부망에서만 열립니다.",
};
const searchHints: Record<string, string> = {
  stocks: "종목명 또는 코드",
  travel: "지역 또는 장소",
  hotel: "지역 또는 숙소 이름",
  flight: "출발지와 도착지",
  ship: "항구 또는 섬 이름",
  train: "역 이름",
  bus: "터미널 이름",
  news: "뉴스 검색어",
  food: "지역 또는 음식",
};
const plans = [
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
];
/** 바로가기 목록. field를 넘기면 그 입력칸의 검색어를 링크에 함께 쓴다. */
function resources(
  host: HTMLElement,
  mode: string,
  q: string,
  field?: HTMLInputElement,
) {
  const choices = links[mode] || [];
  if (!choices.length) return;
  const rows = document.createElement("div");
  rows.className = "linkRows";
  const input = field || document.createElement("input");
  if (!field && choices.some(([, path]) => path.includes("{q}"))) {
    const bar = document.createElement("div");
    bar.className = "sbar";
    input.type = "search";
    input.placeholder = searchHints[mode] || "검색어 또는 장소 입력";
    input.setAttribute("aria-label", input.placeholder);
    input.value = q;
    input.onkeydown = (e) => {
      if (e.key === "Enter" && !e.isComposing && input.value.trim())
        rows.querySelector<HTMLElement>("[data-q]")?.click();
    };
    bar.append(input);
    host.append(bar);
  }
  const redraw = () => {
    const term = input.value.trim();
    rows.replaceChildren();
    for (const [name, path] of choices) {
      const a = document.createElement("a"),
        external = path.startsWith("https:"),
        uses = path.includes("{q}");
      a.href = path.replace("{q}", url(term));
      const note =
        uses && term
          ? "‘" + term + "’ 검색"
          : external
            ? new URL(a.href).hostname.replace(/^www\./, "")
            : "";
      a.innerHTML = `<span><strong>${esc(name)}</strong>${note ? `<small>${esc(note)}</small>` : ""}</span>${createElement(external ? ArrowUpRight : ChevronRight).outerHTML}`;
      if (uses) a.dataset.q = "";
      if (external) {
        a.target = "_blank";
        a.rel = "noopener noreferrer";
      }
      rows.append(a);
    }
  };
  input.addEventListener("input", redraw);
  redraw();
  host.append(rows);
}
function lookup(host: HTMLElement, side: HTMLElement, kind: string, q: string) {
  const input = document.createElement("input"),
    list = document.createElement("div"),
    bar = document.createElement("div");
  input.type = "search";
  input.value = q;
  input.placeholder = names[kind] + " 검색";
  input.setAttribute("aria-label", input.placeholder);
  input.maxLength = 120;
  list.className = "entryRows";
  list.setAttribute("aria-live", "polite");
  bar.className = "sbar";
  const books = kind === "books",
    wiki = kind === "dictionary" ? "ko.wiktionary.org" : "ko.wikipedia.org";
  list.append(empty("찾을 말을 입력하세요."));
  let seq = 0;
  async function go() {
    const term = input.value.trim();
    if (!term) return;
    const n = ++seq;
    list.replaceChildren(empty("검색 중…"));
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
        tile.className = "entryRow";
        tile.target = "_blank";
        tile.rel = "noreferrer";
        tile.href = books
          ? "https://openlibrary.org" + result.key
          : "https://" + wiki + "/wiki/" + url(result.title);
        const note = books
          ? [...(result.author_name || []), result.first_publish_year]
              .filter(Boolean)
              .join(" · ")
          : new DOMParser().parseFromString(result.snippet, "text/html").body
              .textContent || "";
        tile.innerHTML = `<strong>${esc(result.title)}</strong><span>${esc(note)}</span>`;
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
        list.append(empty("일치하는 항목이 없습니다."));
    } catch {
      if (n === seq)
        list.replaceChildren(
          empty("자료를 불러오지 못했습니다. 바로가기에서 직접 검색하세요."),
        );
    }
  }
  input.onkeydown = (e) => {
    if (e.key === "Enter" && !e.isComposing) go();
  };
  const find = btn("찾기", go);
  find.className = "primary";
  bar.append(input, find);
  host.append(bar, list);
  side.insertAdjacentHTML("beforeend", "<h2>바로가기</h2>");
  resources(side, kind, q, input);
  if (q) go();
}
function translator(host: HTMLElement) {
  host.innerHTML =
    '<div class="translator"><select aria-label="원문 언어"></select><span></span><select aria-label="번역 언어"></select><textarea rows="9" maxlength="3500" aria-label="번역할 글" placeholder="번역할 글"></textarea><output class="hubBody" data-empty="번역 결과"></output></div><div class="sbar"></div>';
  const [from, to] = host.querySelectorAll("select"),
    field = host.querySelector("textarea")!,
    out = host.querySelector("output")!;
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
  const swap = btn("", () => {
    const a = from.value;
    from.value = to.value;
    to.value = a;
  });
  swap.setAttribute("aria-label", "언어 바꾸기");
  swap.innerHTML = createElement(ArrowLeftRight).outerHTML;
  host.querySelector("span")!.replaceWith(swap);
  const run = btn("번역", async () => {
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
  });
  run.className = "primary";
  host.querySelector(".sbar")!.append(
    run,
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
  document.title = names[mode] + " · OpenSpring";
  const host = document.createElement("div");
  host.className = "studio spacePage serviceHub";
  host.dataset.kind = mode;
  main.replaceChildren(host);
  const publishing = publishingKinds.includes(mode),
    detail = publishing && !!q,
    [group, siblings] = Object.entries(sections).find(([, items]) =>
      Object.hasOwn(items, mode),
    )!;
  const head = shell(
    host,
    group,
    siblings,
    mode,
    detail ? "" : names[mode],
    labels[mode],
  );
  const pane = document.createElement("div");
  host.append(pane);
  if (internal[mode]) {
    const a = document.createElement("a");
    a.className = "primary";
    a.href = internal[mode];
    a.textContent = "INAZINA 내부망 열기 ↗";
    pane.append(a);
    return;
  }
  if (mode === "places") {
    const { places } = await import("./places");
    if (pane.isConnected) places(pane, q);
    return;
  }
  if (["mail", "note", "chat"].includes(mode)) {
    const { inbox } = await import("./inbox");
    if (pane.isConnected) inbox(pane, mode, q);
    return;
  }
  if (mode === "translate") return translator(pane);
  if (detail) {
    // 공개 범위와 IP 노출 안내는 글 화면에서도 보여야 한다
    if (["forms", "live"].includes(mode))
      pane.insertAdjacentHTML(
        "beforebegin",
        `<p class="hubNotice detail">${mode === "forms" ? "응답은 작성자와 응답자만 볼 수 있습니다." : labels[mode]}</p>`,
      );
    const { publish } = await import("./publish");
    if (pane.isConnected) publish(pane, mode, q);
    return;
  }
  if (["dictionary", "books", "encyclopedia"].includes(mode)) {
    const [body, side] = split(pane);
    return lookup(body, side, mode, q);
  }
  if (plans.includes(mode)) {
    const [body, side] = split(pane);
    resources(body, mode, q);
    planner(side, mode);
    return;
  }
  if (publishing) {
    let body = pane;
    if (links[mode]) {
      const [list, side] = split(pane);
      body = list;
      side.innerHTML = "<h2>바로가기</h2>";
      resources(side, mode, "");
    }
    const { publish } = await import("./publish");
    if (pane.isConnected) publish(body, mode, "", head!);
    return;
  }
  if (mode === "membership") {
    if (currentMember())
      pane.insertAdjacentHTML(
        "beforeend",
        '<p class="hubNotice">이메일 회원 · 기본 멤버십</p>',
      );
    else {
      const join = btn("로그인 · 회원가입", () => account());
      join.className = "primary";
      head!.append(join);
    }
  }
  if (mode === "privacy") {
    const box = document.createElement("div");
    box.className = "actionRows";
    for (const [name, text, run] of [
      ["개인정보 설정", "화면과 개인정보 설정을 엽니다.", openSettings],
      [
        "검색·열람 기록 지우기",
        "이 브라우저에 남은 검색어와 읽은 문서 기록을 지웁니다.",
        () => {
          if (confirm("이 브라우저의 검색 및 열람 기록을 삭제할까요?")) {
            localStorage.removeItem("osQueries");
            localStorage.removeItem("readOS");
            location.reload();
          }
        },
      ],
      [
        "저장한 핀 삭제",
        "지도에서 저장한 장소를 이 브라우저에서 지웁니다.",
        () => {
          if (confirm("모든 핀을 삭제할까요?")) {
            localStorage.removeItem("osPins");
            toast("저장한 핀을 삭제했습니다.");
          }
        },
      ],
    ] as [string, string, () => void][]) {
      const row = document.createElement("div");
      row.innerHTML = `<span><strong>${name}</strong><small>${text}</small></span>`;
      row.append(btn(name === "개인정보 설정" ? "열기" : "지우기", run));
      row.querySelector("button")!.setAttribute("aria-label", name);
      box.append(row);
    }
    pane.append(box);
  }
  resources(pane, mode, q);
}
