import type { SupabaseClient, User } from "@supabase/supabase-js";

type Source = [string, string, string, string[]];
const personal: Source[] = [
  ["personal_items", "owner", "id,kind,title,body,day,created_at", ["id"]],
  ["space_members", "member", "space_id", ["space_id"]],
];
const authored: Source[] = [
  ["public_profiles", "alias", "alias,nickname,bio,picture", ["alias"]],
  [
    "community_spaces",
    "creator",
    "id,kind,title,description,created_at",
    ["id"],
  ],
  [
    "wiki_revisions",
    "author",
    "title,revision,source,summary,edited_at",
    ["title", "revision"],
  ],
  [
    "wiki_posts",
    "author",
    "id,parent,category,subject,body,closed,created_at",
    ["id"],
  ],
  [
    "portal_entries",
    "author",
    "id,kind,title,body,resource,created_at,updated_at",
    ["id"],
  ],
  ["portal_letters", "sender", "id,channel,subject,body,created_at", ["id"]],
];

export function mountExport(
  host: HTMLElement,
  client: SupabaseClient,
  user: User,
) {
  const button = document.createElement("button");
  const status = document.createElement("p");
  const note = document.createElement("p");
  button.type = "button";
  button.textContent = "내 활동 자료 다운로드";
  note.textContent =
    "개인 보관함, 가입 공간, 프로필, 운영 공간, 직접 편집한 판과 작성한 글·보낸 메시지를 JSON으로 저장합니다. 받은 메시지, 첨부 원본, 공동 초안과 기기 기록은 제외됩니다.";
  status.setAttribute("role", "status");
  host.append(note, button, status);
  button.onclick = async () => {
    if (
      button.disabled ||
      !host.isConnected ||
      !confirm(
        "파일에 개인 메모와 보낸 메시지가 포함됩니다. 이 기기에 저장할까요?",
      )
    )
      return;
    button.disabled = true;
    const controller = new AbortController();
    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT" || session?.user.id !== user.id)
        controller.abort();
    });
    const check = () => {
      if (!host.isConnected || controller.signal.aborted) throw Error();
    };
    try {
      status.textContent = "로그인 계정을 확인하고 있습니다.";
      const current = await client.auth.getUser();
      if (current.error || current.data.user?.id !== user.id) throw Error();
      check();
      const { data: alias, error } = await client.rpc("member_alias");
      if (error) throw error;
      const out: Record<string, unknown[]> = {};
      const tables = alias ? personal.concat(authored) : personal;
      for (const [table, column, fields, sort] of tables) {
        const owner =
          column === "owner" || column === "member" ? user.id : alias;
        const rows: unknown[] = [];
        let total: number | null = null;
        do {
          check();
          const q = client
            .from(table)
            .select(fields, rows.length ? {} : { count: "exact" })
            .eq(column, owner);
          for (const key of sort) q.order(key);
          const page = await q
            .range(rows.length, rows.length + 99)
            .abortSignal(controller.signal);
          if (page.error || !page.data) throw Error();
          if (total === null) total = page.count;
          if (total === null || (!page.data.length && rows.length < total))
            throw Error();
          rows.push(...page.data);
          if (rows.length > total) throw Error();
        } while (rows.length < total);
        out[table] = rows;
        status.textContent =
          Object.keys(out).length + " / " + tables.length + "개 항목 준비";
      }
      check();
      const file = new Blob(
        [JSON.stringify({ exportedAt: new Date(), alias, data: out })],
        { type: "application/json" },
      );
      const link = document.createElement("a");
      link.href = URL.createObjectURL(file);
      link.download = "openspring-activity.json";
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 30000);
      status.textContent =
        "다운로드를 요청했습니다. 공용 기기에서는 사용 후 파일을 삭제하세요.";
    } catch {
      status.textContent =
        "전체 자료를 가져오지 못해 저장하지 않았습니다. 로그인과 연결을 확인하고 다시 시도하세요.";
    } finally {
      subscription.unsubscribe();
      button.disabled = false;
    }
  };
}
