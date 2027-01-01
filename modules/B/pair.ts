import { parse } from "../../wiki";
import type { Doc } from "../../portal";
import { btn, modal, note } from "../../blocks";

export function openPair(doc: Doc, posts: Doc[]) {
  const d = modal("문서 병합·분리", "side");
  const action = document.createElement("select");
  action.ariaLabel = "작업 종류";
  action.add(new Option("다른 문서 끝에 이 본문 복사", "merge"));
  action.add(new Option("선택한 내용을 새 문서로 분리", "split"));
  const target = document.createElement("input");
  target.placeholder = "대상 문서 제목";
  target.ariaLabel = target.placeholder;
  const body = document.createElement("textarea");
  body.value = doc.body;
  body.readOnly = true;
  body.ariaLabel = "원본 본문";
  body.rows = 10;
  const status = document.createElement("output");
  const save = btn("변경 확인", async () => {
    const name = target.value.trim(),
      split = action.value === "split";
    const dest = posts.find((p) => p.Title === name);
    const a = body.selectionStart,
      b = body.selectionEnd;
    if (
      !name ||
      name === doc.Title ||
      name.length > 100 ||
      /[<>#|\[\]\r\n]/.test(name) ||
      (split ? !!dest : !dest)
    ) {
      status.value = split
        ? "사용하지 않는 새 제목을 입력하세요."
        : "현재 문서와 다른 기존 문서의 제목을 입력하세요.";
      return;
    }
    if (split && (!body.value.slice(a, b).trim() || body.value !== doc.body)) {
      status.value = "분리할 본문을 선택하세요.";
      return;
    }
    const next = split
      ? "---\ntitle: " + name + "\n---\n" + doc.body.slice(a, b)
      : dest!.Source + "\n\n## " + doc.Title + "\n\n" + doc.body;
    const parsed = parse(next);
    if (
      parsed.title !== name ||
      !parsed.body.trim() ||
      /^#(?:redirect|넘겨주기)\s/i.test(parsed.body)
    ) {
      status.value = "대상 문서의 제목과 본문을 확인하세요.";
      return;
    }
    if (
      !confirm(
        split
          ? name + " 문서를 만들고 원문 선택 영역을 링크로 바꿀까요?"
          : name + " 끝에 본문을 추가할까요? 원본은 유지됩니다.",
      )
    )
      return;
    save.disabled = target.disabled = action.disabled = true;
    status.value = "판 확인 중…";
    try {
      const { client, currentMember } = await import("../../cloud");
      if (!currentMember()) {
        status.value = "로그인 후 다시 시도하세요.";
        return;
      }
      const { data, error } = await client
        .from("wiki_current")
        .select("title,revision,source")
        .in("title", [doc.Title, name]);
      if (error) throw error;
      const from = data.find((x) => x.title === doc.Title),
        to = data.find((x) => x.title === name);
      if (
        !from ||
        from.source !== doc.Source ||
        (split ? !!to : !to || to.source !== dest!.Source)
      ) {
        status.value = "문서가 변경되었습니다. 새로고침 후 다시 확인하세요.";
        return;
      }
      if (!d.open) return;
      const result = await client
        .rpc("publish_pair", {
          operation: split ? "split" : "merge",
          source_name: doc.Title,
          source_revision: from.revision,
          selection_start: split ? Array.from(doc.body.slice(0, a)).length : 0,
          target_name: name,
          target_revision: to?.revision ?? 0,
          selection_length: split ? Array.from(doc.body.slice(a, b)).length : 0,
        })
        .abortSignal(AbortSignal.timeout(12000));
      if (result.error) throw result.error;
      if (d.open) location.reload();
    } catch {
      status.value =
        "저장 결과를 확인할 수 없습니다. 다시 시도하기 전에 양쪽 문서 이력과 편집 권한을 확인하세요.";
    } finally {
      save.disabled = target.disabled = action.disabled = false;
    }
  });
  d.append(
    action,
    target,
    note(
      "분리하려면 아래 원문에서 구간을 선택하세요. 공개된 최신 판만 사용하며 Writer 초안은 유지됩니다.",
    ),
    body,
    save,
    status,
  );
}
