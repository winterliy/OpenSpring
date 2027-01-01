import { btn } from "./blocks";
import { account } from "./cloud";

/** 같은 묶음의 서비스 탭과 화면 머리말. 기본 동작 버튼은 돌려받은 head에 붙인다. */
export function shell(
  host: HTMLElement,
  group: string,
  siblings: Record<string, string>,
  now: string,
  title = "",
  text = "",
) {
  // Keep direct references so adjacent service sections never target an older tab.
  const tabs = document.createElement("nav");
  tabs.className = "spaceTabs hubTabs";
  tabs.setAttribute("aria-label", group);
  let current: HTMLAnchorElement | undefined;
  for (const [key, name] of Object.entries(siblings)) {
    const link = document.createElement("a");
    link.href = "#" + key;
    link.textContent = name;
    if (key === now) {
      current = link;
      link.setAttribute("aria-current", "page");
    }
    tabs.append(link);
  }
  // Arrow keys move focus only. Enter and modified keys keep native link behavior.
  tabs.onkeydown = (event) => {
    if (
      event.defaultPrevented || event.isComposing || event.altKey ||
      event.ctrlKey || event.metaKey || event.shiftKey
    ) return;
    const link = event.target;
    if (!(link instanceof HTMLAnchorElement) || link.parentElement !== tabs) return;
    let target: Element | null;
    switch (event.key) {
      case "Home":
        target = tabs.firstElementChild;
        break;
      case "End":
        target = tabs.lastElementChild;
        break;
      case "ArrowLeft":
      case "ArrowRight": {
        const forward = (event.key === "ArrowRight") !== (getComputedStyle(tabs).direction === "rtl");
        target = forward
          ? link.nextElementSibling ?? tabs.firstElementChild
          : link.previousElementSibling ?? tabs.lastElementChild;
        break;
      }
      default:
        return;
    }
    if (target instanceof HTMLAnchorElement && target !== link) {
      event.preventDefault();
      target.focus();
    }
  };
  const head = title ? document.createElement("div") : null;
  if (head) {
    head.className = "spaceHead";
    const copy = document.createElement("div");
    const heading = document.createElement("h1");
    heading.textContent = title;
    copy.append(heading);
    if (text) {
      const intro = document.createElement("p");
      intro.textContent = text;
      copy.append(intro);
    }
    head.append(copy);
    host.append(tabs, head);
  } else host.append(tabs);
  if (current && tabs.scrollWidth > tabs.clientWidth) {
    const viewport = tabs.getBoundingClientRect();
    const active = current.getBoundingClientRect();
    tabs.scrollLeft += active.left - viewport.left + (active.width - viewport.width) / 2;
  }
  return head;
}
export function empty(text: string, ...more: Node[]) {
  const box = document.createElement("div"),
    p = document.createElement("p");
  box.className = "spaceEmpty";
  p.textContent = text;
  box.append(p, ...more);
  return box;
}
export function gate(text: string) {
  const login = btn("로그인", () => account());
  login.className = "primary";
  return empty(text, login);
}
/** 본문과 옆 칸. 좁은 화면에서는 옆 칸이 아래로 내려간다. */
export function split(host: HTMLElement) {
  const grid = document.createElement("div"),
    body = document.createElement("div"),
    side = document.createElement("div");
  grid.className = "hubSplit";
  side.className = "hubSide";
  grid.append(body, side);
  host.append(grid);
  return [body, side];
}
