import { url } from "./wiki";
import {
  createElement,
  CloudSun,
  Cloud,
  Sun,
  CloudRain,
  Snowflake,
  CloudLightning,
} from "lucide";
const cities = {
  서울: [37.57, 126.98],
  부산: [35.18, 129.08],
  대구: [35.87, 128.6],
  인천: [37.46, 126.7],
  광주: [35.16, 126.85],
  대전: [36.35, 127.38],
  울산: [35.54, 129.31],
  세종: [36.48, 127.29],
  수원: [37.26, 127.03],
  춘천: [37.88, 127.73],
  강릉: [37.75, 128.88],
  청주: [36.64, 127.49],
  천안: [36.81, 127.15],
  전주: [35.82, 127.15],
  목포: [34.81, 126.39],
  포항: [36.02, 129.34],
  창원: [35.23, 128.68],
  제주: [33.5, 126.53],
};
function condition(code: number) {
  const [name, icon] =
    code === 0
      ? ["맑음", Sun]
      : code < 3
        ? ["구름 조금", CloudSun]
        : code === 3
          ? ["흐림", Cloud]
          : code <= 48
            ? ["안개", Cloud]
            : code >= 95
              ? ["뇌우", CloudLightning]
              : (code >= 71 && code <= 77) || code === 85 || code === 86
                ? ["눈", Snowflake]
                : ["비", CloudRain];
  return createElement(icon).outerHTML + name;
}
const options = (o: object) =>
  Object.keys(o)
    .map((k) => "<option>" + k + "</option>")
    .join("");
export function weather(host: HTMLElement) {
  host.innerHTML =
    '<div class="weatherTop"><b>날씨</b><select aria-label="날씨 지역">' +
    options(cities) +
    '</select><button>새로고침</button></div><div aria-live="polite"></div><small>한국 시간 · <a href="https://open-meteo.com/" target="_blank" rel="noopener">Weather data by Open-Meteo ↗</a></small>';
  const city = host.querySelector("select")!,
    out = host.querySelector<HTMLElement>("[aria-live]")!;
  if (Object.hasOwn(cities, localStorage.osCity))
    city.value = localStorage.osCity;
  let version = 0;
  async function load(refresh = false) {
    const id = ++version;
    const name = city.value as keyof typeof cities;
    localStorage.osCity = name;
    const [lat, lon] = cities[name];
    const key = "forecast:" + name;
    out.textContent = "예보를 불러오는 중입니다.";
    try {
      let cached = JSON.parse(sessionStorage[key] || "null");
      if (refresh || !cached || Date.now() - cached.at > 600000) {
        const r = await fetch(
          "https://api.open-meteo.com/v1/forecast?latitude=" +
            lat +
            "&longitude=" +
            lon +
            "&current=temperature_2m,apparent_temperature,weather_code,relative_humidity_2m&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=Asia%2FSeoul&forecast_days=3",
          { signal: AbortSignal.timeout(10000) },
        );
        if (!r.ok) throw Error();
        cached = { at: Date.now(), data: await r.json() };
        sessionStorage[key] = JSON.stringify(cached);
      }
      if (id !== version) return;
      const { current: c, daily: d } = cached.data;
      const now = document.createElement("div");
      now.className = "weatherNow";
      now.innerHTML =
        condition(Number(c.weather_code)) +
        " <strong>" +
        Number(c.temperature_2m) +
        "°</strong>";
      const detail = document.createElement("small");
      detail.textContent =
        c.time.slice(11) +
        " 기준 · 체감 " +
        c.apparent_temperature +
        "° · 습도 " +
        c.relative_humidity_2m +
        "%";
      const days = document.createElement("div");
      days.className = "days";
      for (let i = 0; i < 3; i++) {
        const day = document.createElement("div");
        day.textContent =
          ["오늘", "내일", "모레"][i] +
          " " +
          d.time[i].slice(5).replace("-", "/");
        const temps = document.createElement("b");
        temps.textContent =
          Math.round(d.temperature_2m_min[i]) +
          "° / " +
          Math.round(d.temperature_2m_max[i]) +
          "°";
        const rain = document.createElement("small");
        rain.textContent =
          "강수 " + (d.precipitation_probability_max[i] ?? "–") + "%";
        day.append(temps, rain);
        days.append(day);
      }
      out.replaceChildren(now, detail, days);
    } catch {
      if (id === version)
        out.textContent =
          "날씨를 가져오지 못했습니다. 잠시 후 새로고침해 주세요.";
    }
  }
  city.onchange = () => load();
  host.querySelector("button")!.onclick = () => load(true);
  load();
}
const issues = "https://github.com/winterliy/OpenSpring/issues";
export const toolsNav =
  '<nav class="utilities"><a href="#weather">날씨</a><a href="#special">전체서비스</a><a href="#help">고객센터</a></nav>';
export function services(main: HTMLElement, mode: string) {
  if (!["weather", "help"].includes(mode)) return false;
  main.innerHTML = toolsNav + '<section class="service"></section>';
  const box = main.querySelector("section")!;
  if (mode === "help") {
    box.innerHTML =
      "<h1>고객센터</h1><p>유형을 선택하면 GitHub에서 문의를 작성할 수 있습니다. 제출한 내용은 공개되므로 개인정보와 비밀번호를 적지 마세요.</p>" +
      [
        [
          "오류 신고",
          "발생한 페이지",
          "재현 순서",
          "기대한 결과와 실제 결과",
          "브라우저 및 기기",
        ],
        ["문서 정정", "문서 주소", "수정할 부분", "근거 자료"],
        ["기능 제안", "사용 중 겪은 불편", "제안 내용"],
        ["이용 문의", "궁금한 점", "이미 시도한 방법"],
      ]
        .map(
          ([name, ...fields]) =>
            '<a class="row" target="_blank" rel="noopener" href="' +
            issues +
            "/new?title=" +
            url("[" + name + "] ") +
            "&amp;body=" +
            url(fields.map((f) => "### " + f + "\n\n").join("\n")) +
            '">' +
            name +
            " <span>Issue 작성 ↗</span></a>",
        )
        .join("") +
      '<nav><a href="' +
      issues +
      '">문의 목록 ↗</a><a href="#w/문법 안내">문법 안내</a><a href="#w/기여하기">기여 방법</a></nav>';
  } else if (mode === "weather") weather(box);
  return true;
}
