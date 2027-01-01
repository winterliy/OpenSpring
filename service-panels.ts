// Service code loads only when the user opens its route.
const panels: Record<string, string> = {
  notifications: "AB",
  developers: "AE",
  language: "AF",
  novel: "T",
  webtoon: "T",
  books: "T",
  shelf: "T",
  live: "S",
  clip: "S",
  series: "S",
  shop: "U",
  market: "U",
  ads: "U",
  membership: "U",
  donate: "U",
  news: "W",
  stocks: "W",
  bank: "W",
  realty: "W",
  translate: "W",
  travel: "V",
  trip: "V",
  hotel: "V",
  tickets: "V",
  flight: "V",
  ship: "V",
  train: "V",
  bus: "V",
  food: "V",
};
type Context = { mode: string; query: string; userId: string | null };
type Panel = {
  mount: (
    host: HTMLElement,
    ctx: Context,
  ) => void | (() => void) | Promise<void | (() => void)>;
};
const entries = import.meta.glob<Panel>("./modules/*/entry.ts");
let cleanup: (() => void) | undefined;
let revision = 0;
export function clearPanel() {
  revision++;
  cleanup?.();
  cleanup = undefined;
}
export async function servicePanel(main: HTMLElement, ctx: Context) {
  const code = panels[ctx.mode];
  if (!code) return;
  const load = entries["./modules/" + code + "/entry.ts"];
  if (!load) return;
  const n = revision;
  const host = document.createElement("div");
  host.className = "studio serviceExtension";
  host.dataset.panel = ctx.mode;
  main.append(host);
  try {
    if (!ctx.userId && (code === "U" || code === "AB")) {
      const link = document.createElement("a");
      link.href = "#login";
      link.textContent = code === "AB" ? "로그인하고 내 알림 확인하기" : "로그인하고 내 활동 관리하기";
      host.append(link);
      return;
    }
    const mod = await load();
    if (n !== revision || !host.isConnected) return;
    const release = await mod.mount(host, ctx);
    if (typeof release === "function") {
      if (n !== revision || !host.isConnected) release();
      else cleanup = release;
    }
  } catch (err) {
    if (n !== revision) return;
    console.error("Service panel failed", ctx.mode, err);
    host.textContent = "추가 도구를 불러오지 못했습니다. ";
    const retry = document.createElement("button");
    retry.textContent = "다시 시도";
    retry.onclick = () => {
      host.remove();
      void servicePanel(main, ctx);
    };
    host.append(retry);
  }
}
