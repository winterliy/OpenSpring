const kinds = new Map([
  ["travel", "여행"],
  ["hotel", "숙박"],
  ["tickets", "티켓"],
]);
type Wish = { kind: string; name: string; cost: number; day: string };
function valid(item: Wish) {
  return (
    item &&
    kinds.has(item.kind) &&
    typeof item.name === "string" &&
    item.name.length <= 100 &&
    !!item.name.trim() &&
    Number.isSafeInteger(item.cost) &&
    item.cost >= 0 &&
    item.cost <= 999999999 &&
    typeof item.day === "string" &&
    /^(?:\d{4}-\d{2}-\d{2})?$/.test(item.day)
  );
}

export function wishes(
  host: HTMLElement,
  mode: string,
  query: string,
  userId: string | null,
): void {
  host.replaceChildren();
  if (mode !== "trip" && !kinds.has(mode)) return;
  const panel = document.createElement("section");
  panel.className = "planner";
  panel.innerHTML =
    "<h3>찜한 후보 비교</h3><p>예매와 결제는 중지되어 있습니다.</p>";
  host.append(panel);
  if (!userId?.trim()) {
    panel.append("로그인 후 여행·숙박·티켓 후보를 비교할 수 있습니다.");
    return;
  }
  const key = "os:v:wishes:1:" + userId;
  let items: Wish[];
  try {
    const stored = JSON.parse(sessionStorage.getItem(key) ?? "[]");
    if (!Array.isArray(stored) || stored.length > 100 || !stored.every(valid))
      throw Error();
    items = stored;
  } catch {
    panel.append("이 탭의 찜 목록을 읽을 수 없습니다.");
    return;
  }
  const form = document.createElement("form");
  form.className = "planFields";
  form.innerHTML = `<small>현재 탭에만 보관됩니다. 여행 수첩에서 모든 후보를 비교할 수 있습니다.</small>
 <label>종류 <select></select></label>
 <label>후보 이름 <input required maxlength="100" autocomplete="off"></label>
 <label>예상 비용(원) <input required type="number" min="0" max="999999999" step="1"></label>
 <label>예정일(선택) <input type="date"></label>
 <button type="submit">찜 추가</button>
 <label>비교 순서 <select><option value="recent">최근 추가순</option><option value="cost">낮은 비용순</option><option value="day">예정일순</option></select></label>
 <output role="status"></output>`;
  const [kind, sort] = form.querySelectorAll("select");
  for (const [id, title] of kinds)
    if (mode === "trip" || mode === id) kind.add(new Option(title, id));
  const [name, cost, day] = form.querySelectorAll("input");
  name.value = query.slice(0, 100);
  const status = form.querySelector("output")!;
  const list = document.createElement("ol");
  list.className = "geoRows";
  panel.append(form, list);
  function save(next: Wish[]) {
    try {
      sessionStorage.setItem(key, JSON.stringify(next));
    } catch {
      status.value = "저장하지 못했습니다. 탭 저장 공간을 확인하세요.";
      return false;
    }
    items = next;
    render();
    return true;
  }
  function render() {
    const rows = items.filter((item) => mode === "trip" || item.kind === mode);
    if (sort.value === "cost") rows.sort((a, b) => a.cost - b.cost);
    if (sort.value === "day")
      rows.sort((a, b) =>
        (a.day || "9999-99-99").localeCompare(b.day || "9999-99-99"),
      );
    status.value = rows.length
      ? "후보 " + rows.length + "개"
      : "아직 찜한 후보가 없습니다.";
    list.replaceChildren();
    for (const item of rows) {
      const li = document.createElement("li");
      const remove = document.createElement("button");
      remove.type = "button";
      remove.textContent = "찜 해제";
      remove.setAttribute("aria-label", item.name + " 찜 해제");
      remove.onclick = () => {
        save(items.filter((x) => x !== item));
      };
      li.append(
        [
          kinds.get(item.kind),
          item.name,
          item.cost.toLocaleString("ko-KR") + "원",
          item.day,
        ]
          .filter(Boolean)
          .join(" · ") + " ",
        remove,
      );
      list.append(li);
    }
  }
  sort.onchange = render;
  form.onsubmit = (e) => {
    e.preventDefault();
    const item = {
      kind: kind.value,
      name: name.value.trim(),
      cost: cost.valueAsNumber,
      day: day.value,
    };
    if (!valid(item)) {
      status.value = "이름과 비용, 날짜를 확인하세요.";
      return;
    }
    if (
      items.some(
        (x) =>
          x.kind === item.kind &&
          x.name === item.name &&
          x.day === item.day &&
          x.cost === item.cost,
      )
    ) {
      status.value = "이미 찜한 후보입니다.";
      return;
    }
    if (items.length >= 100) {
      status.value =
        "여행 수첩에서 후보를 지운 후 추가하세요. 최대 100개입니다.";
      return;
    }
    if (save([item, ...items])) {
      name.value = cost.value = day.value = "";
      name.focus();
    }
  };
  render();
}
