export function termLinks(source: string) {
  const terms = new Set<string>();
  for (const m of source.matchAll(
    /\[\[([^\[\]|#\n]{1,100})(?:[|#][^\[\]\n]*)?\]\]/g,
  )) {
    const term = m[1].trim().normalize("NFC");
    if (!term || /^(?:파일|분류|https?):/i.test(term)) continue;
    terms.add(term);
    if (terms.size >= 10) break;
  }
  return Array.from(terms, (term) => ({
    term,
    doc: "#w/" + encodeURIComponent(term),
    encyclopedia: "#encyclopedia/" + encodeURIComponent(term),
  }));
}
export function appendTerms(host: HTMLElement, source: string) {
  const terms = termLinks(source);
  if (!terms.length) return;
  const links = document.createElement("details"),
    label = document.createElement("summary");
  label.textContent = "관련 용어 " + terms.length + "개";
  links.append(label);
  for (const { term, doc, encyclopedia } of terms) {
    const row = document.createElement("p"),
      a = document.createElement("a"),
      b = document.createElement("a");
    a.href = doc;
    a.textContent = term;
    b.href = encyclopedia;
    b.textContent = "지식백과 검색";
    b.setAttribute("aria-label", term + " 지식백과 검색");
    row.append(a, " · ", b);
    links.append(row);
  }
  host.append(links);
}

type RecordSet = { count: number; questions: { id: string; title: string }[] };
export function reputation(load: (sender: string) => Promise<RecordSet>) {
  const cache = new Map<string, Promise<RecordSet>>();
  function get(sender: string) {
    let request = cache.get(sender);
    if (!request) {
      request = load(sender).catch((e) => {
        cache.delete(sender);
        throw e;
      });
      cache.set(sender, request);
    }
    return request;
  }
  function control(sender: string) {
    const panel = document.createElement("details"),
      label = document.createElement("summary");
    label.textContent = "공개 답변 채택 기록";
    panel.append(label);
    panel.ontoggle = async () => {
      if (!panel.open || panel.childElementCount > 1) return;
      const body = document.createElement("div");
      body.textContent = "조회 중…";
      panel.append(body);
      try {
        const { count, questions } = await get(sender);
        label.textContent = "공개 답변 채택 " + count + "건";
        body.textContent = count
          ? "채택된 질문 예시"
          : "아직 채택된 공개 답변이 없습니다.";
        for (const q of questions) {
          const link = document.createElement("a");
          link.href = "#qa/" + encodeURIComponent(q.id);
          link.textContent = q.title;
          body.append(document.createElement("br"), link);
        }
      } catch {
        body.remove();
        panel.open = false;
        label.textContent = "채택 기록 다시 조회";
      }
    };
    return panel;
  }
  return { get, control, clear: () => cache.clear() };
}
