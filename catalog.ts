export const sections: Record<string, Record<string, string>> = {
  "일상 기록": {
    diary: "다이어리",
    ledger: "가계부",
    contacts: "주소록",
    trip: "여행 수첩",
    shelf: "내 서재",
  },
  "소통과 업무": {
    mail: "메일",
    note: "쪽지",
    chat: "도란",
    forms: "폼",
    works: "INAZINA Workspace",
    plaza: "게시판 · 광장",
    qa: "궁금해",
    expert: "길잡이",
    membership: "멤버십",
  },
  "영상과 창작": {
    series: "상영관",
    clip: "찰나",
    live: "라이브",
    novel: "웹소설",
    webtoon: "웹툰",
    news: "뉴스",
    food: "음식",
  },
  "공부와 도구": {
    dictionary: "사전",
    books: "도서 · 책",
    encyclopedia: "지식숲",
    translate: "번역기",
    education: "교육센터",
    developers: "개발자센터",
    privacy: "개인정보센터",
  },
  "쇼핑과 금융": {
    shop: "쇼핑",
    market: "중고거래",
    ads: "Ads 광고",
    donate: "기부",
    realty: "부동산",
    stocks: "주식 · 증권",
    bank: "은행 · 대출 정보",
  },
  "여행과 교통": {
    places: "지도",
    travel: "여행",
    hotel: "호텔",
    tickets: "티켓",
    flight: "항공",
    ship: "여객선",
    train: "기차",
    bus: "버스",
  },
};
export const names: Record<string, string> = Object.assign(
  {},
  ...Object.values(sections),
);
const official = "https://winterliy.github.io/INAZINA/";
export function resolvePlaza(path?: string) {
  return path === undefined || path === "naru"
    ? official + "naru/?route=/board"
    : official;
}

export const destinations: Readonly<Record<string, string>> = Object.freeze({
  works: official,
  plaza: resolvePlaza(import.meta.env?.VITE_INAZINA_PLAZA_PATH),
});
export const personalNames = sections["일상 기록"];
export const publishingKinds = [
  "forms",
  "expert",
  "qa",
  "shop",
  "market",
  "ads",
  "education",
  ...Object.keys(sections["영상과 창작"]),
];

export const keepName = "갈피";
// Prior product names are search aliases only. Routes and database keys stay stable.
export const serviceAliases: Record<string, [string, string]> = {
  chat: ["톡톡", "회원 대화"],
  qa: ["지식iN", "질문과 답변"],
  expert: ["엑스퍼트", "전문 분야 상담"],
  series: ["시리즈", "영상"],
  clip: ["클립", "짧은 영상"],
  keep: ["Keep", "링크 보관"],
  encyclopedia: ["지식백과", "백과사전"],
  works: ["웍스", "업무 공간"],
};

// Publish a verified route at build time. Browsing the directory must never
// fetch another site's HTML or send account, search or session data to it.
export function resolveWorkspace(path?: string) {
  return path === "workspace" || path === "work"
    ? destinations.works + path + "/"
    : destinations.works;
}

export const workspaceLink = resolveWorkspace(
  import.meta.env?.VITE_INAZINA_WORKSPACE_PATH,
);

// Keep the promise contract for existing callers in the portal.
export async function workspaceURL() {
  return workspaceLink;
}
