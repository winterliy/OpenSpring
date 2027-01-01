import { adPerformance } from "./commerce";

type Report = { name: string; views: number; clicks: number };
const limit = 100;

export function compareCampaigns(rows: Report[]) {
  if (!Array.isArray(rows) || rows.length > limit)
    throw Error("캠페인은 최대 100개까지 기록할 수 있습니다.");
  const seen = new Set<string>();
  return rows
    .map(({ name, views, clicks }) => {
      const title = name.trim().normalize("NFC");
      if (!title || title.length > 60 || seen.has(title))
        throw Error("캠페인 이름을 확인하세요.");
      seen.add(title);
      return { name: title, ...adPerformance(views, clicks) };
    })
    .sort((a, b) => (b.percent ?? -1) - (a.percent ?? -1) || b.views - a.views);
}

export function ads(host: HTMLElement, userId: string): void {
  if (!userId) {
    host.textContent = "로그인 후 광고 실적을 기록할 수 있습니다.";
    return;
  }
  const key = "os:campaigns:v1:" + userId;
  const box = document.createElement("section");
  box.innerHTML = `<h3>캠페인 실적 비교</h3>
    <p>직접 입력한 누적 수치만 이 기기에 저장합니다. 노출과 클릭을 자동 수집하지 않습니다. 같은 이름으로 저장하면 기존 수치를 교체합니다.</p>
    <form class="sbar">
      <label>캠페인 <input required maxlength="60" autocomplete="off"></label>
      <label>노출 <input required type="number" min="0" step="1"></label>
      <label>클릭 <input required type="number" min="0" step="1"></label>
      <button type="submit">실적 저장</button>
    </form><p role="status"></p><div></div>`;
  host.append(box);
  const form = box.querySelector("form")!;
  const [name, views, clicks] = form.querySelectorAll("input");
  const status = box.querySelector<HTMLElement>('[role="status"]')!;
  const list = box.querySelector("div")!;
  let snapshot: string | null;
  let rows: ReturnType<typeof compareCampaigns>;
  try {
    snapshot = localStorage.getItem(key);
    rows = compareCampaigns(JSON.parse(snapshot ?? "[]"));
  } catch {
    status.textContent =
      "저장한 실적을 열 수 없습니다. 기기 저장소를 확인하세요.";
    form.hidden = true;
    return;
  }
  function save(next: ReturnType<typeof compareCampaigns>, message: string) {
    const raw = JSON.stringify(
      next.map(({ name, views, clicks }) => ({ name, views, clicks })),
    );
    try {
      if (localStorage.getItem(key) !== snapshot) {
        status.textContent =
          "다른 탭에서 변경되었습니다. 새로고침 후 다시 시도하세요.";
        return;
      }
      if (next.length) localStorage.setItem(key, raw);
      else localStorage.removeItem(key);
    } catch {
      status.textContent =
        "저장하지 못했습니다. 기기 저장 공간과 권한을 확인하세요.";
      return;
    }
    snapshot = next.length ? raw : null;
    rows = next;
    status.textContent = message;
    form.reset();
    draw();
  }
  function draw() {
    list.replaceChildren();
    if (!rows.length) list.textContent = "저장한 캠페인이 없습니다.";
    for (const row of rows) {
      const line = document.createElement("div");
      line.className = "sbar";
      const text = document.createElement("span");
      text.style.overflowWrap = "anywhere";
      const rate =
        row.percent === null ? "계산 불가" : row.percent.toFixed(2) + "%";
      text.textContent =
        row.name +
        " · 노출 " +
        row.views +
        " · 클릭 " +
        row.clicks +
        " · 클릭률 " +
        rate;
      const edit = document.createElement("button");
      edit.textContent = "불러오기";
      edit.onclick = () => {
        name.value = row.name;
        views.value = String(row.views);
        clicks.value = String(row.clicks);
        views.focus();
      };
      const remove = document.createElement("button");
      remove.textContent = "삭제";
      remove.onclick = () => {
        if (confirm(row.name + " 실적을 삭제할까요?"))
          save(
            rows.filter((r) => r.name !== row.name),
            "삭제했습니다.",
          );
      };
      line.append(text, edit, remove);
      list.append(line);
    }
  }
  form.onsubmit = (e) => {
    e.preventDefault();
    const title = name.value.trim().normalize("NFC");
    try {
      const next = compareCampaigns([
        ...rows.filter((r) => r.name !== title),
        {
          name: title,
          views: views.valueAsNumber,
          clicks: clicks.valueAsNumber,
        },
      ]);
      save(next, "이 기기에 저장했습니다.");
    } catch (err) {
      status.textContent =
        err instanceof Error ? err.message : "입력값을 확인하세요.";
    }
  };
  draw();
}
