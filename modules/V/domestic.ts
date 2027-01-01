type Sheet = Record<string, (number | null)[]>;
type Snapshot = {
  train: Record<string, Sheet[]>;
  bus: Record<string, Record<string, [number, string, string, string][]>>;
};
function stamp(value: number) {
  return (
    (value >= 1440 ? "다음 날 " : "") +
    String(Math.floor(value / 60) % 24).padStart(2, "0") +
    ":" +
    String(value % 60).padStart(2, "0")
  );
}

export function koreanSchedule(
  data: Snapshot,
  mode: string,
  from: string,
  to: string,
  day: string,
) {
  if (from === to) return [];
  if (mode === "bus") {
    return [...(data.bus[from]?.[to] ?? [])]
      .sort(([a], [b]) => a - b)
      .map(([at, ...extra]) =>
        [stamp(at) + " 출발", ...extra].filter(Boolean).join(" · "),
      );
  }
  if (mode !== "train") return [];
  const sheet = data.train[day]?.find(
    (s) =>
      Object.hasOwn(s, from) &&
      Object.hasOwn(s, to) &&
      Object.keys(s).indexOf(from) < Object.keys(s).indexOf(to),
  );
  if (!sheet) return [];
  return sheet[from]
    .flatMap((at, index) => {
      const end = sheet[to][index];
      return at !== null && end != null && end >= at ? [{ at, end }] : [];
    })
    .sort((a, b) => a.at - b.at)
    .map((r) => stamp(r.at) + " → " + stamp(r.end));
}

export function domestic(host: HTMLElement, mode: string) {
  if (mode !== "train" && mode !== "bus") return () => {};
  const rail = mode === "train";
  const panel = document.createElement("details");
  panel.innerHTML = `<summary>${rail ? "대전 도시철도 1호선" : "광양 출발 시외버스"} · 국내 시간표</summary>
 <p>${rail ? "역별 계획 시각입니다. 각 열차가 두 역을 모두 지나는 경우만 표시합니다." : "출발지에서의 출발 시각과 운행 요일을 표시합니다. 도착 시각은 제공되지 않습니다."} 변동이 있을 수 있으니 이용 전 운송사에서 확인하세요.</p>
 <div class="sbar"><label>출발지<select></select></label><label>도착지<select></select></label>
 ${rail ? "<label>운행일<select><option>평일</option><option>휴일</option></select></label>" : ""}</div>
 <small>공공데이터포털 · <a target="_blank" rel="noreferrer" href="https://www.data.go.kr/data/${rail ? "15000960" : "15041760"}/fileData.do">${rail ? "대전교통공사 · 2025-08-31" : "광양시 · 2026-09-18"} 기준</a> · 실시간 정보 제외</small>
 <p role="status"></p><ol style="max-height:20rem;overflow:auto"></ol>`;
  const [from, to, day] = panel.querySelectorAll("select");
  const status = panel.querySelector("p[role]")!,
    list = panel.querySelector("ol")!;
  function options(
    select: HTMLSelectElement,
    values: string[],
    preferred: string,
  ) {
    select.replaceChildren(
      ...values
        .sort((a, b) => a.localeCompare(b, "ko"))
        .map((x) => new Option(x, x)),
    );
    if (values.includes(preferred)) select.value = preferred;
  }
  let busy = false;
  panel.ontoggle = async () => {
    if (!panel.open || busy) return;
    busy = true;
    status.textContent = "시간표 확인 중…";
    try {
      const data: Snapshot = await fetchSchedule();
      if (!panel.isConnected) return;
      const names = Object.keys(rail ? data.train["평일"][0] : data.bus);
      options(from, names, rail ? "대전" : "중마(동광양)");
      function draw() {
        const rows = koreanSchedule(
          data,
          mode,
          from.value,
          to.value,
          day?.value || "",
        );
        status.textContent = "계획 시각 " + rows.length + "건 · 한국 시각";
        list.replaceChildren(
          ...rows.map((text) => {
            const item = document.createElement("li");
            item.textContent = text;
            return item;
          }),
        );
        list.scrollTop = 0;
      }
      function refresh() {
        const dest = rail
          ? names.filter((n) => n !== from.value)
          : Object.keys(data.bus[from.value]);
        options(to, dest, to.value || (rail ? "반석" : "광주"));
        draw();
      }
      from.onchange = refresh;
      to.onchange = draw;
      if (day) day.onchange = draw;
      refresh();
    } catch {
      busy = false;
      status.textContent =
        "시간표를 열지 못했습니다. 닫았다가 다시 열어 주세요.";
    }
  };
  host.append(panel);
  return () => panel.remove();
}
async function fetchSchedule(): Promise<Snapshot> {
  const response = await fetch(new URL("./domestic.json", import.meta.url), {
    credentials: "omit",
    redirect: "error",
  });
  if (!response.ok) throw Error("Schedule unavailable");
  return response.json();
}
