import { client, currentMember } from "../../cloud";
import { btn, modal } from "../../blocks";
import { contacts } from "./model";

type Contact = ReturnType<typeof contacts>["rows"][number];
async function importBatch(
  uid: string,
  rows: Contact[],
  active: () => boolean,
) {
  const { data, error } = await client.rpc("q_import_contacts", {
    expected_owner: uid,
    batch: rows,
  });
  if (!error) {
    if (!Array.isArray(data)) throw Error("Bad import response");
    const saved = new Set(data);
    return rows.filter((r) => saved.has(r.title));
  }
  // Never retry an ambiguous failure or a denied request with a direct insert.
  if (error.code !== "PGRST202") throw error;
  const fallback = async () => {
    if (!active()) return [];
    const result = await client
      .from("personal_items")
      .select("title")
      .eq("kind", "contacts")
      .in(
        "title",
        rows.map((r) => r.title),
      );
    if (result.error) throw result.error;
    const existing = new Set(result.data.map((r) => r.title));
    const fresh = rows.filter((r) => !existing.has(r.title));
    if (!fresh.length || !active()) return [];
    const saved = await client.from("personal_items").insert(fresh);
    if (saved.error) throw saved.error;
    return fresh;
  };
  return navigator.locks
    ? navigator.locks.request("os-contacts-" + uid, fallback)
    : fallback();
}

export async function pickContact(
  uid: string,
  choose: (alias: string) => void,
) {
  const dialog = modal("내부 주소록", "side");
  const status = document.createElement("output");
  const group = document.createElement("select");
  group.setAttribute("aria-label", "주소록 그룹");
  const list = document.createElement("div");
  const input = document.createElement("textarea");
  input.setAttribute("aria-label", "가져올 회원 필명과 그룹");
  input.placeholder = "회원 필명과 그룹을 탭으로 구분해 한 줄씩 붙여 넣으세요.";
  input.maxLength = 20000;
  const items: { title: string; body: string }[] = [];
  const active = () => dialog.open && currentMember()?.id === uid;
  function render() {
    list.replaceChildren();
    const seen = new Set<string>();
    for (const row of items) {
      if (seen.has(row.title)) continue;
      if (!/^회원-[a-zA-Z0-9]+$/.test(row.title)) continue;
      if (group.value && row.body !== "그룹 · " + group.value) continue;
      seen.add(row.title);
      list.append(
        btn(row.title, () => {
          if (active()) choose(row.title);
          dialog.close();
        }),
      );
    }
    if (!list.childElementCount)
      list.textContent = "등록된 회원 필명이 없습니다.";
  }
  function options() {
    group.replaceChildren(new Option("모든 그룹", ""));
    for (const name of new Set(
      items
        .filter((r) => r.body.startsWith("그룹 · "))
        .map((r) => r.body.slice(5)),
    ))
      if (name) group.add(new Option(name, name));
    render();
  }
  group.onchange = render;
  const add = btn("주소록에 가져오기", async () => {
    if (!active() || add.disabled) return;
    const { rows, skipped } = contacts(
      input.value,
      items.map((r) => r.title),
    );
    if (!rows.length || rows.length > 100) {
      status.value = "중복과 잘못된 형식을 제외하고 1~100명을 입력하세요.";
      return;
    }
    add.disabled = true;
    input.readOnly = true;
    try {
      const saved = await importBatch(uid, rows, active);
      if (!active()) return;
      items.push(...saved);
      input.value = "";
      options();
      status.value =
        saved.length +
        "명 추가 · 중복 또는 형식 오류 " +
        (skipped + rows.length - saved.length) +
        "건 제외";
    } catch {
      if (active())
        status.value = "주소록에 저장하지 못했습니다. 목록을 다시 확인하세요.";
    } finally {
      input.readOnly = false;
      add.disabled = false;
    }
  });
  add.disabled = true;
  dialog.append(group, list, input, add, status);
  status.value = "주소록 조회 중…";
  do {
    const { data, error } = await client
      .from("personal_items")
      .select("title,body")
      .eq("kind", "contacts")
      .like("title", "회원-%")
      .order("id")
      .range(items.length, items.length + 499);
    if (!active()) return;
    if (error || !data) {
      status.value = "주소록을 불러오지 못했습니다.";
      return;
    }
    items.push(...data);
    if (data.length < 500) break;
  } while (active());
  options();
  status.value = "내 계정 주소록에 저장됩니다. 필명은 발송 시 확인합니다.";
  add.disabled = false;
}
