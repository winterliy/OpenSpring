import { cities, weather } from "./services";
import { Parser } from "expr-eval-fork";
import "./answers.css";

const zones: Record<string, string> = {
  서울: "Asia/Seoul",
  한국: "Asia/Seoul",
  도쿄: "Asia/Tokyo",
  일본: "Asia/Tokyo",
  베이징: "Asia/Shanghai",
  상하이: "Asia/Shanghai",
  홍콩: "Asia/Hong_Kong",
  타이베이: "Asia/Taipei",
  방콕: "Asia/Bangkok",
  싱가포르: "Asia/Singapore",
  두바이: "Asia/Dubai",
  뉴델리: "Asia/Kolkata",
  런던: "Europe/London",
  파리: "Europe/Paris",
  베를린: "Europe/Berlin",
  로마: "Europe/Rome",
  뉴욕: "America/New_York",
  시카고: "America/Chicago",
  샌프란시스코: "America/Los_Angeles",
  로스앤젤레스: "America/Los_Angeles",
  LA: "America/Los_Angeles",
  밴쿠버: "America/Vancouver",
  토론토: "America/Toronto",
  시드니: "Australia/Sydney",
  오클랜드: "Pacific/Auckland",
  UTC: "UTC",
};
const groups: Record<string, Record<string, number>> = {
  길이: {
    m: 1,
    km: 1000,
    cm: 0.01,
    mm: 0.001,
    in: 0.0254,
    ft: 0.3048,
    yd: 0.9144,
    mi: 1609.344,
  },
  질량: {
    kg: 1,
    g: 0.001,
    mg: 1e-6,
    t: 1000,
    lb: 0.45359237,
    oz: 0.028349523125,
    근: 0.6,
  },
  넓이: { "㎡": 1, 평: 400 / 121, ha: 10000, "㎢": 1e6, "ft²": 0.09290304 },
  온도: { "°C": 1, "°F": 1, K: 1 },
  부피: { L: 1, mL: 0.001, "m³": 1000, gal: 3.785411784 },
  속도: { "km/h": 1, "m/s": 3.6, mph: 1.609344 },
  시간: { 초: 1, 분: 60, 시간: 3600, 일: 86400, 주: 604800 },
  데이터: {
    B: 1,
    KB: 1e3,
    MB: 1e6,
    GB: 1e9,
    TB: 1e12,
    KiB: 1024,
    MiB: 1024 ** 2,
    GiB: 1024 ** 3,
  },
};
const aliases: Record<string, string> = {
  미터: "m",
  킬로미터: "km",
  센티미터: "cm",
  센치: "cm",
  밀리미터: "mm",
  인치: "in",
  피트: "ft",
  마일: "mi",
  킬로: "kg",
  킬로그램: "kg",
  그램: "g",
  파운드: "lb",
  제곱미터: "㎡",
  m2: "㎡",
  km2: "㎢",
  "km²": "㎢",
  m3: "m³",
  ft2: "ft²",
  "m²": "㎡",
  섭씨: "°C",
  화씨: "°F",
  도: "°C",
  c: "°C",
  f: "°F",
  리터: "L",
  밀리리터: "mL",
  갤런: "gal",
};
const units = new Map(
  Object.values(groups)
    .flatMap(Object.keys)
    .map((u) => [u.toLowerCase(), u] as const),
);
for (const [alias, name] of Object.entries(aliases)) units.set(alias, name);
const unit = (name: string) => units.get(name.toLowerCase());
const options = (el: HTMLSelectElement, items: string[]) =>
  el.replaceChildren(...items.map((s) => new Option(s, s)));
const fmt = (n: number) =>
  Number.isFinite(n)
    ? String(Number(n.toPrecision(12)))
    : "계산 범위를 확인하세요.";
