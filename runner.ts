import { btn, toast, modal } from "./blocks";
import "./runner.css";
import {
  blank,
  group,
  combine,
  local,
  runtime,
  validate,
  equalOutput,
  type Case,
  type Piece,
} from "./modules/F/suite";
import { settings } from "./modules/F/settings";

type Result = {
  error?: string;
  text?: string;
  tables?: { columns: string[]; values: string[][] }[];
};
type Row = { name: string; state: string; day: string };
const remote = new Map([
  ["cpp", "gcc-13.2.0"],
  ["c", "gcc-13.2.0-c"],
  ["rust", "rust-1.100.0"],
  ["go", "go-1.27.4"],
  ["php", "php-8.3.12"],
  ["java", "openjdk-jdk-21+35"],
  ["csharp", "mono-6.12.0.199"],
]);
const languages = new Map([
  ["run-js", "JavaScript · 실행"],
  ["run-sql", "SQL · 실행"],
  ["python", "Python · 실행"],
  ["typescript", "TypeScript · 실행"],
  ["go", "Go"],
  ["php", "PHP"],
  ["cpp", "C++"],
  ["rust", "Rust"],
  ["java", "Java"],
  ["c", "C"],
  ["csharp", "C#"],
  ["xml", "HTML / XML"],
  ["css", "CSS"],
  ["json", "JSON"],
  ["bash", "Bash"],
  ["markdown", "Markdown"],
  ["yaml", "YAML"],
  ["kotlin", "Kotlin"],
  ["swift", "Swift"],
]);
export function codePicker(area: HTMLTextAreaElement, update: () => void) {
  const d = modal("코드박스 삽입", "wideStudio");
  const initial = area.value.slice(area.selectionStart, area.selectionEnd);
  codebox(
    d,
    "run-js",
    initial || 'console.log("OpenSpring");',
    undefined,
    initial,
  );
  d.append(
    btn("본문에 삽입", () => {
      const areaCode = d.querySelector("textarea")!;
      const value = (areaCode.dataset.prelude || "") + areaCode.value;
      if (!value.trim() || value.length > 50000 || /^\s*\x60{3}/m.test(value)) {
        toast("코드 길이와 코드 펜스를 확인하세요.");
        return;
      }
      const lang = d.querySelector("select")!.value;
      const kind = lang.startsWith("run-") ? lang : "code-" + lang;
      d.close();
      area.setRangeText(
        "\n```" + kind + "\n" + value + "\n```\n",
        area.selectionStart,
        area.selectionEnd,
        "end",
      );
      area.focus();
      update();
    }),
  );
}
export function codebox(
  host: HTMLElement,
  language: string,
  source: string,
  rows?: () => Row[],
  initial = "",
) {
  let sql = language === "run-sql";
  const box = document.createElement("div");
  box.className = "studio codebox";
  const bar = document.createElement("div"),
    status = document.createElement("small"),
    editor = document.createElement("textarea"),
    result = document.createElement("div");
  bar.className = "sbar";
  const title = document.createElement("select");
  title.setAttribute("aria-label", "코드 언어");
  for (const [kind, label] of languages)
    if (!rows || kind === "run-sql") title.append(new Option(label, kind));
  title.value = language;
  if (!title.value) throw Error("지원하지 않는 코드 언어");
  const drafts = new Map<string, string>();
  const seed = (lang: string) =>
    lang === language
      ? source
      : initial ||
        (lang === "run-sql"
          ? "SELECT 1 + 2 AS result;"
          : lang === "run-js"
            ? 'console.log("OpenSpring");'
            : source);
  editor.spellcheck = false;
  result.className = "execution";
  result.setAttribute("aria-live", "polite");
  let active = language,
    cases = [blank()],
    files: Piece[] = [];
  const preferences = new Map<string, { cases: Case[]; files: Piece[] }>();
  const project = () => ({
    language: active,
    runtime: runtime(active),
    source: editor.value,
    cases,
    files,
  });
  const describe = () => {
    tests.textContent =
      cases.length === 1 && !files.length
        ? "입출력 설정"
        : "테스트 " + cases.length + "개 · 보조 파일 " + files.length + "개";
    editor.dataset.prelude = files.length ? combine(files, "") : "";
  };
  const tests = btn("입출력 설정", () => {
    if (current) return;
    settings(project(), (next, extra) => {
      cases = next;
      files = extra;
      describe();
      result.replaceChildren();
    });
  });
  const load = document.createElement("input");
  load.type = "file";
  load.accept = ".json";
  load.hidden = true;
  const restore = btn("실행 기록 열기", () => load.click());
  load.onchange = async () => {
    const f = load.files?.[0];
    if (!f) return;
    try {
      if (f.size > 4000000) throw Error("파일 크기 제한 초과");
      const data = validate(JSON.parse(await f.text()));
      if (current || !box.isConnected || (rows && data.language !== "run-sql"))
        return;
      if (
        !confirm(
          "실행 기록을 불러와 편집기 내용을 바꿀까요? 실행 전에 출처와 코드를 확인하세요.",
        )
      )
        return;
      title.value = data.language;
      change();
      editor.value = data.source;
      cases = data.cases;
      files = data.files;
      describe();
    } catch (e) {
      toast(String(e));
    } finally {
      load.value = "";
    }
  };
  const exportResult = btn("실행 기록 저장", () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob(
        [
          JSON.stringify(
            {
              ...project(),
              result: result.innerText,
            },
            null,
            2,
          ),
        ],
        { type: "application/json" },
      ),
    );
    a.download = "codebox.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  });
  function change() {
    finish();
    if (active !== title.value) {
      drafts.set(active, editor.value);
      preferences.set(active, { cases, files });
      ({ cases, files } = preferences.get(title.value) ?? {
        cases: [blank()],
        files: [],
      });
    }
    describe();
    active = title.value;
    sql = active === "run-sql";
    const canRun =
      remote.has(active) ||
      active === "python" ||
      active === "typescript" ||
      sql ||
      active === "run-js";
    run.hidden = !canRun;
    tests.hidden = !canRun;
    restore.hidden = !local(active);
    editor.value = drafts.get(active) ?? seed(active);
    editor.rows = Math.max(
      4,
      Math.min(15, editor.value.split("\n").length + 1),
    );
    editor.setAttribute("aria-label", languages.get(active) + " 코드");
    const note = remote.has(active)
      ? "Wandbox · 동의 후 외부 실행"
      : active === "python"
        ? "Skulpt · Python 일부 표준 라이브러리 지원"
        : rows
          ? "items(name, state, day) · 현재 전체 행의 복사본"
          : sql
            ? "매 실행마다 새 메모리 데이터베이스"
            : "QuickJS · 동기 실행 · 브라우저 API 없음";
    status.textContent = canRun
      ? note + " · Ctrl/⌘ + Enter"
      : "표시 전용 · 코드를 수정하거나 구문 강조로 확인하세요.";
    result.replaceChildren();
  }
  title.onchange = change;
  const highlight = btn("구문 강조", async () => {
    if (current || editor.value.length > 50000) return;
    const hl = (await import("highlight.js/lib/common")).default;
    if (current) return;
    const preview = document.createElement("pre"),
      kind = sql ? "sql" : active === "run-js" ? "javascript" : active;
    if (hl.getLanguage(kind))
      preview.innerHTML = hl.highlight(editor.value, { language: kind }).value;
    else preview.textContent = editor.value;
    result.replaceChildren(preview);
  });
  let current: Worker | undefined,
    timer = 0;
  const finish = () => {
    current?.terminate();
    current = undefined;
    clearTimeout(timer);
    editor.readOnly = false;
    tests.disabled = restore.disabled = exportResult.disabled = false;
    run.textContent = "▶ 실행";
  };
  const cancel = () => {
    finish();
    result.textContent = "실행 중지";
  };
  const run = btn("▶ 실행", () => {
    if (run.hidden) return;
    if (current) {
      cancel();
      return;
    }
    result.replaceChildren();
    const source = combine(files, editor.value),
      jobs = group(cases);
    if (source.length > 50000) {
      result.textContent = "코드가 너무 깁니다.";
      return;
    }
    try {
      if (
        remote.has(active) &&
        !confirm(
          "현재 코드와 표준 입력을 wandbox.org에 " +
            jobs.length +
            "회 전송하여 실행할까요? 개인 정보와 키가 포함된 코드는 전송하지 마세요.",
        )
      )
        return;
      const worker = remote.has(active)
        ? new Worker(new URL("./compiler.worker.ts", import.meta.url), {
            type: "module",
          })
        : sql
          ? new Worker(new URL("./sql.worker.ts", import.meta.url), {
              type: "module",
            })
          : new Worker(new URL("./js.worker.ts", import.meta.url), {
              type: "module",
            });
      current = worker;
      run.textContent = "■ 중지";
      result.textContent = "실행 중…";
      editor.readOnly = true;
      tests.disabled = restore.disabled = exportResult.disabled = true;
      let job = 0;
      const slots = cases.map(() => document.createElement("div"));
      result.replaceChildren(...slots);
      const next = () => {
        const first = jobs[job][0];
        const { stdin, args } = cases[first];
        slots[first].textContent = "실행 중…";
        timer = window.setTimeout(
          () => {
            if (current !== worker) return;
            finish();
            slots[first].textContent =
              "실행 시간 초과 · 남은 테스트를 중지했습니다.";
          },
          remote.has(active) ? 25000 : 8000,
        );
        worker.postMessage({
          language: active,
          stdin,
          args: args ? args.split("\n") : [],
          compiler: remote.get(active),
          source: !job || remote.has(active) ? source : undefined,
          rows: !job ? rows?.() : undefined,
          compare:
            sql && jobs[job].some((i) => cases[i].compare || cases[i].expected),
        });
      };
      worker.onerror = (e) => {
        if (current !== worker) return;
        finish();
        slots[jobs[job][0]].textContent =
          e.message || "실행 모듈을 불러올 수 없습니다.";
      };
      worker.onmessage = ({ data }: MessageEvent<Result>) => {
        if (current !== worker) return;
        clearTimeout(timer);
        for (const i of jobs[job]) {
          const slot = slots[i],
            c = cases[i];
          slot.replaceChildren();
          if (cases.length > 1) slot.append("테스트 " + (i + 1));
          const pre = document.createElement("pre");
          pre.textContent = data.error || data.text || "실행 완료 · 출력 없음";
          pre.classList.toggle("failed", !!data.error);
          slot.append(pre);
          if (c.expected || c.compare) {
            const grade = document.createElement("strong");
            const ok = !data.error && equalOutput(data.text ?? "", c.expected);
            grade.textContent = ok
              ? "통과"
              : "불일치 · 예상 출력 " + (c.expected || "(빈 출력)");
            grade.classList.toggle("failed", !ok);
            slot.append(grade);
          }
        }
        for (const { columns, values } of data.tables || []) {
          const table = document.createElement("table"),
            head = table.createTHead().insertRow(),
            body = table.createTBody();
          for (const col of columns) {
            const th = document.createElement("th");
            th.textContent = col;
            head.append(th);
          }
          for (const valuesRow of values) {
            const row = body.insertRow();
            for (const value of valuesRow) row.insertCell().textContent = value;
          }
          slots[jobs[job][0]].append(table, values.length + "행");
        }
        if (++job === jobs.length || !box.isConnected) finish();
        else next();
      };
      next();
    } catch (e) {
      finish();
      result.textContent = String(e);
    }
  });
  editor.oninput = () => result.replaceChildren();
  editor.onkeydown = (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
      e.preventDefault();
      run.click();
    }
  };
  bar.append(
    title,
    highlight,
    tests,
    exportResult,
    restore,
    load,
    btn("복사", async () => {
      try {
        await navigator.clipboard.writeText(combine(files, editor.value));
        toast("코드를 복사했습니다");
      } catch {
        editor.select();
      }
    }),
    btn("초기화", () => {
      finish();
      editor.value = seed(active);
      cases = [blank()];
      files = [];
      describe();
      result.replaceChildren();
    }),
    run,
  );
  box.append(bar, editor, status, result);
  host.append(box);
  change();
}
