import { loadFinance } from "./finance";
import { news } from "./news";

type Context = { mode: string; query: string; userId: string | null };

function node<K extends keyof HTMLElementTagNameMap>(tag: K, text: string) {
  const el = document.createElement(tag);
  el.textContent = text;
  return el;
}

export function mount(host: HTMLElement, ctx: Context): void | (() => void) {
  const { mode, query } = ctx;
  if (mode === "news") return news(host);
  if (mode === "translate") {
    const help = document.createElement("details");
    help.append(
      node("summary", "기기 번역과 원문 보호"),
      node(
        "p",
        "번역에 실패해도 입력한 원문은 그대로 남습니다. 언어 팩 다운로드를 취소하면 번역을 실행하지 않습니다. 외부 번역을 선택하면 원문이 외부 사이트 주소에 포함되므로 민감한 내용은 입력하지 마세요.",
      ),
    );
    host.append(help);
    return () => help.remove();
  }
  if (!["stocks", "bank", "realty"].includes(mode)) return;
  const box = document.createElement("section");
  const status = node("p", "공개 자료 확인 중…");
  status.setAttribute("role", "status");
  const label =
    mode === "stocks" ? "증권" : mode === "bank" ? "은행·대출" : "부동산";
  box.append(node("h3", label + " 공개 자료"), status);
  if (mode === "bank") {
    const link = node("a", "한국은행 기준금리 추이 ↗");
    link.href =
      "https://www.bok.or.kr/portal/singl/baseRate/list.do?menuNo=200643";
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    box.append(
      link,
      node(
        "p",
        "ECB 환율은 기준일의 참고용 수치입니다. 달러·엔·위안은 같은 날 유로 기준환율에서 원화로 환산해 소수점 둘째 자리까지 반올림했습니다. 실제 거래에는 금융기관의 적용 환율과 수수료를 확인하세요.",
      ),
    );
  }
  host.append(box);
  let active = true;
  void loadFinance(mode)
    .then((rows) => {
      if (!active) return;
      if (!rows.length) {
        status.textContent =
          "현재 표시 가능한 자료가 없습니다. 기관별 원문 바로가기를 이용하세요.";
        return;
      }
      const term = query.trim().normalize().toLowerCase();
      const results = rows.filter((r) =>
        r.title.normalize().toLowerCase().includes(term),
      );
      status.textContent = results.length
        ? "기준일이 있는 공개 자료 " +
          results.length +
          "건 · 실시간 정보가 아닙니다."
        : "검색어에 해당하는 자료가 없습니다.";
      const list = document.createElement("ul");
      for (const r of results) {
        const item = document.createElement("li");
        item.append(
          node("strong", r.title),
          " · ",
          r.value,
          node(
            "p",
            "기준 " +
              r.asOf +
              " · 이용 조건 검토 " +
              r.reviewedAt +
              " · 표시 기한 " +
              r.validUntil,
          ),
        );
        for (const [name, url] of [
          ["원문", r.source],
          ["이용 조건", r.terms],
        ]) {
          const a = node("a", name + " ↗");
          a.href = url;
          a.target = "_blank";
          a.rel = "noopener noreferrer";
          item.append(a, " ");
        }
        list.append(item);
      }
      if (results.length) box.append(list);
    })
    .catch(() => {
      if (active)
        status.textContent =
          "자료를 불러오지 못했습니다. 기관별 원문을 확인하세요.";
    });
  return () => {
    active = false;
    box.remove();
  };
}
