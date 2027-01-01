import { newsLabel } from "./info";

const sections = [
  "정치",
  "경제",
  "사회",
  "국제",
  "세계",
  "문화",
  "과학",
  "기술",
  "IT",
  "스포츠",
  "생활",
  "지역",
  "교육",
  "연예",
  "환경",
];
type Article = Parameters<typeof newsLabel>[0] & { id: string };
type Item = { id: string; title: string; section: string; label: string };
let rows: Item[] = [];
const listeners = new Set<() => void>();

// Pass only the already loaded public news list. Retain neither body nor source URL.
export function setNewsRows(data: readonly Article[]) {
  rows = data.slice(0, 100).map((row) => {
    const label = newsLabel(row);
    return {
      id: row.id,
      title: row.title,
      section: label.split(" · ")[0],
      label,
    };
  });
  for (const refresh of listeners) refresh();
}

export function news(host: HTMLElement): () => void {
  const panel = document.createElement("details");
  panel.innerHTML = `<summary>뉴스 분야별 출처 보기</summary>
    <label>분야 <select></select></label>
    <p role="status"></p><ul></ul>
    <p>뉴스 등록용 제목 만들기</p>
    <input aria-label="기사 제목" placeholder="기사 제목" maxlength="100">
    <input aria-label="분야를 포함한 제목" readonly>
    <button type="button">제목 선택</button>`;
  const select = panel.querySelector("select")!;
  const [input, result] = panel.querySelectorAll("input");
  const button = panel.querySelector("button")!;
  const list = panel.querySelector("ul")!;
  const summary = panel.querySelector("p")!;
  for (const section of [...sections, "미분류"])
    select.add(new Option(section, section));
  const preview = () => {
    const text = input.value.trim();
    result.value =
      text && select.value !== "미분류"
        ? "[" + select.value + "] " + text
        : text;
    button.disabled = !text;
  };
  const refresh = () => {
    preview();
    list.replaceChildren();
    const matches = rows.filter((row) => row.section === select.value);
    summary.textContent = rows.length
      ? "최근 공유 글 중 " + matches.length + "건 · 시각은 공유 글 기준입니다."
      : "제목 앞에 분야를 붙여 공유해 보세요.";
    for (const row of matches) {
      const item = document.createElement("li");
      const link = document.createElement("a");
      link.href = "#news/" + encodeURIComponent(row.id);
      link.textContent = row.title;
      const label = document.createElement("small");
      label.textContent = row.label;
      item.append(link, document.createElement("br"), label);
      list.append(item);
    }
  };
  input.oninput = preview;
  button.onclick = () => {
    result.focus();
    result.select();
  };
  select.onchange = refresh;
  listeners.add(refresh);
  refresh();
  host.append(panel);
  return () => {
    listeners.delete(refresh);
    panel.remove();
  };
}
