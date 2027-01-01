export const templates = {
  mermaid: "flowchart LR\n  A[시작] --> B[완료]",
  chart: '{"type":"bar","labels":["봄","여름"],"values":[3,5]}',
  formula: String.raw`E=mc^2`,
  shape:
    '[{"type":"rect","x":20,"y":30,"width":220,"height":90,"color":"#16895b","label":"첫 단계"}]',
};
export type Block = {
  kind: string;
  start: number;
  end: number;
  body: string;
  needsNewline: boolean;
};
export function visuals(text: string) {
  const list: Block[] = [];
  let start = -1,
    kind = "",
    width = 0;
  for (const m of text.matchAll(/^([ \t]*)(`{3,})([^\n]*)$/gm)) {
    if (start < 0) {
      start = m.index! + m[0].length + 1;
      kind = m[3].trim();
      width = m[2].length;
    } else if (!m[3].trim() && m[2].length >= width) {
      if (
        Object.hasOwn(templates, kind) ||
        kind === "graph" ||
        kind === "math"
      ) {
        const end = Math.max(
          start,
          m.index! - 1 - (text[m.index! - 2] === "\r" ? 1 : 0),
        );
        list.push({
          kind,
          start,
          end,
          body: text.slice(start, end),
          needsNewline: start === m.index,
        });
      }
      start = -1;
    }
  }
  return list;
}
export function shapes(raw: string) {
  const rows = JSON.parse(raw);
  if (!Array.isArray(rows) || !rows.length || rows.length > 100)
    throw Error("도형은 1~100개까지 가능합니다.");
  return rows.map((r) => {
    if (
      !r ||
      !["rect", "ellipse", "line"].includes(r.type) ||
      ![r.x, r.y, r.width, r.height].every(
        (n) => Number.isFinite(n) && n >= 0,
      ) ||
      r.x + r.width > 640 ||
      r.y + r.height > 360 ||
      typeof r.color !== "string" ||
      !/^#[0-9a-f]{6}$/i.test(r.color) ||
      (r.label !== undefined &&
        (typeof r.label !== "string" || r.label.length > 80))
    )
      throw Error(
        "640×360 영역 안의 rect, ellipse, line과 #RRGGBB 색상을 사용하세요.",
      );
    return r;
  });
}
export function draw(host: HTMLElement, raw: string) {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 640 360");
  svg.setAttribute("role", "img");
  const rows = shapes(raw);
  svg.setAttribute("aria-label", rows.map((r) => r.label || r.type).join(", "));
  for (const { type, x, y, width, height, color, label } of rows) {
    const cx = x + width / 2,
      cy = y + height / 2;
    const item = document.createElementNS(ns, type);
    const attrs =
      type === "rect"
        ? { x, y, width, height, rx: 8, fill: color }
        : type === "ellipse"
          ? { cx, cy, rx: width / 2, ry: height / 2, fill: color }
          : {
              x1: x,
              y1: y,
              x2: x + width,
              y2: y + height,
              stroke: color,
              "stroke-width": 3,
            };
    for (const [k, v] of Object.entries(attrs)) item.setAttribute(k, String(v));
    svg.append(item);
    if (label) {
      const t = document.createElementNS(ns, "text");
      t.setAttribute("x", String(cx));
      t.setAttribute("y", String(cy));
      t.setAttribute("text-anchor", "middle");
      t.setAttribute("dominant-baseline", "middle");
      t.setAttribute("fill", type === "line" ? color : "#fff");
      t.textContent = label;
      svg.append(t);
    }
  }
  host.replaceChildren(svg);
}
