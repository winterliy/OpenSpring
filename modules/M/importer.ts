import { csvTable } from "./csv";
import { btn, modal } from "../../blocks";
import { parse } from "../../wiki";
import { noteDraft, type Doc } from "./knowledge";
export function importNotes(posts: Doc[], showDrafts: () => void) {
  const d = modal("노트 일괄 가져오기", "side"),
    output = document.createElement("output"),
    input = document.createElement("input");
  input.type = "file";
  input.multiple = true;
  input.accept = ".md,.markdown,.ispr,.csv,.txt";
  function pick(folder: boolean) {
    input.value = "";
    input.webkitdirectory = folder;
    input.click();
  }
  const folder = btn("폴더 선택", () => pick(true)),
    files = btn("파일 선택", () => pick(false));
  const view = btn("초안 보기", () => {
    d.close();
    showDrafts();
  });
  view.hidden = true;
  const label = document.createElement("label"),
    table = document.createElement("input");
  table.type = "checkbox";
  label.append(table, " CSV를 Markdown 표로 변환 (첫 행은 열 제목)");
  d.append(
    "Obsidian·Notion의 Markdown과 CSV를 로컬 초안으로 저장합니다. CSV는 기본적으로 원문 코드로 보존합니다. 기존 문서·별칭·초안과 중복되는 제목은 건너뜁니다.",
    label,
    folder,
    files,
    output,
    view,
  );
  input.onchange = async () => {
    const selected = Array.from(input.files || []).filter((f) =>
      /\.(md|markdown|ispr|csv|txt)$/i.test(f.name),
    );
    if (
      !selected.length ||
      selected.length > 500 ||
      selected.reduce((n, f) => n + f.size, 0) > 5000000
    ) {
      output.value = "파일 1~500개, 합계 5 MB 이하를 선택하세요.";
      return;
    }
    table.disabled = folder.disabled = files.disabled = true;
    const names = new Set(
      [
        ...posts.flatMap((p) => [p.Title, ...p.aliases]),
        ...Object.keys(localStorage)
          .filter((k) => k.startsWith("draft:"))
          .map((k) => k.slice(6)),
      ].map((k) => k.normalize("NFC")),
    );
    const errors: string[] = [];
    let count = 0;
    try {
      for (const f of selected) {
        if (f.size > 150000) continue;
        const raw = await f.text();
        if (!d.open) break;
        let path = f.webkitRelativePath || f.name;
        let content = raw;
        if (table.checked && /\.csv$/i.test(path)) {
          try {
            content = csvTable(raw);
            if (new TextEncoder().encode(content).length > 150000)
              throw Error("변환 결과가 150 KB를 넘습니다.");
            path = path.replace(/\.csv$/i, ".md");
          } catch (error) {
            if (errors.length < 3)
              errors.push(
                f.name +
                  " · " +
                  (error instanceof Error ? error.message : "표 변환 오류"),
              );
            continue;
          }
        }
        const note = noteDraft(path, content, parse, names);
        if (!note || localStorage.getItem("draft:" + note.name) !== null)
          continue;
        localStorage.setItem("draft:" + note.name, note.draft);
        names.add(note.name);
        count++;
      }
      output.value =
        count +
        "개 추가 · " +
        (selected.length - count) +
        "개 제외 (중복·형식·150 KB 제한)" +
        (errors.length ? " · " + errors.join(" / ") : "");
    } catch {
      output.value =
        count + "개 저장 후 중단했습니다. 파일과 저장 공간을 확인하세요.";
    } finally {
      table.disabled = folder.disabled = files.disabled = false;
      view.hidden = !count;
    }
  };
}
