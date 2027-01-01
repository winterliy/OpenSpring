type News = {
  title: string;
  resource: string;
  created_at: string;
  updated_at?: string;
};
const date = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul",
  dateStyle: "medium",
  timeStyle: "short",
});
export function newsLabel(row: News) {
  const section =
    /^\[(정치|경제|사회|국제|세계|문화|과학|기술|IT|스포츠|생활|지역|교육|연예|환경)\]/.exec(
      row.title,
    )?.[1] ?? "미분류";
  let source = "출처 미확인";
  try {
    const u = new URL(row.resource);
    if (u.protocol === "https:" && !u.username && !u.password)
      source = u.hostname;
  } catch {
    /* Keep the fallback for legacy posts. */
  }
  const update = Date.parse(row.updated_at || "");
  const time = Number.isFinite(update) ? update : Date.parse(row.created_at);
  return [
    section,
    source,
    Number.isFinite(time)
      ? (Number.isFinite(update) ? "게시물 갱신 " : "게시물 등록 ") +
        date.format(time) +
        " KST"
      : "시각 미확인",
  ].join(" · ");
}

type Pair = { sourceLanguage: string; targetLanguage: string };
type Engine = {
  availability(pair: Pair): Promise<string>;
  create(opts: Pair & { signal?: AbortSignal }): Promise<{
    translate(text: string, opts?: { signal: AbortSignal }): Promise<string>;
    destroy(): void;
  }>;
};
export function translationPanel(
  from: HTMLSelectElement,
  to: HTMLSelectElement,
  field: HTMLTextAreaElement,
  out: HTMLOutputElement,
  api: Engine | undefined = (globalThis as any).Translator,
  ask = () => confirm("기기 번역 언어 팩을 다운로드할까요?"),
) {
  let current:
    | { key: string; controller: AbortController; job: Promise<void> }
    | undefined;
  function clear() {
    current?.controller.abort();
    current = undefined;
    out.textContent = "";
  }
  for (const control of [from, to, field])
    control.addEventListener("input", clear);
  for (const control of [from, to]) control.addEventListener("change", clear);
  async function run() {
    const text = field.value;
    const pair = { sourceLanguage: from.value, targetLanguage: to.value };
    const key = JSON.stringify([pair, text]);
    if (current?.key === key) return current.job;
    clear();
    if (!text.trim() || from.value === to.value) {
      out.textContent = text;
      return;
    }
    const label =
      (from.selectedOptions[0]?.text || from.value) +
      " → " +
      (to.selectedOptions[0]?.text || to.value);
    const controller = new AbortController();
    const { signal } = controller;
    const valid = () =>
      !signal.aborted &&
      field.value === text &&
      from.value === pair.sourceLanguage &&
      to.value === pair.targetLanguage &&
      out.isConnected !== false;
    function report(reason: string) {
      if (valid()) out.textContent = label + " · " + reason;
    }
    async function translate() {
      if (!api)
        return report("이 브라우저에서는 기기 번역을 사용할 수 없습니다.");
      try {
        const status = await api.availability(pair);
        if (!valid()) return;
        if (status === "unavailable")
          return report("지원하지 않는 언어 조합입니다.");
        if (status === "downloadable" && !ask())
          return report("다운로드를 취소했습니다.");
        if (!valid()) return;
        if (status === "downloading" || status === "downloadable")
          report("언어 팩을 준비하고 있습니다.");
        const model = await api.create({ ...pair, signal });
        try {
          if (!valid()) return;
          const result = await model.translate(text, { signal });
          if (valid()) out.textContent = result;
        } finally {
          model.destroy();
        }
      } catch (error) {
        const name = error instanceof Error ? error.name : "";
        if (name === "NotSupportedError")
          report("지원하지 않는 언어 조합입니다.");
        else if (name === "NotAllowedError")
          report("기기 번역 권한이 필요합니다. 브라우저 설정을 확인하세요.");
        else if (name === "NetworkError")
          report("언어 팩을 받지 못했습니다. 연결 상태를 확인하세요.");
        else if (name === "AbortError") report("번역이 취소되었습니다.");
        else
          report("번역에 실패했습니다. 원문은 유지됩니다. 다시 시도해 주세요.");
      }
    }
    out.textContent = "번역 준비 중…";
    const job = translate().finally(() => {
      if (current?.controller === controller) current = undefined;
    });
    current = { key, controller, job };
    return job;
  }
  return { run, clear };
}
