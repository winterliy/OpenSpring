import { domestic } from "./domestic.ts";
import { entur } from "./entur.ts";
import { maxTimetableBytes, routeKey, timetable, timetableHeader, type Timetable } from "./timetable.ts";
// Public read-only endpoint, no credentials. GET ?mode=...&from=...&to=...&date=YYYY-MM-DD
// JSON { services: [{ name, departure, arrival, status? }] }, times as local display strings.
const modes = new Map([
  ["flight", ["항공", "공항"]],
  ["train", ["기차", "역"]],
  ["ship", ["여객선", "항구"]],
  ["bus", ["버스", "터미널"]],
]);

export function transitEndpoint(value?: string) {
  if (!value) return;
  try {
    const endpoint = new URL(value);
    if (
      endpoint.protocol === "https:" &&
      !endpoint.username &&
      !endpoint.password &&
      !endpoint.search &&
      !endpoint.hash
    )
      return endpoint;
  } catch {
    return;
  }
}

export function transitRows(data: unknown) {
  if (
    !data ||
    typeof data !== "object" ||
    !("services" in data) ||
    !Array.isArray(data.services)
  )
    throw Error("Invalid schedule");
  const text = (v: unknown) =>
    typeof v === "string" ? v.trim().slice(0, 80) : "";
  const rows: string[] = [];
  for (const item of data.services.slice(0, 50)) {
    const name = text(item?.name),
      departure = text(item?.departure),
      arrival = text(item?.arrival);
    if (name && departure && arrival)
      rows.push(
        [name, departure + " → " + arrival, text(item.status)]
          .filter(Boolean)
          .join(" · "),
      );
  }
  if (data.services.length && !rows.length) throw Error("Invalid services");
  return rows;
}

