import { version } from "./sdk.mjs";
import { createCompatibleClient } from "./example.mjs";
import { explain, messages } from "./errors";
import source from "./sdk.mjs?raw";

let live: ReturnType<typeof createCompatibleClient> | undefined;

// MAIN supplies its existing project settings once. No credentials from visitors.
export function configurePublicWiki(baseUrl: string, publicKey: string) {
  live = createCompatibleClient({ baseUrl, publicKey });
}

export function mount(
  host: HTMLElement,
  ctx: { mode: string; query: string; userId: string | null },
): void | (() => void) {
  if (ctx.mode !== "developers") return;
  const root = document.createElement("section");
  function add<K extends keyof HTMLElementTagNameMap>(
    tag: K,
    text: string,
    parent: HTMLElement = root,
  ) {
    const node = document.createElement(tag);
    node.textContent = text;
    parent.append(node);
    return node;
  }
  add("h2", "공개 문서 API · SDK " + version);
  add(
    "p",
    "공개 문서만 읽습니다. 목록은 제목순으로 최대 50건, 본문은 제목으로 한 건씩 조회합니다. SDK 객체당 60초에 60회까지 요청하며 동시에 들어온 같은 요청은 합칩니다.",
  );
  const link = add("a", "SDK 내려받기");
  const file = URL.createObjectURL(
    new Blob([source], { type: "text/javascript" }),
  );
  link.href = file;
  link.download = "sdk.mjs";
  add(
    "p",
    "다운로드한 모듈과 같은 폴더에서 HTTPS 프로젝트 주소와 공개용 키로 실행하세요. 관리자 키를 사용하지 마세요.",
  );
  const code = add(
    "pre",
    `import { createClient } from "./sdk.mjs";
const wiki = createClient({ baseUrl, publicKey });
const rows = await wiki.list({ limit: 5, offset: 0 });
if (rows.length) console.log(await wiki.get(rows[0].title));`,
  );
  code.style.whiteSpace = "pre-wrap";
  code.style.overflowWrap = "anywhere";
  const client =
    live ??
    createCompatibleClient({
      baseUrl: "https://example.invalid",
      fetch: async (url: string) => {
        const query = new URL(url).searchParams;
        const title = "문서 예제";
        const row = { title, revision: 1, edited_at: "2027-01-01T00:00:00Z" };
        return Response.json(
          query.has("title")
            ? query.get("title") === "eq." + title
              ? [{ ...row, source: "예제 문서 본문입니다." }]
              : []
            : [row],
        );
      },
    });
  add(
    "p",
    live
      ? "실제 공개 문서를 조회합니다."
      : "연결 설정이 없어 로컬 예제만 실행합니다. 제목에 ‘문서 예제’를 입력해 보세요.",
  );
  const form = add("form", "");
  const field = add("input", "", form);
  field.setAttribute("aria-label", "정확한 문서 제목");
  field.placeholder = "비워 두면 목록 5건 조회";
  const submit = add("button", "조회", form);
  submit.type = "submit";
  const output = add("pre", "");
  output.setAttribute("role", "status");
  output.style.cssText =
    "overflow:auto;max-height:18rem;white-space:pre-wrap;overflow-wrap:anywhere";
  const guide = add("details", "");
  add("summary", "호환 버전과 오류 안내", guide);
  add(
    "p",
    "이 예제는 안정판 1.x용입니다. 제목이 없으면 null을 반환합니다. 8초가 지나면 요청을 중단합니다.",
    guide,
  );
  for (const [key, value] of Object.entries(messages))
    add("p", key + " · " + value, guide);
  let disposed = false;
  form.onsubmit = async (event) => {
    event.preventDefault();
    if (submit.disabled) return;
    submit.disabled = true;
    output.textContent = "조회 중…";
    try {
      const title = field.value.trim();
      const data = title
        ? await client.get(title)
        : await client.list({ limit: 5 });
      if (!disposed) output.textContent = JSON.stringify(data, null, 2);
    } catch (error) {
      if (!disposed) output.textContent = explain(error);
    } finally {
      submit.disabled = false;
    }
  };
  host.append(root);
  return () => {
    disposed = true;
    form.onsubmit = null;
    URL.revokeObjectURL(file);
    root.remove();
  };
}
