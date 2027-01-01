import { showPage } from "./modules/AI/pages";

export function about(main: HTMLElement, part: string, count: number) {
  return showPage(main, async () => {
    const page = await import("./modules/AI/team");
    return () => page.about(main, part, count);
  });
}
