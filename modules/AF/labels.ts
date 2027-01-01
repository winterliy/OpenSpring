const ko = {
  title: "언어 및 지역 설정",
  description: "언어, 시간대, 통화를 선택하고 날짜와 금액이 어떻게 표시되는지 확인하세요.",
  zone: "시간대",
  currency: "통화",
  amount: "예시 금액",
  date: "날짜",
  time: "시간",
  number: "숫자 형식",
  total: "통화 형식",
  reset: "기본값으로 복원",
  invalid: "유효한 숫자를 입력하세요.",
  saved: "이 브라우저에 설정을 저장했습니다.",
  temporary: "설정을 저장할 수 없어 현재 화면에만 적용합니다.",
};

const en: typeof ko = {
  title: "Language and region",
  description: "Choose a language, time zone and currency to preview how dates and amounts appear.",
  zone: "Time zone",
  currency: "Currency",
  amount: "Sample amount",
  date: "Date",
  time: "Time",
  number: "Number format",
  total: "Currency format",
  reset: "Restore defaults",
  invalid: "Enter a valid number.",
  saved: "Preferences saved in this browser.",
  temporary: "Preferences could not be saved. They apply only to this view.",
};

export function labels(lang: "ko" | "en"): Readonly<typeof ko> {
  return lang === "en" ? en : ko;
}
