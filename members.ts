import { recipes } from "./modules/N/recipes";
import { sharing } from "./modules/N/sharing";
import { reviewPanel, saveChanged } from "./modules/N/reviews";
import { btn, modal, toast } from "./blocks";
import { client, currentMember, account } from "./cloud";
import { url } from "./wiki";

export async function documents(titles: string[]) {
  const d = modal("문서 운영", "side");
  const { data, error } = await client.rpc("page_manage", { task: "status" });
  if (error) {
    d.append("관리자 로그인을 확인하세요.");
    return;
  }
  const page = document.createElement("select"),
    field = document.createElement("input");
  page.setAttribute("aria-label", "관리 문서");
  for (const t of titles) page.add(new Option(t, t));
  field.placeholder = "허용할 회원 필명 · 쉼표로 구분";
  const show = () => (field.value = (data.rules[page.value] || []).join(", "));
  page.onchange = show;
  show();
  const msg = document.createElement("output");
  async function act(
    task: string,
    label: string,
    name = page.value,
    argument = "",
  ) {
    if (!name || !confirm(name + " · " + label + "할까요?")) return;
    const res = await client.rpc("page_manage", {
      task,
      page_name: name,
      argument,
    });
    if (res.error) {
      msg.value = res.error.message.includes("BAD_ALIAS")
        ? "등록된 회원 필명을 확인하세요."
        : "변경 실패 · 제목 중복, 권한, 최근 편집 시간을 확인하세요.";
      return;
    }
    location.reload();
  }
  const stats = document.createElement("p");
  stats.textContent =
    "공개 문서 " +
    data.pages +
    "개 · 편집 " +
    data.edits +
    "회 · 최근 7일 " +
    data.week +
    "회 · 기여자 " +
    data.contributors +
    "명 · 포털 글 " +
    data.posts +
    "개 · 이력 " +
    (data.bytes / 1048576).toFixed(2) +
    " MB";
  d.append(
    stats,
    page,
    btn("이동", () => {
      const name = prompt("새 제목 · 원래 제목은 넘겨주기로 남습니다.")?.trim();
      if (name) void act("move", name + " 문서로 이동", page.value, name);
    }),
    btn("휴지통으로", () => act("trash", "공개 목록에서 제외하고 이력은 보존")),
    document.createElement("hr"),
    "편집 허용 목록 · 비우면 기존 정책을 따릅니다. 문서 잠금이 우선합니다.",
    field,
    btn("편집 권한 저장", () =>
      act("acl", "편집 권한 변경", page.value, field.value.trim()),
    ),
    msg,
    document.createElement("hr"),
    "휴지통 " + data.trash.length + "개",
  );
  for (const title of data.trash)
    d.append(btn(title + " 복구", () => act("restore", "복구", title)));
}
export async function publicProfile(host: HTMLElement, alias: string) {
  const [p, r] = await Promise.all([
    client
      .from("public_profiles")
      .select("nickname,bio,picture")
      .eq("alias", alias)
      .maybeSingle(),
    client
      .from("wiki_revisions")
      .select("title,revision,summary,edited_at", { count: "exact" })
      .eq("author", alias)
      .order("edited_at", { ascending: false })
      .limit(100),
  ]);
  if (!host.isConnected) return;
  host.replaceChildren();
  const h = document.createElement("h1");
  h.textContent = p.data?.nickname || alias;
  if (p.data?.picture) {
    const img = new Image(96, 96);
    img.alt = "프로필 사진";
    img.src = p.data.picture;
    host.append(img);
  }
  host.append(
    h,
    [alias, p.data?.bio].filter(Boolean).join(" · "),
    document.createElement("hr"),
    "편집 " + (r.count || 0) + "회 · 최근 100건",
  );
  for (const x of r.data || []) {
    const row = document.createElement("p"),
      link = document.createElement("a");
    link.href = "#history/" + url(x.title);
    link.textContent = x.title + " r" + x.revision;
    row.append(link, " · " + x.summary + " · " + x.edited_at.slice(0, 10));
    host.append(row);
  }
}
export async function editProfile() {
  const { data: alias } = await client.rpc("portal_identity");
  if (!alias) {
    toast("로그인이 필요합니다.");
    return;
  }
  const { data } = await client
    .from("public_profiles")
    .select("nickname,bio,picture")
    .eq("alias", alias)
    .maybeSingle();
  const d = modal("공개 프로필", "side");
  const n = document.createElement("input"),
    bio = document.createElement("textarea"),
    file = document.createElement("input"),
    img = new Image(96, 96);
  n.placeholder = "닉네임";
  n.maxLength = 32;
  n.value = data?.nickname || alias;
  bio.maxLength = 400;
  bio.placeholder = "자기소개";
  bio.value = data?.bio || "";
  file.type = "file";
  file.accept = "image/jpeg,image/png,image/webp";
  let picture = data?.picture || "";
  img.hidden = !picture;
  if (picture) img.src = picture;
  file.onchange = async () => {
    const f = file.files?.[0];
    if (!f || f.size > 5000000) {
      toast("5 MB 이하 사진을 선택하세요.");
      return;
    }
    try {
      const b = await createImageBitmap(f),
        c = document.createElement("canvas");
      c.width = c.height = 160;
      const side = Math.min(b.width, b.height);
      c.getContext("2d")!.drawImage(
        b,
        (b.width - side) / 2,
        (b.height - side) / 2,
        side,
        side,
        0,
        0,
        160,
        160,
      );
      b.close();
      picture = c.toDataURL("image/jpeg", 0.82);
      img.src = picture;
      img.hidden = false;
    } catch {
      toast("사진을 읽지 못했습니다.");
    }
  };
  d.append(
    "닉네임과 사진, 소개는 공개됩니다. 기존 회원 필명은 유지됩니다.",
    img,
    file,
    btn("사진 제거", () => {
      picture = "";
      img.hidden = true;
    }),
    n,
    bio,
    btn("프로필 공개 저장", async () => {
      if (!n.value.trim()) return;
      const { error } = await client.rpc("member_settings", {
        task: "profile",
        data: { nickname: n.value.trim(), bio: bio.value, picture },
      });
      if (error) {
        toast("저장 실패");
        return;
      }
      d.close();
      location.hash = "member/" + url(alias);
    }),
  );
}
function publicReviews(owner: string) {
  const panel = document.createElement("details");
  const summary = document.createElement("summary");
  summary.textContent = "내 공개 문장 검토와 편집 요청";
  const list = document.createElement("div");
  const status = document.createElement("output");
  const refresh = btn("새로고침", () => void load(0));
  const more = btn("더 보기", () => void load(list.childElementCount));
  more.hidden = true;
  panel.append(summary, refresh, status, list, more);
  let alias: string | undefined;
  let loaded = false;
  const active = () => panel.isConnected && currentMember()?.id === owner;
  async function load(offset: number) {
    if (refresh.disabled || !active()) return;
    refresh.disabled = more.disabled = true;
    status.value = "조회 중…";
    try {
      if (!alias) {
        const identity = await client.rpc("portal_identity");
        if (identity.error || !identity.data) throw Error();
        alias = identity.data;
      }
      if (!active()) return;
      const { data, error } = await client
        .from("wiki_posts")
        .select("id,subject,closed,created_at")
        .eq("author", alias)
        .is("parent", null)
        .or(
          "category.eq.requests,and(category.eq.talk,subject.like.*] 문장 검토)",
        )
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .range(offset, offset + 20);
      if (!active()) return;
      if (error || !data) throw Error();
      if (!offset) list.replaceChildren();
      for (const row of data.slice(0, 20)) {
        const line = document.createElement("p");
        const link = document.createElement("a");
        link.href = "#thread/" + url(row.id);
        link.textContent = row.subject;
        line.append(
          row.created_at.slice(0, 10),
          row.closed ? " · 종료 · " : " · 진행 중 · ",
          link,
        );
        list.append(line);
      }
      more.hidden = data.length <= 20;
      loaded = true;
      status.value = list.childElementCount
        ? ""
        : "공개한 검토나 편집 요청이 없습니다.";
    } catch {
      status.value = "조회 실패 · 다시 시도하세요.";
    } finally {
      refresh.disabled = more.disabled = false;
    }
  }
  panel.ontoggle = () => {
    if (panel.open && !loaded) void load(0);
  };
  return panel;
}

