export type ResultPage = {
  items: { title: string; url: string; entity?: string }[];
  more: boolean;
};
type Provider = (page: number) => Promise<ResultPage>;

export function naverPage(payload: unknown): ResultPage {
  const data = payload as {
    items: Array<{ title: string; link: string }>;
    hasNext: boolean;
  };
  if (!Array.isArray(data?.items)) throw Error("Invalid response");
  return {
    items: data.items.map((x) => ({ title: x?.title, url: x?.link })),
    more: data.hasNext === true,
  };
}

function button(text: string, action: () => void) {
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = text;
  b.onclick = action;
  return b;
}

// No automatic requests. Each source owns its in-flight state and retry cursor.
export function provider(
  host: HTMLElement,
  name: string,
  request: Provider,
  preview?: (row: HTMLElement, address: URL) => void,
) {
  const output = document.createElement("div");
  output.setAttribute("aria-live", "polite");
  output.setAttribute("aria-label", name);
  host.append(output);
  let busy = false;
  async function show(page: number) {
    if (busy) return;
    busy = true;
    output.textContent = name + " 검색 중…";
    try {
      const result = await request(page);
      const list = document.createElement("ol");
      const seen = new Set<string>();
      for (const item of result.items) {
        if (
          typeof item?.title !== "string" ||
          typeof item?.url !== "string" ||
          !item.title.trim()
        )
          continue;
        let address: URL;
        try {
          address = new URL(item.url);
        } catch {
          continue;
        }
        if (
          address.protocol !== "https:" ||
          address.username ||
          address.password
        )
          continue;
        address.hash = "";
        if (seen.has(address.href)) continue;
        seen.add(address.href);
        const row = document.createElement("li");
        const link = document.createElement("a");
        link.href = item.url;
        link.rel = "noopener noreferrer";
        link.target = "_blank";
        link.textContent = item.title;
        row.append(link);
        if (item.entity && /^Q[1-9]\d*$/.test(item.entity)) {
          const source = document.createElement("a");
          source.href = "https://www.wikidata.org/wiki/" + item.entity;
          source.rel = "noopener noreferrer";
          source.target = "_blank";
          source.textContent = "출처 ↗";
          row.append(" ", source);
        }
        preview?.(row, address);
        list.append(row);
      }
      output.replaceChildren(
        name + " · " + page + "페이지",
        seen.size ? list : " · 표시할 결과가 없습니다.",
      );
      if (page > 1) output.append(button(name + " 이전", () => show(page - 1)));
      if (result.more)
        output.append(button(name + " 다음", () => show(page + 1)));
    } catch (error) {
      output.replaceChildren(
        error instanceof Error && error.message === "quota"
          ? "오늘의 검색 한도를 초과했습니다. "
          : name + " 검색에 실패했습니다. ",
        button(name + " 다시 시도", () => show(page)),
      );
      if (page > 1) output.append(button(name + " 이전", () => show(page - 1)));
    } finally {
      busy = false;
    }
  }
  output.append(button(name + " 검색", () => show(1)));
}
