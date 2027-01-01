import { extraLinks, resolver, type Doc, type Props } from "./knowledge";
type Point = [number, number];
function load(key: string) {
  try {
    return JSON.parse(localStorage.getItem(key) || "null");
  } catch {
    return null;
  }
}
const valid = (v: unknown): v is Point =>
  Array.isArray(v) &&
  v.length === 2 &&
  v.every((n) => Number.isFinite(n) && Math.abs(n) <= 1e9);
export function canvas<T extends Doc>(
  grid: HTMLElement,
  posts: T[],
  items: { p: T; m: Props }[],
  card: (item: { p: T; m: Props }) => HTMLElement,
  refs: (p: T) => string[],
  redraw: () => void,
  notify: (s: string) => void,
) {
  grid.className = "boardArea";
  grid.style.cssText = "overflow:clip;touch-action:none;position:relative";
  const sheet = document.createElement("div"),
    tools = document.createElement("div");
  tools.className = "sbar";
  grid.before(tools);
  grid.append(sheet);
  sheet.style.cssText =
    "width:100%;height:100%;transform-origin:0 0;background:none";
  grid.style.backgroundImage =
    "radial-gradient(var(--line-strong) 1px,transparent 1px)";
  const old = load("osPositions");
  const pos: Record<string, Point> =
    old && typeof old === "object" && !Array.isArray(old) ? old : {};
  const view = load("os:canvas-view");
  let [x, y] = valid(view?.offset) ? view.offset : [0, 0],
    z = Number.isFinite(view?.zoom)
      ? Math.max(1e-9, Math.min(2, view.zoom))
      : 1;
  const save = (key: string, value: unknown) => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      notify("캔버스를 저장하지 못했습니다. 브라우저 저장 공간을 확인하세요.");
    }
  };
  const nodes = new Map<T, HTMLElement>(),
    adj = new Map<T, Set<() => void>>();
  const indexes = new Map(posts.map((p, i) => [p, i])),
    names = resolver(posts);
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.style.cssText =
    "position:absolute;overflow:visible;width:1px;height:1px;pointer-events:none;color:var(--green)";
  svg.setAttribute("aria-hidden", "true");
  sheet.append(svg);
  function control(text: string, action: () => void) {
    const b = document.createElement("button");
    b.textContent = text;
    b.onclick = action;
    tools.append(b);
    return b;
  }
  const label = document.createElement("output");
  function paint() {
    sheet.style.transform =
      "translate(" + x + "px," + y + "px) scale(" + z + ")";
    grid.style.backgroundPosition = x + "px " + y + "px";
    grid.style.backgroundSize = 18 * z + "px " + 18 * z + "px";
    label.textContent =
      (z < 0.01 ? (z * 100).toPrecision(2) : Math.round(z * 100)) + "%";
  }
  const saveView = () => save("os:canvas-view", { offset: [x, y], zoom: z });
  function zoom(factor: number) {
    const next = Math.max(1e-9, Math.min(2, z * factor));
    x += (grid.clientWidth / 2 - x) * (1 - next / z);
    y += (grid.clientHeight / 2 - y) * (1 - next / z);
    z = next;
    paint();
    saveView();
  }
  function frame(visibleOnly = false) {
    const w = grid.clientWidth,
      h = grid.clientHeight;
    if (!nodes.size || w <= 32 || h <= 32) return;
    let left = Infinity,
      top = Infinity,
      right = -Infinity,
      bottom = -Infinity;
    for (const r of nodes.values()) {
      const a = parseFloat(r.style.left),
        b = parseFloat(r.style.top);
      if (
        visibleOnly &&
        x + (a + 245) * z > 0 &&
        x + a * z < w &&
        y + (b + 150) * z > 0 &&
        y + b * z < h
      )
        return;
      left = Math.min(left, a);
      top = Math.min(top, b);
      right = Math.max(right, a + 245);
      bottom = Math.max(bottom, b + 150);
    }
    z = Math.min(1, (w - 32) / (right - left), (h - 32) / (bottom - top));
    x = (w - (left + right) * z) / 2;
    y = (h - (top + bottom) * z) / 2;
    paint();
    // Auto-reveal filtered cards without overwriting the full graph's view.
    if (!visibleOnly) saveView();
  }
  grid.tabIndex = 0;
  grid.setAttribute("role", "region");
  grid.setAttribute(
    "aria-label",
    "문서 캔버스 · 방향키 이동, + 또는 - 확대와 축소, Home 전체 보기",
  );
  grid.onkeydown = (e) => {
    if (e.target !== grid || e.altKey || e.ctrlKey || e.metaKey) return;
    switch (e.key) {
      case "+":
      case "=":
        zoom(1.25);
        break;
      case "-":
        zoom(0.8);
        break;
      case "Home":
        frame();
        break;
      case "ArrowRight":
        x -= 80;
        break;
      case "ArrowLeft":
        x += 80;
        break;
      case "ArrowUp":
        y += 80;
        break;
      case "ArrowDown":
        y -= 80;
        break;
      default:
        return;
    }
    e.preventDefault();
    if (e.key.startsWith("Arrow")) {
      paint();
      saveView();
    }
  };
  control("전체 보기", () => frame());
  control("축소", () => zoom(0.8));
  tools.append(label);
  control("확대", () => zoom(1.25));
  control("원점", () => {
    x = y = 0;
    z = 1;
    paint();
    saveView();
  });
  control("배치 초기화", () => {
    try {
      localStorage.removeItem("osPositions");
      localStorage.removeItem("os:canvas-view");
    } catch {
      notify("캔버스 배치를 초기화하지 못했습니다.");
      return;
    }
    redraw();
  });
  tools.append("빈 곳을 끌어 이동 · 손잡이로 문서 배치");
  paint();
  grid.onpointerdown = (e) => {
    if (
      !e.isPrimary ||
      e.button !== 0 ||
      (e.target as Element).closest(".item")
    )
      return;
    const dx = e.clientX - x,
      dy = e.clientY - y;
    grid.setPointerCapture(e.pointerId);
    grid.onpointermove = (v) => {
      if (v.pointerId === e.pointerId) {
        x = v.clientX - dx;
        y = v.clientY - dy;
        paint();
      }
    };
    grid.onlostpointercapture = (v) => {
      if (v.target === grid && v.pointerId === e.pointerId) {
        grid.onpointermove = null;
        saveView();
      }
    };
  };
  for (const item of items) {
    const p = item.p,
      key = "p:" + p.Title,
      id = indexes.get(p)!;
    const r = card(item),
      grip = document.createElement("button");
    grip.className = "grip";
    grip.textContent = "⠿";
    grip.setAttribute("aria-label", p.Title + " 이동 · 방향키 사용");
    r.prepend(grip);
    sheet.append(r);
    nodes.set(p, r);
    adj.set(p, new Set());
    const initial = pos[key];
    let [a, b] = valid(initial)
      ? initial
      : [(id % 4) * 270 + 12, Math.floor(id / 4) * 165 + 12];
    function move(left: number, top: number) {
      a = Math.round(left);
      b = Math.round(top);
      r.style.left = a + "px";
      r.style.top = b + "px";
      for (const update of adj.get(p)!) update();
    }
    move(a, b);
    const persist = () => {
      const previous = pos[key];
      if (valid(previous) && previous[0] === a && previous[1] === b) return;
      if (
        !previous &&
        a === (id % 4) * 270 + 12 &&
        b === Math.floor(id / 4) * 165 + 12
      )
        return;
      pos[key] = [a, b];
      save("osPositions", pos);
    };
    grip.onpointerdown = (e) => {
      if (!e.isPrimary || e.button !== 0) return;
      const dx = e.clientX / z - a,
        dy = e.clientY / z - b;
      sheet.append(r);
      grip.setPointerCapture(e.pointerId);
      grip.onpointermove = (v) => {
        if (v.pointerId === e.pointerId)
          move(v.clientX / z - dx, v.clientY / z - dy);
      };
      grip.onlostpointercapture = (v) => {
        if (v.pointerId === e.pointerId) {
          grip.onpointermove = null;
          persist();
        }
      };
    };
    grip.onkeydown = (e) => {
      const i = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].indexOf(
        e.key,
      );
      if (i < 0) return;
      e.preventDefault();
      move(
        a + (i === 0 ? -15 : i === 1 ? 15 : 0),
        b + (i === 2 ? -15 : i === 3 ? 15 : 0),
      );
      persist();
    };
  }
  if (items.length < posts.length) frame(true);
  const seen = new Set<string>();
  for (const { p, m } of items) {
    for (const name of [...refs(p), m.relation, ...extraLinks(m)]) {
      const other = names.get(name);
      if (!other || other === p || !nodes.has(other)) continue;
      const key = [indexes.get(p), indexes.get(other)].sort().join("-");
      if (seen.has(key)) continue;
      seen.add(key);
      const line = document.createElementNS(ns, "line");
      line.setAttribute("stroke", "currentColor");
      line.setAttribute("stroke-width", "2");
      svg.append(line);
      const update = () => {
        [p, other].forEach((doc, i) => {
          const r = nodes.get(doc)!;
          line.setAttribute(
            "x" + (i + 1),
            String(parseFloat(r.style.left) + 122),
          );
          line.setAttribute(
            "y" + (i + 1),
            String(parseFloat(r.style.top) + 40),
          );
        });
      };
      adj.get(p)!.add(update);
      adj.get(other)!.add(update);
      update();
    }
  }
  const toggle = control("연결선 " + seen.size + "개", () => {
    const visible = svg.style.display === "none";
    svg.style.display = visible ? "" : "none";
    toggle.setAttribute("aria-pressed", String(visible));
  });
  toggle.setAttribute("aria-pressed", "true");
}
