import { client, currentMember } from "../../cloud";
import { options, sellerPatch, type Entry } from "./commerce";

function button(label: string, run: () => void) {
  const el = document.createElement("button");
  el.type = "button";
  el.textContent = label;
  el.onclick = run;
  return el;
}

export function seller(
  host: HTMLElement,
  userId: string,
  mode: string,
  query: string,
): void {
  const active = () => !!userId && currentMember()?.id === userId;
  if (!active() || !["shop", "market"].includes(mode)) return;
  const panel = document.createElement("details");
  const summary = document.createElement("summary");
  summary.textContent = "내 판매 상품 · 옵션과 재고 관리";
  const list = document.createElement("div");
  const status = document.createElement("output");
  status.setAttribute("role", "status");
  const more = button("더 보기", () => void load());
  more.hidden = true;
  panel.append(summary, list, status, more);
  host.append(panel);
  let me = "",
    offset = 0,
    started = false;
  panel.ontoggle = () => {
    if (panel.open && !started) {
      started = true;
      void load();
    }
  };
  function own() {
    return client
      .from("portal_entries")
      .select("id,title")
      .eq("author", me)
      .eq("kind", mode);
  }
  async function load() {
    if (!active() || more.disabled) return;
    more.disabled = true;
    status.textContent = "상품을 조회하고 있습니다.";
    try {
      if (!me) {
        const { data, error } = await client.rpc("portal_identity");
        if (error || !data || !active()) throw Error();
        me = data;
      }
      let req = own();
      const term = query.trim().slice(0, 100);
      if (term)
        req = req.ilike("title", "%" + term.replace(/[\\%_]/g, "\\$&") + "%");
      const { data, error } = await req
        .order("created_at", { ascending: false })
        .order("id")
        .range(offset, offset + 19);
      if (error || !data || !active()) throw Error();
      for (const item of data) list.append(editor(item.id, item.title));
      offset += data.length;
      more.hidden = data.length < 20;
      status.textContent = offset ? "" : "조건에 맞는 내 상품이 없습니다.";
    } catch {
      status.textContent =
        "상품을 조회하지 못했습니다. 로그인 상태를 확인하세요.";
      more.hidden = false;
    } finally {
      more.disabled = false;
    }
  }
  function editor(id: string, title: string) {
    const box = document.createElement("div");
    const body = document.createElement("div");
    const toggle = button(title, async () => {
      if (!active()) return;
      if (body.childElementCount) {
        body.hidden = !body.hidden;
        toggle.setAttribute("aria-expanded", String(!body.hidden));
        return;
      }
      toggle.disabled = true;
      toggle.setAttribute("aria-expanded", "true");
      body.textContent = "재고 확인 중…";
      try {
        const { data, error } = await client
          .from("portal_entries")
          .select("body,updated_at")
          .eq("id", id)
          .eq("kind", mode)
          .eq("author", me)
          .maybeSingle();
        if (!active() || error || !data) throw Error();
        const row: Entry = { ...data, id, kind: mode, author: me };
        const form = document.createElement("form");
        form.className = "memberFields";
        const items = document.createElement("div");
        const out = document.createElement("output");
        out.setAttribute("role", "status");
        const controls = document.createElement("fieldset");
        const help = document.createElement("legend");
        help.textContent =
          "옵션별 재고 · 0개는 품절입니다. 저장하면 상품 본문에 공개됩니다.";
        function add(name = "", stock = 0) {
          if (items.childElementCount >= 50) {
            out.textContent = "최대 50개까지 등록하세요.";
            return;
          }
          const line = document.createElement("div");
          line.className = "sbar";
          const label = document.createElement("input");
          label.required = true;
          label.maxLength = 40;
          label.value = name;
          label.placeholder = "옵션 이름";
          label.setAttribute("aria-label", "옵션 이름");
          const count = document.createElement("input");
          count.type = "number";
          count.min = "0";
          count.max = "999999";
          count.required = true;
          count.value = String(stock);
          count.setAttribute("aria-label", "재고 수량");
          line.append(
            label,
            count,
            button("삭제", () => line.remove()),
          );
          items.append(line);
        }
        for (const item of options(row.body)) add(item.name, item.stock);
        const save = document.createElement("button");
        save.textContent = "재고 저장";
        save.type = "submit";
        controls.append(
          help,
          items,
          button("옵션 추가", () => add()),
          save,
        );
        form.append(controls, out);
        form.onsubmit = async (e) => {
          e.preventDefault();
          if (controls.disabled || !active()) return;
          let patch;
          try {
            patch = sellerPatch(
              row,
              me,
              Array.from(items.children, (line) => {
                const [label, count] = line.querySelectorAll("input");
                return { name: label.value, stock: count.valueAsNumber };
              }),
            );
          } catch (err) {
            out.textContent = (err as Error).message;
            return;
          }
          if (!patch) {
            out.textContent = "변경된 재고가 없습니다.";
            return;
          }
          if (patch.changes.body.length > 20000) {
            out.textContent = "상품 본문과 옵션은 총 20,000자까지 가능합니다.";
            return;
          }
          controls.disabled = true;
          out.textContent = "저장 중…";
          try {
            const { data, error } = await client
              .from("portal_entries")
              .update({ ...patch.changes, resource: "" })
              .eq("author", me)
              .eq("kind", mode)
              .eq("id", id)
              .eq("updated_at", patch.updated_at)
              .select("updated_at")
              .maybeSingle();
            if (error || !active()) throw Error();
            if (!data) {
              out.textContent =
                "상품이 변경되었거나 삭제됐습니다. 새로고침 후 확인하세요.";
              return;
            }
            row.updated_at = data.updated_at;
            row.body = patch.changes.body;
            out.textContent = "재고를 저장했습니다.";
          } catch {
            out.textContent =
              "재고를 저장하지 못했습니다. 로그인과 권한을 확인하세요.";
          } finally {
            controls.disabled = false;
          }
        };
        body.replaceChildren(form);
      } catch {
        body.textContent =
          "상품을 열지 못했습니다. 권한과 본문의 옵션 형식을 확인하세요.";
      } finally {
        toggle.disabled = false;
      }
    });
    toggle.setAttribute("aria-expanded", "false");
    box.append(toggle, body);
    return box;
  }
}
