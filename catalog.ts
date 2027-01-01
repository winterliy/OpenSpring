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
    chat: "톡톡",
    forms: "폼",
    works: "웍스",
    plaza: "게시판 · 광장",
    qa: "지식iN",
    expert: "엑스퍼트",
    membership: "멤버십",
  },
  "영상과 창작": {
    series: "시리즈",
    clip: "클립",
    live: "라이브",
    novel: "웹소설",
    webtoon: "웹툰",
    news: "뉴스",
    food: "음식",
  },
  "공부와 도구": {
    dictionary: "사전",
    books: "도서 · 책",
    encyclopedia: "지식백과",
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
export const internal: Record<string, string> = {
  works: "https://workspace.inazina.localhost/",
  plaza: "https://naru.inazina.localhost/board",
};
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
