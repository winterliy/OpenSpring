import { btn } from "./blocks";
import { account } from "./cloud";
import { esc } from "./wiki";

/** 같은 묶음의 서비스 탭과 화면 머리말. 기본 동작 버튼은 돌려받은 head에 붙인다. */
export function shell(
  host: HTMLElement,
  group: string,
  siblings: Record<string, string>,
  now: string,
  title = "",
  text = "",
) {
  host.insertAdjacentHTML(
    "beforeend",
    `<nav class="spaceTabs hubTabs" aria-label="${esc(group)}">${Object.entries(
      siblings,
    )
      .map(
        ([key, name]) =>
          `<a href="#${key}"${key === now ? ' aria-current="page"' : ""}>${esc(name)}</a>`,
      )
      .join(
        "",
      )}</nav>${title ? `<div class="spaceHead"><div><h1>${esc(title)}</h1>${text ? "<p>" + esc(text) + "</p>" : ""}</div></div>` : ""}`,
  );
  const tabs = host.querySelector<HTMLElement>(".hubTabs")!,
    here = tabs.querySelector<HTMLElement>("[aria-current]");
  if (here)
    tabs.scrollLeft =
      here.offsetLeft -
      tabs.offsetLeft -
      (tabs.clientWidth - here.offsetWidth) / 2;
  return host.querySelector<HTMLElement>(".spaceHead");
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
