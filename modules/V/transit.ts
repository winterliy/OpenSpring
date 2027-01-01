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
  const status = panel.querySelector("p")!,
    list = panel.querySelector("ol")!,
    links = panel.querySelector("div")!;
  button.textContent = endpoint ? "시간표 조회" : "지도 링크 만들기";
  date.parentElement!.hidden = !endpoint;
  date.disabled = !endpoint;
  panel.querySelector("small")!.textContent =
    (endpoint
      ? "조회 시 " +
        endpoint.host +
        "에 출발지·도착지·날짜를 보냅니다. 시간은 제공처 표기 기준입니다."
      : "운행 데이터가 연결되지 않아 출발지·도착지 지도 링크만 제공합니다.") +
    " 예매와 결제는 중지되어 있습니다.";
  host.append(panel);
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
    if (!endpoint) return;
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
    reset();
    cache.clear();
    panel.remove();
  };
}
