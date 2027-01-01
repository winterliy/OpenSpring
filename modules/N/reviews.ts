export const stages = ["검토 전", "검토 중", "반영", "보류"] as const;

export function notes(raw: string | null) {
  try {
    const rows = JSON.parse(raw || "[]");
    if (
      Array.isArray(rows) &&
      rows.every(
        (row) =>
          typeof row?.quote === "string" &&
          typeof row.text === "string" &&
          typeof row.replacement === "string",
      )
    ) {
      return rows as {
        quote: string;
        text: string;
        replacement: string;
        review?: string;
      }[];
    }
  } catch {
    /* Leave malformed local records intact. */
  }
  return [];
}

export function changeStage(
  storage: Pick<Storage, "getItem" | "setItem">,
  key: string,
  snapshot: string,
  index: number,
  stage: string,
) {
  const rows = notes(snapshot);
  if (
    !key.startsWith("osNotes:") ||
    storage.getItem(key) !== snapshot ||
    !Number.isInteger(index) ||
    !rows[index] ||
    !stages.some((value) => value === stage)
  )
    return null;
  rows[index].review = stage;
  const next = JSON.stringify(rows);
  storage.setItem(key, next);
  return next;
}

export function reviewPanel(keys: string[]) {
  const panel = document.createElement("details");
  const summary = document.createElement("summary");
  summary.textContent = "문장 의견·수정 제안 검토 (이 기기)";
  panel.append(summary);
  const undoButtons = new Map<string, HTMLButtonElement>();
  const paint = () => {
    if (!panel.open) return;
    panel.replaceChildren(summary, ...undoButtons.values());
    for (const key of keys) {
      if (!key.startsWith("osNotes:")) continue;
      let snapshot = localStorage.getItem(key) || "";
      const rows = notes(snapshot);
      if (
        rows.some(
          (row) =>
            row.replacement.trim() && (!row.review || row.review === stages[0]),
        )
      ) {
        const action = document.createElement("button");
        action.type = "button";
        action.textContent = key.slice(8) + " · 미검토 제안 일괄 검토 시작";
        action.onclick = () => {
          const status = document.createElement("output");
          action.after(status);
          try {
            const undo = startReview(localStorage, key, snapshot, (count) =>
              confirm(
                "이 기기의 수정 제안 " + count + "건을 검토 중으로 바꿀까요?",
              ),
            );
            if (!undo) {
              status.value = "변경하지 않았습니다.";
              return;
            }
            const restore = document.createElement("button");
            restore.type = "button";
            restore.textContent = key.slice(8) + " · 일괄 변경 취소";
            restore.onclick = () => {
              try {
                if (undo()) {
                  undoButtons.delete(key);
                  paint();
                } else
                  restore.textContent = "이후 변경이 있어 취소할 수 없습니다.";
              } catch {
                restore.textContent = "복구 재시도";
              }
            };
            undoButtons.set(key, restore);
            paint();
          } catch {
            status.value = "저장 공간을 확인하세요.";
          }
        };
        panel.append(action);
      }
      rows.forEach((row, i) => {
        const label = document.createElement("label");
        const select = document.createElement("select");
        for (const stage of stages) select.add(new Option(stage, stage));
        select.value =
          stages.find((stage) => stage === row.review) || stages[0];
        const status = document.createElement("output");
        label.append(
          key.slice(8) + " · “" + row.quote + "” " + row.text,
          row.replacement ? " → " + row.replacement : "",
          select,
        );
        select.onchange = () => {
          try {
            const next = changeStage(
              localStorage,
              key,
              snapshot,
              i,
              select.value,
            );
            if (!next) {
              select.disabled = true;
              status.value = "의견이 변경됐습니다. 닫았다 다시 펼치세요.";
              return;
            }
            snapshot = next;
            row.review = select.value;
            status.value = "기기에 저장했습니다.";
          } catch {
            select.value = row.review || stages[0];
            status.value = "저장 공간을 확인하세요.";
          }
        };
        panel.append(label, status, document.createElement("hr"));
      });
    }
    if (panel.children.length === 1)
      panel.append("저장된 문장 의견이 없습니다.");
  };
  panel.ontoggle = paint;
  return panel;
}

export async function saveChanged(
  local: Record<string, string>,
  remote: Record<string, unknown>,
  send: () => PromiseLike<{ error: unknown }>,
) {
  const keys = Object.keys(local);
  if (
    keys.length === Object.keys(remote).length &&
    keys.every((k) => local[k] === remote[k])
  )
    return "same";
  return (await send()).error ? "failed" : "saved";
}

// Built-in action only. A template never supplies executable code.
export function startReview(
  storage: Pick<Storage, "getItem" | "setItem">,
  key: string,
  snapshot: string,
  allow: (count: number) => boolean,
) {
  if (!key.startsWith("osNotes:")) return null;
  const rows = notes(snapshot);
  const pending = rows.filter(
    (row) =>
      row.replacement.trim() && (!row.review || row.review === stages[0]),
  );
  if (
    !pending.length ||
    !allow(pending.length) ||
    storage.getItem(key) !== snapshot
  )
    return null;
  for (const row of pending) row.review = stages[1];
  const next = JSON.stringify(rows);
  storage.setItem(key, next);
  let active = true;
  return () => {
    if (!active || storage.getItem(key) !== next) return false;
    storage.setItem(key, snapshot);
    active = false;
    return true;
  };
}
