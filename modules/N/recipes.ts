// Declarative actions only. Templates have no access to documents, APIs or scripts.
const templates = {
  meeting:
    "## {{title}}\n{{date}}\n\n### 회의 내용\n{{text}}\n\n### 결정 사항\n- ",
  checklist: "## {{title}}\n{{date}}\n\n{{tasks}}",
  custom: "## {{title}}\n{{date}}\n\n{{text}}",
};

export function prepareDraft(
  title: string,
  text: string,
  template: string,
  date: string,
) {
  const name = title.trim();
  if (!name || name.length > 100 || /[\r\n|#\[\]]/.test(name))
    throw Error(
      "제목을 100자 이내 한 줄로 입력하세요. | # [ ] 문자는 제외하세요.",
    );
  if (!text.trim() || !/{{(?:text|tasks)}}/.test(template))
    throw Error("원문을 입력하고 양식에 {{text}} 또는 {{tasks}}를 넣으세요.");
  const fields = {
    title: name,
    date,
    text,
    tasks: text
      .split(/\r?\n/)
      .filter((s) => s.trim())
      .map((s) => "- [ ] " + s.trim())
      .join("\n"),
  };
  let budget = 50000;
  const body = template.replace(
    /{{(title|date|text|tasks)}}/g,
    (_, field: keyof typeof fields) => {
      budget -= fields[field].length;
      if (budget < 0) throw Error("양식의 반복 항목을 줄이세요.");
      return fields[field];
    },
  );
  const value = "---\ntitle: " + name + "\ncategory: [일반]\n---\n" + body;
  if (new TextEncoder().encode(value).length > 50000)
    throw Error("완성된 초안은 50 KB 이하여야 합니다.");
  return { name, value };
}

export function writeDraft(
  storage: Pick<Storage, "getItem" | "setItem" | "removeItem">,
  draft: ReturnType<typeof prepareDraft>,
  allow: () => boolean,
) {
  const key = "draft:" + draft.name;
  if (!allow()) return null;
  if (storage.getItem(key) !== null || storage.getItem("base:" + key) !== null)
    throw Error("이미 같은 제목의 초안이나 편집 기록이 있습니다.");
  storage.setItem(key, draft.value);
  let active = true;
  return () => {
    if (
      !active ||
      storage.getItem(key) !== draft.value ||
      storage.getItem("base:" + key) !== null
    )
      return false;
    storage.removeItem(key);
    active = false;
    return true;
  };
}

export function recipes(): HTMLElement {
  const box = document.createElement("details");
  const summary = document.createElement("summary");
  summary.textContent = "양식으로 새 초안 만들기";
  const kind = document.createElement("select");
  kind.setAttribute("aria-label", "초안 양식");
  kind.add(new Option("회의록", "meeting"));
  kind.add(new Option("줄마다 할 일", "checklist"));
  kind.add(new Option("직접 만드는 양식", "custom"));
  const title = document.createElement("input");
  title.placeholder = "새 초안 제목";
  title.maxLength = 100;
  const text = document.createElement("textarea");
  text.maxLength = 50000;
  text.placeholder = "원문 입력";
  const custom = document.createElement("textarea");
  custom.value = templates.custom;
  custom.maxLength = 4000;
  custom.hidden = true;
  for (const [control, label] of [
    [title, "초안 제목"],
    [text, "원문"],
    [custom, "사용자 양식"],
  ] as const)
    control.setAttribute("aria-label", label);
  const preview = document.createElement("pre");
  preview.style.cssText =
    "white-space:pre-wrap;overflow-wrap:anywhere;max-height:12rem;overflow:auto";
  const run = document.createElement("button");
  run.type = "button";
  run.textContent = "이 기기에 새 초안 저장";
  const status = document.createElement("output");
  const history = document.createElement("div");
  let draft: ReturnType<typeof prepareDraft> | undefined;
  function refresh() {
    draft = undefined;
    custom.hidden = kind.value !== "custom";
    try {
      draft = prepareDraft(
        title.value,
        text.value,
        custom.hidden
          ? templates[kind.value as keyof typeof templates]
          : custom.value,
        new Date().toLocaleDateString("ko-KR"),
      );
      preview.textContent = draft.value;
    } catch (error) {
      preview.textContent =
        error instanceof Error ? error.message : "양식을 확인하세요.";
    }
    run.disabled = !draft;
  }
  for (const field of [title, text, custom, kind]) field.oninput = refresh;
  run.onclick = () => {
    if (!draft) return;
    const { name } = draft;
    try {
      const undo = writeDraft(localStorage, draft, () =>
        confirm(
          "양식 도구가 이 기기에 ‘" +
            name +
            "’ 초안 한 개를 쓰도록 허용할까요?",
        ),
      );
      if (!undo) {
        status.value = "저장을 취소했습니다.";
        return;
      }
      const rollback = document.createElement("button");
      rollback.type = "button";
      rollback.textContent = name + " 생성 취소";
      rollback.onclick = () => {
        try {
          if (!undo()) {
            status.value = "이후 변경된 초안은 삭제하지 않습니다.";
            return;
          }
          rollback.remove();
          status.value = "초안 생성을 취소했습니다.";
        } catch {
          status.value = "기기 저장소 권한을 확인하고 다시 시도하세요.";
        }
      };
      history.append(rollback);
      status.value = "작업공간을 다시 열면 초안 목록에 표시됩니다.";
    } catch (error) {
      status.value =
        error instanceof Error && !(error instanceof DOMException)
          ? error.message
          : "저장 공간이나 권한을 확인하고 다시 시도하세요.";
    }
  };
  box.append(
    summary,
    kind,
    title,
    text,
    "양식 변수 · {{title}} 제목, {{date}} 오늘, {{text}} 원문, {{tasks}} 할 일",
    custom,
    preview,
    run,
    status,
    history,
  );
  refresh();
  return box;
}