let activeSync: HTMLDialogElement | undefined;
export async function sync() {
  const owner = currentMember()?.id;
  if (!owner) return account();
  if (activeSync?.open) return;
  const d = modal("작업공간 동기화", "side");
  activeSync = d;
  d.addEventListener(
    "close",
    () => {
      if (activeSync === d) activeSync = undefined;
    },
    { once: true },
  );
  d.append(
    recipes(),
    sharing(async (params) => {
      if (!d.open || currentMember()?.id !== owner) throw Error();
      const response = await client.rpc("notebook", params);
      if (!d.open || currentMember()?.id !== owner) throw Error();
      return response;
    }),
    publicReviews(owner),
  );
  const { data, error } = await client.rpc("member_settings", { task: "read" });
  if (!d.open || currentMember()?.id !== owner) {
    d.close();
    return;
  }
  if (error) {
    d.append("계정 상태를 확인하세요.");
    return;
  }
  const allowed = (k: string) =>
    ["stars", "springWatch"].includes(k) ||
    /^(draft:|base:draft:|os:meta:|osNotes:|os:board:)/.test(k);
  let saving = false;
  const keys = Object.keys(localStorage).filter(allowed);
  const remote = Object.entries(data.data || {})
    .sort(
      ([a], [b]) =>
        Number(a.startsWith("base:")) - Number(b.startsWith("base:")),
    )
    .filter(([k, v]) => allowed(k) && typeof v === "string");
  d.append(
    "이 기기의 초안·속성·즐겨찾기·의견 " +
      keys.length +
      "건 · 계정 사본 " +
      remote.length +
      "건 (v" +
      data.version +
      "). 공유 기기라면 다른 사람의 초안이 없는지 확인하세요. 최대 500 KB.",
    reviewPanel(keys),
    btn("계정 사본 덮어쓰기", async () => {
      if (saving || currentMember()?.id !== owner) return;
      if (!confirm("이 기기의 기록으로 계정 사본 전체를 교체할까요?")) return;
      saving = true;
      try {
        const local: Record<string, string> = {};
        for (const k of Object.keys(localStorage).filter(allowed)) {
          const value = localStorage.getItem(k);
          if (value !== null) local[k] = value;
        }
        const result = await saveChanged(local, data.data || {}, () =>
          client.rpc("member_settings", {
            task: "save",
            expected: data.version,
            data: local,
          }),
        );
        if (result === "failed")
          return toast("다른 기기에서 변경됐거나 용량을 초과했습니다.");
        d.close();
        toast(
          result === "same" ? "불러온 사본과 동일합니다." : "동기화했습니다.",
        );
      } catch {
        toast("기기 저장소와 연결 상태를 확인하세요.");
      } finally {
        saving = false;
      }
    }),
    btn("없는 항목만 가져오기", () => {
      if (saving || currentMember()?.id !== owner) return;
      const added = new Map<string, string>();
      try {
        for (const [k, value] of remote)
          if (localStorage.getItem(k) === null) {
            if (k.startsWith("base:") && !added.has(k.slice(5))) continue;
            localStorage.setItem(k, String(value));
            added.set(k, String(value));
          }
        location.reload();
      } catch {
        for (const [k, value] of added)
          if (localStorage.getItem(k) === value) localStorage.removeItem(k);
        toast("저장 공간이 부족합니다.");
      }
    }),
  );
}
