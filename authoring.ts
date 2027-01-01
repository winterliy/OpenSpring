import { changes, reconcile } from "./merge";
import { diffLines } from "diff";
import { btn, lead, modal, note, sheetRow, toast } from "./blocks";
import { empty } from "./shell";
import { parse } from "./wiki";
import { references, type Doc } from "./portal";
export function headings(text: string) {
  const body = parse(text).body,
    offset = text.length - body.length;
  return Array.from(
    body.matchAll(/^```[^\n]*\n[\s\S]*?^```|^(#{1,6}|={1,6})#?[ \t]+(.+)$/gm),
  )
    .filter((m) => m[1])
    .map((m) => ({
      at: offset + m.index!,
      depth: m[1].length,
      title: m[2].replace(/\s+#?=+$/, "").trim(),
    }));
}
export function checkpoint(key: string, value: string) {
  if (!value.trim()) return;
  const store = "os:versions:" + key;
  try {
    const previous = JSON.parse(localStorage.getItem(store) || "[]");
    if (previous[0]?.source === value) return;
    localStorage.setItem(
      store,
      JSON.stringify(
        [
          { date: new Date().toLocaleString() + " 자동", source: value },
          ...previous,
        ].slice(0, 10),
      ),
    );
  } catch {
    toast("초안 기록을 보관할 공간이 부족합니다.");
  }
}
export function workshop(
  area: HTMLTextAreaElement,
  update: () => void,
  posts: Doc[],
  key: string,
  tools: HTMLElement,
) {
  let baseline = area.value,
    last = Date.now();
  const track = () => {
    if (area.value === baseline) return;
    if (
      Date.now() - last > 60000 ||
      Math.abs(area.value.length - baseline.length) > 600
    ) {
      checkpoint(key, baseline);
      baseline = area.value;
      last = Date.now();
    }
  };
  area.addEventListener("input", track);
  const apply = (text: string, pos: number) => {
    const before = area.value;
    checkpoint(key, before);
    area.value = text;
    area.setSelectionRange(pos, pos);
    baseline = text;
    update();
    toast("초안을 수정했습니다.", () => {
      if (area.value === text) {
        area.value = before;
        baseline = before;
        update();
      }
    });
  };
  function arrange() {
    const d = modal("문단 구성", "side"),
      list = document.createElement("div");
    list.className = "sheetList";
    d.append(note("하위 문단도 함께 이동합니다."), list);
    function paint() {
      list.replaceChildren();
      const text = area.value,
        all = headings(text);
      if (!all.length) list.append(empty("제목 줄을 먼저 추가하세요."));
      all.forEach((h, i) => {
        const next = all.slice(i + 1).find((x) => x.depth <= h.depth);
        const prev = all
          .slice(0, i)
          .reverse()
          .find((x) => x.depth <= h.depth);
        const end = next?.at ?? text.length;
        const row = document.createElement("div");
        row.draggable = true;
        row.ondragstart = (event) =>
          event.dataTransfer?.setData("application/x-section", String(i));
        row.ondragover = (event) => event.preventDefault();
        row.ondrop = (event) => {
          event.preventDefault();
          const raw = event.dataTransfer?.getData("application/x-section");
          if (!raw || area.value !== text) return;
          const j = Number(raw),
            src = all[j];
          if (
            !src ||
            i === j ||
            src.depth !== h.depth ||
            all
              .slice(Math.min(i, j), Math.max(i, j))
              .some((x) => x.depth < h.depth)
          )
            return;
          const stop =
            all.slice(j + 1).find((x) => x.depth <= src.depth)?.at ??
            text.length;
          const segment = text.slice(src.at, stop).replace(/\n?$/, "\n");
          const idx = j > i ? h.at : end - (stop - src.at);
          const rest = text.slice(0, src.at) + text.slice(stop);
          apply(
            rest.slice(0, idx).replace(/([^\n])$/, "$1\n") +
              segment +
              rest.slice(idx),
            idx,
          );
          paint();
        };
        row.className = "sectionRow";
        row.style.paddingLeft = (h.depth - 1) * 14 + "px";
        const title = btn(h.title, () => {
          d.close();
          area.focus();
          area.setSelectionRange(h.at, end);
        });
        const move = (a: number, b: number, c: number) => {
          const left = text.slice(a, b),
            right = text.slice(b, c);
          apply(
            text.slice(0, a) +
              right +
              (right.endsWith("\n") ? "" : "\n") +
              left +
              text.slice(c),
            a,
          );
          paint();
        };
        const up = btn("↑", () => {
          if (prev) move(prev.at, h.at, end);
        });
        up.disabled = prev?.depth !== h.depth;
        up.title = "위로 이동";
        const down = btn("↓", () =>
          move(
            h.at,
            end,
            all.find((x) => x.at > end && x.depth <= h.depth)?.at ??
              text.length,
          ),
        );
        down.disabled = next?.depth !== h.depth;
        down.title = "아래로 이동";
        row.append(
          title,
          up,
          down,
          btn("이름 변경", () => {
            const name = prompt("문단 제목", h.title)?.trim();
            if (!name || /[\r\n]/.test(name)) return;
            const e = text.indexOf("\n", h.at);
            const old = text.slice(h.at, e < 0 ? undefined : e);
            const marks = old.slice(0, h.depth);
            const wrapped =
              old[h.depth] === "#" && marks.startsWith("=") ? "#" : "";
            apply(
              text.slice(0, h.at) +
                marks +
                wrapped +
                " " +
                name +
                (marks.startsWith("=") ? " " + wrapped + marks : "") +
                text.slice(h.at + old.length),
              h.at,
            );
            paint();
          }),
        );
        list.append(row);
      });
    }
    paint();
  }
  function review() {
    const d = modal("게시 전 검사", "side"),
      text = area.value,
      p = parse(text);
    const issues: { msg: string; at: number }[] = [];
    const warn = (msg: string, at = 0) =>
      issues.push({ msg, at: Math.max(0, at) });
    if (!p.title) warn("문서 제목 누락");
    if (!p.cats.length) warn("분류가 없습니다.");
    if (!p.desc) warn("문서 소개가 없습니다.");
    if (new TextEncoder().encode(text).length > 150000)
      warn("문서 크기 150 KB 초과");
    const known = new Set(posts.flatMap((x) => [x.Title, ...x.aliases]));
    for (const link of new Set(references(p)))
      if (!known.has(link) && p.title !== link)
        warn("없는 문서 · " + link, text.indexOf(link));
    if ((p.body.match(/^```/gm) || []).length % 2)
      warn("닫히지 않은 코드 블록", text.lastIndexOf("```"));
    let depth = 0;
    const seen = new Set<string>();
    for (const h of headings(text)) {
      if (depth && h.depth > depth + 1)
        warn("문단 단계 건너뜀 · " + h.title, h.at);
      if (seen.has(h.title)) warn("중복 문단 · " + h.title, h.at);
      seen.add(h.title);
      depth = h.depth;
    }
    d.append(
      note(
        "검사 결과 " +
          issues.length +
          "건 · " +
          headings(text).length +
          "개 문단",
      ),
    );
    const list = document.createElement("div");
    list.className = "sheetList";
    d.append(list);
    if (!issues.length) list.append(empty("고칠 부분이 없습니다."));
    for (const { msg, at } of issues.slice(0, 100)) {
      list.append(
        btn(text.slice(0, at).split("\n").length + "행 · " + msg, () => {
          d.close();
          area.focus();
          area.setSelectionRange(at, at);
        }),
      );
    }
  }
  let current: { id: string; rev: number; body: string } | undefined;
  async function notebooks() {
    const { client, currentMember, account } = await import("./cloud");
    if (!currentMember()) {
      account();
      return;
    }
    const d = modal("클라우드 초안", "side"),
      list = document.createElement("div"),
      out = document.createElement("p");
    const field = document.createElement("label"),
      actions = document.createElement("div"),
      alias = document.createElement("input");
    list.className = "sheetList";
    out.className = "sheetStatus";
    out.setAttribute("role", "status");
    field.className = "sheetField";
    alias.placeholder = "편집자 별칭 최대 12명 · 쉼표로 구분";
    field.append("함께 편집할 회원 (선택)", alias);
    const call = async (
      action: string,
      params: Record<string, unknown> = {},
    ) => {
      const { data, error } = await client.rpc("notebook", {
        action,
        ...params,
      });
      if (error) {
        out.textContent = error.message.includes("CONFLICT")
          ? "새 버전이 있거나 접근 권한이 변경되었습니다. 비교 후 다시 불러오세요."
          : "저장소 요청 실패 · 별칭과 한도(30개, 각 200 KB)를 확인하세요.";
        return;
      }
      return data;
    };
    async function refresh() {
      const rows = await call("list");
      if (!rows) return;
      list.replaceChildren();
      for (const row of rows) {
        const entry = sheetRow(
            row.label,
            "v" +
              row.rev +
              " · " +
              (row.mine ? row.guest || "개인" : "공유받음"),
          ),
          wrap = entry.lastElementChild!;
        wrap.append(
          btn("비교 및 열기", async () => {
            const data = await call("read", { book: row.id });
            if (!data) return;
            const preview = modal("현재 초안과 비교", "side");
            const pre = document.createElement("pre");
            pre.className = "sheetCode";
            const before = area.value;
            const changes = diffLines(before, data.body, { timeout: 200 });
            if (!changes) pre.textContent = data.body;
            else
              for (const part of changes) {
                const el = document.createElement(
                  part.added ? "ins" : part.removed ? "del" : "span",
                );
                el.className = part.added
                  ? "added"
                  : part.removed
                    ? "removed"
                    : "";
                el.textContent = part.value;
                pre.append(el);
              }
            preview.append(
              note("초록은 불러오면 추가되고, 빨강은 사라지는 내용입니다."),
              lead(
                btn("Writer로 불러오기", () => {
                  if (area.value !== before) {
                    toast("현재 초안이 변경되었습니다. 다시 비교하세요.");
                    return;
                  }
                  apply(data.body, 0);
                  current = data;
                  preview.close();
                  d.close();
                }),
              ),
              pre,
            );
          }),
        );
        if (row.id === current?.id)
          wrap.append(
            btn("현재 내용 저장", async () => {
              if (!current || current.id !== row.id) return;
              const base = current,
                mine = area.value;
              try {
                for (let i = 0; i < 3; i++) {
                  const latest = await call("read", { book: row.id });
                  if (!latest) return;
                  const body = await reconcile(base.body, mine, latest.body);
                  if (
                    body === null ||
                    !d.open ||
                    area.value !== mine ||
                    current !== base
                  )
                    return;
                  const edits = changes(latest.body, body);
                  const { data, error } = edits.length
                    ? await client.rpc("save_changes", {
                        book_id: row.id,
                        expected: latest.rev,
                        edits,
                      })
                    : { data: latest, error: null };
                  if (error?.message.includes("CONFLICT")) continue;
                  if (error || !data) {
                    out.textContent = "저장 실패 · 크기와 권한을 확인하세요.";
                    return;
                  }
                  if (current !== base) return;
                  current = data;
                  if (area.isConnected && area.value === mine && body !== mine)
                    apply(body, 0);
                  out.textContent =
                    "v" + data.rev + " · 변경 구간 " + edits.length + "개 반영";
                  await refresh();
                  return;
                }
                out.textContent =
                  "동시에 여러 편집이 있었습니다. 다시 저장하세요.";
              } catch {
                out.textContent = "변경 범위 또는 연결을 확인하세요.";
              }
            }),
          );
        if (row.mine)
          for (const action of row.guest ? ["revoke", "delete"] : ["delete"]) {
            const label = action === "delete" ? "영구 삭제" : "공유 해제";
            const remove = btn(label, async () => {
              if (!confirm(row.label + " · " + label + "할까요?")) return;
              const result = await call(action, {
                book: row.id,
                version: row.rev,
              });
              if (result) {
                if (current?.id === row.id)
                  current = action === "delete" ? undefined : result;
                await refresh();
              }
            });
            if (action === "delete") lead(remove, "erase");
            wrap.append(remove);
          }
        list.append(entry);
      }
      if (!rows.length) list.append(empty("저장한 초안이 없습니다."));
    }
    d.append(
      note(
        "처음엔 전체를 저장하고 이후 변경된 줄만 병합합니다. 초대된 편집자도 읽고 수정할 수 있습니다. 공개 게시와 별도로 관리합니다.",
      ),
      field,
      actions,
      out,
      list,
    );
    actions.className = "sheetActions";
    actions.append(
      lead(
        btn("새 사본 저장", async () => {
          const guest = [
            ...new Set(
              alias.value
                .split(",")
                .map((x) => x.trim())
                .filter(Boolean),
            ),
          ].join(",");
          if (
            guest &&
            !confirm(guest + "에게 초안 전체의 읽기·쓰기 권한을 줄까요?")
          )
            return;
          const saved = await call("create", {
            heading: parse(area.value).title || "새 초안",
            content: area.value,
            collaborator: guest || null,
          });
          if (saved) {
            current = saved;
            alias.value = "";
            out.textContent = "저장했습니다.";
            await refresh();
          }
        }),
      ),
      btn("새로고침", refresh),
    );
    await refresh();
  }
  tools.append(
    btn("클라우드 초안", notebooks),
    btn("시각 편집", async () => {
      (await import("./studio-tools")).visual(area, apply);
    }),
    btn("병합·분리", async () => {
      (await import("./studio-tools")).combine(area, posts, apply);
    }),
    btn("PPTX", async () => {
      (await import("./studio-tools")).slides(area, apply);
    }),
    btn("그리기", async () => {
      (await import("./studio-tools")).sketch((text) =>
        apply(
          area.value.slice(0, area.selectionStart) +
            text +
            area.value.slice(area.selectionEnd),
          area.selectionStart + text.length,
        ),
      );
    }),
    btn("웹 플레이그라운드", async () => {
      (await import("./playground")).playground((text) =>
        apply(
          area.value.slice(0, area.selectionStart) +
            text +
            area.value.slice(area.selectionEnd),
          area.selectionStart + text.length,
        ),
      );
    }),
    btn("문단 구성", arrange),
    btn("게시 전 검사", review),
    btn("초안 내보내기", () => {
      const link = document.createElement("a");
      link.download = (parse(area.value).title || "draft") + ".md";
      link.href = URL.createObjectURL(
        new Blob([parse(area.value).body], { type: "text/markdown" }),
      );
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 2000);
    }),
  );
}
