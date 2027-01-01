import { transit } from "./transit";
import { wishes } from "./wishes";

export function mount(
  host: HTMLElement,
  ctx: { mode: string; query: string; userId: string | null },
): void | (() => void) {
  const { mode, query, userId } = ctx;
  // hub.ts owns the Leaflet map. Don't instantiate another map or request tiles.
  if (mode === "places") return;
  host.replaceChildren();
  if (["flight", "ship", "train", "bus"].includes(mode))
    return transit(host, mode, query);
  if (mode === "food") {
    const link = document.createElement("a");
    link.href = "#places/" + encodeURIComponent("음식점:" + query.trim());
    link.textContent = "음식점 필터로 지도 열기";
    host.append(link);
  } else wishes(host, mode, query, userId);
  return () => host.replaceChildren();
}
