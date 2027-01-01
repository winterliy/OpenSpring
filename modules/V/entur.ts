// Read-only Entur Journey Planner v3. https://developer.entur.org/pages-journeyplanner-journeyplanner/
const examples = new Map([
  ["flight", ["air", "Oslo lufthavn", "Bergen lufthavn"]],
  ["train", ["rail", "Oslo S", "Lillestrøm stasjon"]],
  ["bus", ["bus", "Oslo bussterminal", "Helsfyr"]],
  ["ship", ["water", "Aker brygge", "Nesoddtangen"]],
]);
const oslo = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Europe/Oslo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

export function osloTime(value: string) {
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(value))
    throw Error("날짜와 시각을 확인하세요.");
  const matches = ["+01:00", "+02:00"]
    .map((offset) => value + ":00" + offset)
    .filter(
      (s) =>
        Number.isFinite(Date.parse(s)) &&
        oslo.format(new Date(s)) === value.replace("T", " "),
    );
  if (matches.length !== 1)
    throw Error("현지 시계 변경 시간입니다. 다른 시각을 선택하세요.");
  return matches[0];
}

type Station = {
  id: string;
  name: string;
  mode?: Record<string, unknown>[];
  country_a: string;
  label?: string;
};
type Leg = {
  mode: string;
  line?: { publicCode?: string; name?: string };
  expectedStartTime: string;
  expectedEndTime: string;
  realtime: boolean;
  fromPlace: { name: string };
  toPlace: { name: string };
};

