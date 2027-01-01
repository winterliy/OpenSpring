import { merge } from "./merge-core";
export { changes } from "./merge-core";
import { modal, btn } from "./blocks";
export async function reconcile(
  base: string,
  mine: string,
  theirs: string,
): Promise<string | null> {
  if (base === theirs || mine === theirs) return mine;
  const pieces = merge(base, mine, theirs);
  if (pieces.every(Array.isArray)) return pieces.flat().join("\n");
  return new Promise((resolve) => {
    const d = modal("겹친 변경 해결", "side");
    const choices: (() => string[])[] = [];
    d.append(
      "같은 줄을 다르게 수정했습니다. 각 구간에서 한쪽을 선택하거나 직접 작성하세요.",
    );
    const done = btn("병합 적용", () => {
      resolve(choices.flatMap((f) => f()).join("\n"));
      d.close();
    });
    let unresolved = 0;
    for (const part of pieces) {
      if (Array.isArray(part)) {
        choices.push(() => part);
        continue;
      }
      unresolved++;
      const section = document.createElement("fieldset"),
        editor = document.createElement("textarea");
      editor.rows = 5;
      editor.style.width = "100%";
      editor.placeholder = "직접 수정";
      let result: string[] | undefined;
      function pick(lines: string[]) {
        if (!result) unresolved--;
        result = lines;
        editor.value = lines.join("\n");
        done.disabled = !!unresolved;
      }
      section.append("기준 " + part.line + "행");
      for (const [label, value] of [
        ["원본", part.old],
        ["내 변경", part.mine],
        ["최신 변경", part.theirs],
      ] as const) {
        const pre = document.createElement("pre");
        pre.style.whiteSpace = "pre-wrap";
        pre.textContent = value.length ? value.join("\n") : "(삭제)";
        section.append(
          btn(label, () => pick(value)),
          pre,
        );
      }
      editor.oninput = () => {
        if (!result) unresolved--;
        result = editor.value.split("\n");
        done.disabled = !!unresolved;
      };
      section.append(
        editor,
        btn("구간 삭제", () => pick([])),
      );
      d.append(section);
      choices.push(() => result!);
    }
    done.disabled = true;
    d.append(done);
    d.addEventListener("close", () => resolve(null), { once: true });
  });
}
