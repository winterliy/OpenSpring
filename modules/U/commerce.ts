// Use the entry already returned by publish.ts. Preserve the leading price line.
export type Entry = {
  id: string;
  author: string;
  kind: string;
  body: string;
  updated_at: string;
};
type Item = { name: string; stock: number };
const marker = "옵션 | ";
function checked(items: Item[]) {
  const names = new Set<string>();
  if (items.length > 50) throw Error("옵션은 50개까지 등록하세요.");
  return items.map(({ name, stock }) => {
    const label = name.trim().normalize("NFC");
    if (
      !label ||
      label.length > 40 ||
      /[|\r\n]/.test(label) ||
      names.has(label)
    )
      throw Error("옵션 이름은 중복 없이 1~40자로 입력하세요.");
    if (!Number.isSafeInteger(stock) || stock < 0 || stock > 999999)
      throw Error("재고는 0~999999 사이 정수로 입력하세요.");
    names.add(label);
    return { name: label, stock };
  });
}

export function options(body: string) {
  return checked(
    body
      .split(/\r?\n/)
      .filter((line) => line.startsWith(marker))
      .map((line) => {
        const m = /^옵션 \| ([^|]+) \| (\d+)$/.exec(line);
        if (!m) throw Error("옵션 | 이름 | 재고 형식을 확인하세요.");
        return { name: m[1], stock: Number(m[2]) };
      }),
  );
}

// Caller must apply the author and updated_at predicates with server-side RLS.
export function sellerPatch(row: Entry, me: string, items: Item[]) {
  if (!me || me !== row.author || !["shop", "market"].includes(row.kind))
    throw Error("판매자만 수정할 수 있습니다.");
  options(row.body);
  const before = row.body.split(/\r?\n/).filter((s) => !s.startsWith(marker));
  const body = before
    .concat(checked(items).map((i) => marker + i.name + " | " + i.stock))
    .join("\n");
  return body === row.body
    ? null
    : { id: row.id, author: me, updated_at: row.updated_at, changes: { body } };
}

export function productDescription(content: string) {
  try {
    if (options(content).length)
      return content.split(/\r?\n/).filter(line => !line.startsWith(marker)).join("\n");
  } catch {
    // Keep malformed rows visible so no product description is lost.
  }
  return content;
}

export function stockPanel(host: HTMLElement, row: Entry) {
  if (!["market", "shop"].includes(row.kind)) return;
  const panel = document.createElement("section");
  const select = document.createElement("select");
  select.setAttribute("aria-label", "상품 옵션");
  const out = document.createElement("output");
  try {
    const list = options(row.body);
    if (!list.length) return;
    for (const item of list) select.add(new Option(item.name));
    const refresh = () => {
      const n = list[select.selectedIndex].stock;
      out.textContent = n ? "재고 " + n + "개" : "품절";
    };
    select.onchange = refresh;
    refresh();
    panel.append(select, out);
  } catch {
    panel.textContent = "재고 정보를 확인할 수 없습니다.";
  }
  host.append(panel);
}

export function adPerformance(views: number, clicks: number) {
  if (
    ![views, clicks].every((n) => Number.isSafeInteger(n) && n >= 0) ||
    clicks > views
  )
    throw Error("노출당 한 번만 집계한 클릭 수를 입력하세요.");
  return {
    views,
    clicks,
    percent: views ? Math.round((clicks / views) * 10000) / 100 : null,
  };
}

export function membership(
  points: number,
  tiers: readonly { min: number; name: string; benefits: readonly string[] }[],
) {
  if (!Number.isSafeInteger(points) || points < 0)
    throw Error("포인트를 확인하세요.");
  return (
    tiers
      .filter(
        (t) => Number.isSafeInteger(t.min) && t.min >= 0 && t.min <= points,
      )
      .sort((a, b) => b.min - a.min)[0] ?? null
  );
}

export function donationPlan(name: string, goal: number, planned: number) {
  if (
    !name.trim() ||
    !Number.isSafeInteger(goal) ||
    goal <= 0 ||
    !Number.isSafeInteger(planned) ||
    planned < 0
  )
    throw Error("캠페인 이름과 목표·계획 금액을 확인하세요.");
  return {
    name: name.trim(),
    goal,
    planned,
    remaining: Math.max(0, goal - planned),
    notice: "기부 계획만 기록됩니다. 실제 송금은 중지되어 있습니다.",
  };
}
export function checkout(): never {
  throw Error("결제·예매·기부금 처리는 중지되어 있습니다.");
}

// Project only these columns when a seller opens a separate inventory view.
export const inventoryColumns = "id,author,kind,body,updated_at";
export function inventory(rows: readonly Entry[]) {
  const latest = new Map<string, Entry>();
  for (const row of rows) {
    if (row.kind !== "market" && row.kind !== "shop") continue;
    const prev = latest.get(row.id);
    if (!prev || Date.parse(row.updated_at) > Date.parse(prev.updated_at))
      latest.set(row.id, row);
  }
  return Array.from(latest.values(), (row) => {
    try {
      return { id: row.id, items: options(row.body) };
    } catch {
      return { id: row.id, items: null };
    }
  });
}