export function transit(
  host: HTMLElement,
  mode: string,
  query: string,
): () => void {
  const category = modes.get(mode);
  if (!category) return () => {};
  const [vehicle, stop] = category;
  const endpoint = transitEndpoint(import.meta.env?.VITE_TRANSIT_URL);
  const panel = document.createElement("section");
  panel.innerHTML = `<h3>${vehicle} 운행 정보</h3>
    <form class="sbar">
    <label>출발 ${stop}<input name="from" maxlength="80" required></label>
    <label>도착 ${stop}<input name="to" maxlength="80" required></label>
    <label>출발일<input name="date" type="date" required></label>
    <button type="submit"></button></form>
    <details><summary>운송사 시간표 파일 사용</summary>
    <label>UTF-8 CSV (최대 2MB)<input type="file" accept=".csv,text/csv"></label>
    <button type="button">파일 해제</button>
    <p>열 순서 <code>${timetableHeader}</code></p>
    <p>교통수단은 flight, train, ship, bus 중 하나입니다. 출발일은 출발지 현지 날짜(YYYY-MM-DD), 출발·도착은 각 지역 현지 시각(HH:mm)입니다. 도착일은 운송사에서 확인하세요.</p>
    <p>예시 <code>${mode},출발지,도착지,2027-01-01,09:00,11:30,첫차</code></p>
    </details>
    <p role="status"></p><ol></ol><div class="sbar"></div><small></small>`;
  const [from, to, date] = panel.querySelectorAll("input");
  const [start, end = ""] = query.split(/\s*(?:→|->)\s*/, 2);
  from.value = start.trim().slice(0, 80);
  to.value = end.trim().slice(0, 80);
  const today = new Date();
  date.value = new Date(today.getTime() - today.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
  const form = panel.querySelector("form")!,
    button = form.querySelector("button")!;
  const status = panel.querySelector<HTMLElement>('[role="status"]')!,
    list = panel.querySelector("ol")!,
    links = panel.querySelector("div")!,
    upload = panel.querySelector<HTMLInputElement>('input[type="file"]')!,
    remove = panel.querySelector<HTMLButtonElement>("details button")!;
  let local: Timetable | undefined;
  let generation = 0;
  function source(file?: File) {
    const ready = !!file || !!endpoint;
    button.textContent = ready ? "시간표 조회" : "지도 링크 만들기";
    date.parentElement!.hidden = !ready;
    date.disabled = !ready;
    remove.disabled = !file;
    panel.querySelector("small")!.textContent = (file
      ? "자료 출처 · " + file.name + " · 이 화면에서만 조회하며 파일을 전송하지 않습니다. 실시간 운행은 운송사에서 확인하세요."
      : endpoint
        ? "조회 시 " + endpoint.host + "에 출발지·도착지·날짜를 보냅니다. 시간은 제공처 표기 기준입니다."
        : "운송사 CSV를 열면 시간표를 조회할 수 있습니다. 파일 없이 지도 링크도 만들 수 있습니다.") +
      " 예매와 결제는 중지되어 있습니다.";
  }
  source();
  const releaseDomestic = domestic(host,mode);
  host.append(panel);
  const release = entur(host,mode);
  const cache = new Map<string, { at: number; rows: string[] }>();
  let controller: AbortController | undefined;
  function reset() {
    controller?.abort();
    controller = undefined;
    button.disabled = false;
    list.replaceChildren();
    links.replaceChildren();
    status.textContent = "";
  }
  function detach() {
    generation++;
    reset();
    upload.value = "";
    local = undefined;
    source();
  }
  remove.onclick = detach;
  upload.onchange = async () => {
    const file = upload.files?.[0];
    if (!file) return detach();
    const ticket = ++generation;
    reset();
    local = undefined;
    remove.disabled = false;
    status.textContent = "시간표 확인 중…";
    try {
      if (file.size > maxTimetableBytes) throw Error("2MB 이하 파일을 선택하세요.");
      const bytes = await file.arrayBuffer();
      if (ticket !== generation) return;
      local = timetable(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
      source(file);
      status.textContent = "시간표를 불러왔습니다.";
    } catch (error) {
      if (ticket !== generation) return;
      detach();
      status.textContent = error instanceof TypeError ? "UTF-8 CSV를 선택하세요." :
        error instanceof Error ? error.message : "파일을 열지 못했습니다.";
    }
  };
  form.oninput = reset;
  form.onsubmit = async (event) => {
    event.preventDefault();
    if (controller) return;
    reset();
    const [a, b] = [from, to].map((input) =>
      input.value.trim().replace(/\s+/g, " "),
    );
    if (!a || !b || a === b) {
      status.textContent = "서로 다른 출발지와 도착지를 입력하세요.";
      return;
    }
    for (const [i, value] of [a, b].entries()) {
      const link = document.createElement("a");
      link.href = "#places/" + encodeURIComponent(value);
      link.textContent = (i ? "도착" : "출발") + " 지도 · " + value;
      links.append(link);
    }
    if (local) {
      const services = local.get(routeKey(mode, a, b, date.value)) ?? [];
      status.textContent = date.value + " 출발 · 파일에서 " + services.length + "건" +
        (services.length > 50 ? " · 빠른 순 50건 표시" : "");
      for (const row of transitRows({ services })) {
        const li = document.createElement("li");
        li.textContent = row;
        list.append(li);
      }
      return;
    }
    if (upload.files?.length || !endpoint) return;
    const url = new URL(endpoint);
    url.search = new URLSearchParams({
      mode,
      from: a,
      to: b,
      date: date.value,
    }).toString();
    const active = new AbortController();
    controller = active;
    button.disabled = true;
    status.textContent = "시간표를 조회하고 있습니다.";
    const timer = setTimeout(() => active.abort(), 8000);
    try {
      let result = cache.get(url.href);
      if (!result || Date.now() - result.at >= 60000) {
        const response = await fetch(url, {
          credentials: "omit",
          referrerPolicy: "no-referrer",
          redirect: "error",
          signal: active.signal,
          cache: "no-store",
        });
        if (!response.ok) throw Error();
        const rows = transitRows(await response.json());
        if (controller !== active) return;
        result = { at: Date.now(), rows };
        cache.delete(url.href);
        if (cache.size >= 12) cache.delete(cache.keys().next().value!);
        cache.set(url.href, result);
      }
      status.textContent = result.rows.length
        ? "조회 " +
          new Date(result.at).toLocaleTimeString("ko-KR") +
          " · 최대 50건"
        : "조회된 운행편이 없습니다.";
      for (const row of result.rows) {
        const li = document.createElement("li");
        li.textContent = row;
        list.append(li);
      }
    } catch {
      if (controller === active)
        status.textContent =
          "시간표를 불러오지 못했습니다. 지도에서 위치를 확인하거나 다시 조회하세요.";
    } finally {
      clearTimeout(timer);
      if (controller === active) {
        controller = undefined;
        button.disabled = false;
      }
    }
  };
  return () => {
    detach();
    releaseDomestic();
    release();
    cache.clear();
    panel.remove();
  };
}