async function request(path: string, signal: AbortSignal, body?: string) {
  const response = await fetch("https://api.entur.io/" + path, {
    method: body ? "POST" : "GET",
    body,
    signal,
    credentials: "omit",
    redirect: "error",
    referrerPolicy: "no-referrer",
    headers: {
      "ET-Client-Name": "winterliy-openspring",
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
  });
  if (!response.ok) throw Error("조회 실패");
  return response.json();
}

async function station(text: string, mode: string, signal: AbortSignal) {
  const params = new URLSearchParams({
    text,
    lang: "en",
    layers: "venue",
    size: "6",
  });
  const data = await request("geocoder/v1/autocomplete?" + params, signal);
  const candidates: Station[] = data.features
    .map((e: { properties: Station }) => e.properties)
    .filter(
      (s: Station) =>
        s?.country_a === "NOR" &&
        /^NSR:StopPlace:\d+$/.test(s.id) &&
        s.mode?.some((m) => Object.hasOwn(m, mode)),
    );
  const exact = candidates.filter((s) =>
    [s.name, s.label].some((n) => n?.toLowerCase() === text.toLowerCase()),
  );
  return exact.length === 1
    ? exact[0]
    : candidates.length === 1
      ? candidates[0]
      : undefined;
}

export async function departures(
  kind: string,
  from: string,
  to: string,
  when: string,
  signal: AbortSignal,
) {
  const mode = examples.get(kind)?.[0];
  if (
    !mode ||
    [from, to].some(
      (s) => !s.trim() || s.length > 80 || /@|https?:|\d[\d -]{7,}\d/i.test(s),
    )
  )
    throw Error("Invalid stop");
  const dateTime = osloTime(when);
  const [a, b] = await Promise.all([
    station(from, mode, signal),
    station(to, mode, signal),
  ]);
  if (!a || !b || a.id === b.id)
    return {
      route: "정류장을 구분하지 못했습니다. 정확한 현지 명칭을 입력하세요.",
      rows: [],
    };
  const query = `query Journeys($from:String!, $to:String!, $dateTime:DateTime!) {
    trip(from:{place:$from}, to:{place:$to}, dateTime:$dateTime, numTripPatterns:6,
      modes:{transportModes:[{transportMode:${mode}}]}) {
      tripPatterns { legs {mode expectedStartTime expectedEndTime realtime line {publicCode name} fromPlace{name} toPlace{name}} }
    }
  }`;
  const result = await request(
    "journey-planner/v3/graphql",
    signal,
    JSON.stringify({ query, variables: { from: a.id, to: b.id, dateTime } }),
  );
  const trips = result?.data?.trip?.tripPatterns;
  if (result.errors?.length || !Array.isArray(trips))
    throw Error("Invalid response");
  const rows: string[] = [];
  for (const trip of trips.slice(0, 6)) {
    const legs: Leg[] = trip.legs.filter((l: Leg) => l.mode !== "foot");
    if (!legs.length || legs.some((l) => l.mode !== mode)) continue;
    const segments = legs.map((leg) => {
      const label = leg.line?.publicCode || leg.line?.name || "";
      return [
        label,
        leg.fromPlace.name + " → " + leg.toPlace.name,
        oslo.format(new Date(leg.expectedStartTime)) +
          " → " +
          oslo.format(new Date(leg.expectedEndTime)),
        leg.realtime ? "실시간 예상" : "계획 시각",
      ]
        .filter(Boolean)
        .join(" · ");
    });
    rows.push(segments.join(" / 환승 / "));
  }
  return {
    route:
      [a.label || a.name, b.label || b.name].join(" → ") +
      " · " +
      (rows.length ? rows.length + "개 경로" : "조회된 운행편이 없습니다."),
    rows,
  };
}

export function entur(host: HTMLElement, kind: string) {
  const sample = examples.get(kind);
  if (!sample) return () => {};
  const block = document.createElement("details");
  block.innerHTML = `<summary>노르웨이 시간표 · Entur</summary>
  <p>노르웨이 구간만 제공합니다. 조회를 누르면 정류장 이름과 출발 시각을 Entur에 전송합니다. 현지 시각 기준이며 도보 구간은 생략합니다. 예매와 결제는 지원하지 않습니다.</p>
  <form class="sbar">
    <label>출발지 현지명<input required maxlength="80"></label>
    <label>도착지 현지명<input required maxlength="80"></label>
    <label>오슬로 시각<input type="datetime-local" required></label>
    <button type="submit">Entur 조회</button>
  </form>
  <p role="status"></p><ol></ol>
  <small>출처 · <a href="https://developer.entur.org/pages-journeyplanner-journeyplanner/" target="_blank" rel="noreferrer">Entur · NLOD</a> · 정류장 지도 자료 © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap 기여자</a></small>`;
  const [from, to, when] = block.querySelectorAll("input");
  from.value = sample[1];
  to.value = sample[2];
  when.value = oslo.format(new Date()).replace(" ", "T");
  const form = block.querySelector("form")!,
    button = form.querySelector("button")!,
    status = block.querySelector<HTMLElement>('[role="status"]')!,
    list = block.querySelector("ol")!;
  host.append(block);
  let active: AbortController | undefined;
  let cached:
    | { key: string; at: number; data: Awaited<ReturnType<typeof departures>> }
    | undefined;
  function reset() {
    active?.abort();
    active = undefined;
    status.textContent = "";
    list.replaceChildren();
    button.disabled = false;
  }
  form.oninput = reset;
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (active) return;
    reset();
    const a = from.value.trim(),
      b = to.value.trim();
    if (!a || !b || a === b) {
      status.textContent = "서로 다른 출발지와 도착지를 입력하세요.";
      return;
    }
    try {
      osloTime(when.value);
    } catch {
      status.textContent = "날짜와 현지 시계 변경 시간을 확인하세요.";
      return;
    }
    const key = JSON.stringify([a, b, when.value]);
    const ticket = (active = new AbortController());
    const timer = setTimeout(() => ticket.abort(), 12000);
    button.disabled = true;
    status.textContent = "운행편 조회 중…";
    try {
      if (cached?.key !== key || Date.now() - cached.at >= 60000) {
        const data = await departures(kind, a, b, when.value, ticket.signal);
        if (active !== ticket) return;
        cached = { data, key, at: Date.now() };
      }
      status.textContent =
        cached.data.route + " · 조회 " + oslo.format(cached.at);
      for (const text of cached.data.rows) {
        const item = document.createElement("li");
        item.textContent = text;
        list.append(item);
      }
    } catch {
      if (active === ticket)
        status.textContent =
          "조회에 실패했습니다. 입력값을 확인하고 다시 시도하세요.";
    } finally {
      clearTimeout(timer);
      if (active === ticket) {
        active = undefined;
        button.disabled = false;
      }
    }
  };
  return () => {
    reset();
    block.remove();
  };
}