function converter(
  box: HTMLElement,
  amount: string,
  from: string,
  to?: string,
) {
  box.innerHTML =
    '<strong>단위변환</strong><select aria-label="단위 종류"></select><div><input aria-label="변환할 값" type="number" step="any"><select aria-label="기준 단위"></select><button aria-label="단위 맞바꾸기">⇄</button><select aria-label="결과 단위"></select></div><output></output>';
  const [kind, a, b] = box.querySelectorAll("select"),
    input = box.querySelector("input")!,
    out = box.querySelector("output")!;
  options(kind, Object.keys(groups));
  kind.value = Object.keys(groups).find((k) => Object.hasOwn(groups[k], from))!;
  function draw() {
    const x = input.valueAsNumber,
      u = a.value,
      v = b.value,
      g = groups[kind.value];
    const c = u === "°F" ? ((x - 32) * 5) / 9 : u === "K" ? x - 273.15 : x;
    const y =
      kind.value === "온도"
        ? v === "°F"
          ? (c * 9) / 5 + 32
          : v === "K"
            ? c + 273.15
            : c
        : (x * g[u]) / g[v];
    out.value = !Number.isFinite(x)
      ? "숫자를 입력하세요."
      : Number.isFinite(y)
        ? fmt(y) + " " + v
        : fmt(y);
  }
  function reset() {
    for (const s of [a, b]) options(s, Object.keys(groups[kind.value]));
    b.selectedIndex = 1;
    draw();
  }
  kind.onchange = reset;
  reset();
  // HTML number inputs reject leading plus signs and trailing decimal points.
  input.value = String(Number(amount));
  a.value = from;
  b.value = to || Array.from(b.options).find((o) => o.value !== from)!.value;
  box.querySelector("button")!.onclick = () => {
    [a.value, b.value] = [b.value, a.value];
    draw();
  };
  box.oninput = draw;
  draw();
}
function clock(box: HTMLElement, place: string) {
  box.innerHTML =
    '<strong>세계시계</strong><select aria-label="도시"></select><output></output><small></small>';
  const city = box.querySelector("select")!;
  options(city, Object.keys(zones));
  city.value = place;
  const out = box.querySelector("output")!,
    date = box.querySelector("small")!;
  out.setAttribute("aria-live", "off");
  let zone = "",
    timeFormat: Intl.DateTimeFormat,
    dayFormat: Intl.DateTimeFormat;
  const tick = () => {
    const timeZone = zones[city.value];
    if (zone !== timeZone) {
      zone = timeZone;
      timeFormat = new Intl.DateTimeFormat("ko-KR", {
        timeZone,
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hourCycle: "h23",
      });
      dayFormat = new Intl.DateTimeFormat("ko-KR", {
        timeZone,
        dateStyle: "full",
      });
    }
    const now = new Date();
    out.value = timeFormat.format(now);
    const caption = dayFormat.format(now) + " · " + timeZone;
    if (date.textContent !== caption) date.textContent = caption;
  };
  city.onchange = tick;
  tick();
  const id = setInterval(() => {
    if (!box.isConnected) clearInterval(id);
    else if (!document.hidden) tick();
  }, 1000);
}
function calculator(box: HTMLElement, initial: string) {
  box.innerHTML =
    '<strong>계산기</strong><input aria-label="계산식" maxlength="128" placeholder="(12 + 3) × 4"><output></output><div class="numpad"></div>';
  const input = box.querySelector("input")!,
    out = box.querySelector("output")!;
  const draw = () => {
    if (input.value.length > 128) {
      out.value = "수식은 128자 이내로 입력하세요.";
      return;
    }
    const s = input.value
      .replaceAll("×", "*")
      .replaceAll("÷", "/")
      .replaceAll("−", "-")
      .replace(/((?:\d+(?:\.\d*)?|\.\d+))%/g, "($1/100)");
    if (!s.trim()) {
      out.value = "0";
      return;
    }
    try {
      if (!/^[\d.\s()+*/^%-]{1,180}$/.test(s)) throw Error();
      out.value = fmt(Parser.evaluate(s));
    } catch {
      out.value = "수식을 확인하세요.";
    }
  };
  input.value = initial;
  input.oninput = draw;
  draw();
  for (const label of [
    "(",
    ")",
    "⌫",
    "AC",
    "7",
    "8",
    "9",
    "÷",
    "4",
    "5",
    "6",
    "×",
    "1",
    "2",
    "3",
    "-",
    "0",
    ".",
    "=",
    "+",
  ]) {
    const b = document.createElement("button");
    b.textContent = label;
    b.onclick = () => {
      if (label === "AC") input.value = "";
      else if (label === "⌫") input.value = input.value.slice(0, -1);
      else if (label === "=") {
        if (Number.isFinite(Number(out.value))) input.value = out.value;
      } else if (input.value.length < 128) input.value += label;
      draw();
    };
    box.querySelector(".numpad")!.append(b);
  }
}
export function answer(host: HTMLElement, raw: string) {
  const q = raw.trim(),
    box = document.createElement("section");
  box.className = "instant";
  box.setAttribute("aria-label", "바로 답변");
  const lower = q.toLowerCase();
  const place = Object.keys(zones).find((p) => lower.includes(p.toLowerCase()));
  const m =
    q.length > 96
      ? null
      : q.match(
          /^([+-]?(?:\d+(?:\.\d*)?|\.\d+))\s*([a-zA-Z23°㎡㎢²³가-힣/]+?)(?:(?:\s*(?:에서|을|를|->|→|=|to)\s*|\s+)([a-zA-Z23°㎡㎢²³가-힣/]+?)(?:으로|로)?)?$/i,
        );
  const a = unit(m?.[2] || ""),
    b = unit(m?.[3] || "");
  if (
    /^(?:계산기|계산)(?:\s|$)/.test(q) ||
    (/^[\d\s.()+×÷*/^%−-]+=?$/.test(q) &&
      /\d\s*[+×÷*/^%−-]/.test(q) &&
      !/^\d{4}-\d\d-\d\d$/.test(q))
  )
    calculator(box, q.replace(/^계산기?\s*/, "").replace(/=$/, ""));
  else if (/^(단위\s*(변환기?|환산)|환산기)$/.test(q))
    converter(box, "1", "km", "m");
  else if (
    m &&
    a &&
    (!m[3] || b) &&
    Object.values(groups).some(
      (g) => Object.hasOwn(g, a) && (!b || Object.hasOwn(g, b)),
    )
  )
    converter(box, m[1], a, b);
  else if (
    /^(세계\s*시계|시계|현재\s*시간|지금\s*몇\s*시|시간)$/.test(q) ||
    (place && /(시각|시계|시간|몇\s*시)/.test(q))
  )
    clock(box, place || "서울");
  else if (/날씨|일기예보|^기온$/.test(q) && q.length <= 18)
    weather(
      box,
      Object.keys(cities).find((k) => q.includes(k)),
    );
  else return;
  host.prepend(box);
}
