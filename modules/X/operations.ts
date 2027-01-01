import type { SupabaseClient } from "@supabase/supabase-js";

type Group = {
  name: string;
  members: string[];
  pages: string[];
  version: number;
};
type Alert = {
  title: string;
  revision: number;
  previous: number;
  reason: string;
  author: string;
  edited_at: string;
};
export function lines(raw: string) {
  return Array.from(
    new Set(
      raw
        .split(/\r?\n/)
        .map((x) => x.trim())
        .filter(Boolean),
    ),
  );
}
function button(text: string, run: () => void) {
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = text;
  b.onclick = run;
  return b;
}
export function operations(
  panel: HTMLElement,
  client: SupabaseClient,
  groups: boolean,
) {
  const root = document.createElement("section");
  root.className = "reportDesk";
  const status = document.createElement("p");
  status.setAttribute("role", "status");
  const body = document.createElement("div");
  body.className = "reportDesk";
  let busy = false;
  async function run(
    args: Record<string, unknown>,
    receive: (data: any) => void,
  ) {
    if (busy || !root.isConnected) return;
    busy = true;
    status.textContent = "확인 중…";
    root.inert = true;
    try {
      const { data, error } = await client
        .rpc(groups ? "wiki_groups" : "wiki_damage", args)
        .abortSignal(AbortSignal.timeout(12000));
      if (!root.isConnected) return;
      if (error) throw error;
      status.textContent = "";
      receive(data);
    } catch {
      status.textContent =
        "처리하지 못했습니다. 권한과 입력값을 확인하고 새로고침 후 다시 시도하세요.";
    } finally {
      busy = false;
      root.inert = false;
    }
  }
  function edit(row?: Group) {
    const f = document.createElement("form");
    f.innerHTML =
      '<label>그룹명<input required maxlength="40"></label><label>회원 필명 · 줄마다 하나<textarea required></textarea></label><label>적용할 문서 제목 · 줄마다 하나<textarea></textarea></label><button type="submit">저장</button>';
    const name = f.querySelector("input")!;
    const [members, pages] = f.querySelectorAll("textarea");
    if (row) {
      name.value = row.name;
      name.readOnly = true;
      members.value = row.members.join("\n");
      pages.value = row.pages.join("\n");
      f.append(
        button("그룹 삭제", () => {
          if (
            confirm(
              row.name +
                " 그룹을 삭제하면 문서의 그룹 제한이 풀릴 수 있습니다. 삭제할까요?",
            )
          )
            void run(
              { op: "delete", group_name: row.name, expected: row.version },
              paintGroups,
            );
        }),
      );
    }
    f.onsubmit = (e) => {
      e.preventDefault();
      const m = lines(members.value),
        p = lines(pages.value);
      if (!name.value.trim() || !m.length || m.length > 100 || p.length > 100) {
        status.textContent =
          "그룹명과 필명 1~100개를 입력하세요. 문서는 최대 100개입니다.";
        return;
      }
      void run(
        {
          op: "save",
          group_name: name.value.trim(),
          members: m,
          pages: p,
          expected: row?.version ?? 0,
        },
        paintGroups,
      );
    };
    body.replaceChildren(f);
  }
  let rows: Group[] = [];
  function paintGroups(next: Group[]) {
    rows = next;
    body.replaceChildren(button("그룹 만들기", () => edit()));
    for (const row of rows)
      body.append(
        button(
          row.name +
            " · 회원 " +
            row.members.length +
            "명 · 문서 " +
            row.pages.length +
            "개",
          () => edit(row),
        ),
      );
  }
  function alerts(items: Alert[]) {
    body.replaceChildren();
    if (!items.length)
      status.textContent = "최근 검사 범위에 의심 편집이 없습니다.";
    for (const row of items) {
      const card = document.createElement("article"),
        link = document.createElement("a"),
        info = document.createElement("p");
      link.href = "#history/" + encodeURIComponent(row.title);
      link.textContent = row.title + " · 이력 비교";
      info.textContent =
        "r" +
        row.revision +
        " · " +
        row.author +
        " · " +
        new Date(row.edited_at).toLocaleString("ko-KR") +
        "\n" +
        row.reason;
      card.append(
        link,
        info,
        button("r" + row.previous + " 복구", () => {
          if (
            !confirm(
              row.title +
                " 문서에서 r" +
                row.previous +
                " 내용을 새 판으로 저장할까요?",
            )
          )
            return;
          void run(
            {
              op: "rollback",
              item: row.title,
              expected: row.revision,
              restore: row.previous,
            },
            (result) => {
              card.remove();
              status.textContent =
                result.title +
                " · r" +
                result.revision +
                " 복구 완료. 관리 이력에서 확인하세요.";
            },
          );
        }),
      );
      body.append(card);
    }
  }
  function load() {
    if (groups) void run({ op: "list" }, paintGroups);
    else void run({ op: "scan" }, alerts);
  }
  const note = document.createElement("p");
  note.textContent = groups
    ? "지정된 그룹 중 하나에 속해야 합니다. 기존 문서별 편집 제한도 적용됩니다."
    : "자동 판정은 참고용입니다. 이력을 비교하고 정상 편집인지 확인하세요.";
  root.append(note, button("새로고침", load), status, body);
  if (groups) root.append(button("그룹 목록으로", () => paintGroups(rows)));
  panel.append(root);
  load();
}
