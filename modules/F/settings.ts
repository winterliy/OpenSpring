import { btn, modal, toast } from "../../blocks";
import {
  blank,
  local,
  runtime,
  validate,
  type Project,
  type Case,
  type Piece,
} from "./suite";
export function settings(
  p: Project,
  apply: (cases: Case[], files: Piece[]) => void,
) {
  const d = modal("실행 입력과 채점", "side");
  const list = document.createElement("div");
  d.classList.add("suiteSettings");
  const cases = p.cases.map((c) => ({ ...c }));
  const files = p.files.map((f) => ({ ...f }));
  const note = document.createElement("p");
  note.textContent =
    "최대 10개 · 동일한 입력과 인자는 한 번 실행해 함께 비교합니다. 줄 끝 공백은 마지막에만 무시합니다.";
  d.append(note, list);
  function draw() {
    list.replaceChildren();
    cases.forEach((c, i) => {
      const row = document.createElement("fieldset"),
        legend = document.createElement("legend");
      legend.textContent = "테스트 " + (i + 1);
      row.append(legend);
      const check = document.createElement("input");
      check.type = "checkbox";
      check.checked = !!c.compare;
      check.onchange = () => {
        c.compare = check.checked;
      };
      const fields = [
        ["stdin", "표준 입력"],
        [
          "args",
          p.language === "python"
            ? "sys.argv · 한 줄에 하나"
            : "argv · 한 줄에 하나",
        ],
        ["expected", "예상 출력"],
      ] as const;
      for (const [k, name] of fields) {
        if (k === "args" && (!local(p.language) || p.language === "run-sql"))
          continue;
        const label = document.createElement("label"),
          input = document.createElement("textarea");
        input.rows = 3;
        input.maxLength = 8000;
        input.value = c[k];
        input.oninput = () => {
          c[k] = input.value;
        };
        label.append(
          p.language === "run-sql"
            ? k === "stdin"
              ? 'SQL ? 인자 · JSON 배열 예시 [1,"봄"]'
              : "예상 출력 · 열은 탭, 행은 줄바꿈으로 구분"
            : name,
          input,
        );
        row.append(label);
        {
          const file = document.createElement("input");
          file.type = "file";
          file.accept = ".txt,.out,.csv";
          file.setAttribute(
            "aria-label",
            k === "expected"
              ? "예상 출력 파일"
              : k === "stdin"
                ? "입력 파일"
                : "인자 파일",
          );
          file.onchange = async () => {
            const f = file.files?.[0];
            if (!f) return;
            try {
              if (f.size > 32000) throw Error();
              const value = await f.text();
              if (value.length > 8000) throw Error();
              input.value = value;
              c[k] = input.value;
              if (k === "expected") c.compare = check.checked = true;
            } catch {
              toast("8천 자 이하 텍스트 파일을 선택하세요.");
            }
          };
          row.append(file);
        }
      }
      const label = document.createElement("label");
      label.append(check, " 빈 출력도 채점");
      row.append(label);
      if (cases.length > 1)
        row.append(
          btn("테스트 삭제", () => {
            cases.splice(i, 1);
            draw();
          }),
        );
      list.append(row);
    });
  }
  draw();
  d.append(
    btn("테스트 추가", () => {
      if (cases.length === 10) return toast("최대 10개입니다.");
      cases.push(blank());
      draw();
      list.lastElementChild?.querySelector("textarea")?.focus();
    }),
  );
  if (local(p.language)) {
    const info = document.createElement("p"),
      input = document.createElement("input"),
      ordered = document.createElement("ol");
    info.textContent =
      runtime(p.language) +
      " · 보조 파일은 표시 순서대로 본문 앞에 합칩니다." +
      (["run-js", "typescript"].includes(p.language)
        ? ' .cjs 파일은 require("./이름.cjs")로 불러오세요.'
        : "");
    input.type = "file";
    input.multiple = true;
    input.accept =
      p.language === "run-sql"
        ? ".sql"
        : p.language === "python"
          ? ".py"
          : p.language === "typescript"
            ? ".ts,.cjs"
            : ".js,.cjs";
    input.setAttribute("aria-label", "보조 파일 추가");
    function show() {
      ordered.replaceChildren();
      files.forEach((f, i) => {
        const li = document.createElement("li"),
          code = document.createElement("textarea");
        code.value = f.text;
        code.maxLength = 50000;
        code.setAttribute("aria-label", f.name);
        code.oninput = () => {
          f.text = code.value;
        };
        li.append(
          f.name,
          code,
          ...(i
            ? [
                btn("위로", () => {
                  [files[i - 1], files[i]] = [files[i], files[i - 1]];
                  show();
                }),
              ]
            : []),
          btn("파일 빼기", () => {
            files.splice(i, 1);
            show();
          }),
        );
        ordered.append(li);
      });
    }
    input.onchange = async () => {
      try {
        const items = Array.from(input.files || []);
        if (
          items.length + files.length > 8 ||
          items.some((f) => f.size > 200000)
        )
          throw Error("보조 파일은 최대 8개까지 추가할 수 있습니다.");
        const next = await Promise.all(
          items.map(async (f) => ({ name: f.name, text: await f.text() })),
        );
        validate({ ...p, files: [...files, ...next] });
        files.push(...next);
        show();
      } catch (e) {
        toast(String(e));
      }
      input.value = "";
    };
    show();
    d.append(info, input, ordered);
  }
  d.append(
    btn("설정 적용", () => {
      try {
        if (local(p.language)) validate({ ...p, files, cases });
        apply(cases, files);
        d.close();
      } catch (e) {
        toast(String(e));
      }
    }),
  );
}
