import { client, currentMember } from "../../cloud";
import { membership } from "./commerce";

type Context = { mode: string; query: string; userId: string | null };
const tiers = [
  { min: 0, name: "씨앗", benefits: ["씨앗 배지"] },
  { min: 5, name: "새싹", benefits: ["씨앗·새싹 배지"] },
  { min: 20, name: "잎새", benefits: ["씨앗·새싹·잎새 배지"] },
];
function badges(host: HTMLElement, id: string) {
  const description = document.createElement("p");
  description.textContent =
    "공개 편집 5회에 새싹, 20회에 잎새 배지가 열립니다. 이 화면에서 사용할 배지를 선택하세요. 권한과 요금에는 영향이 없습니다.";
  const action = document.createElement("button");
  action.type = "button";
  action.textContent = "내 기여 배지 확인";
  const output = document.createElement("output");
  output.setAttribute("role", "status");
  host.append(description, action, output);
  action.onclick = async () => {
    if (action.disabled || currentMember()?.id !== id) return;
    action.disabled = true;
    output.textContent = "기여 횟수 확인 중…";
    try {
      const { data: alias, error } = await client.rpc("portal_identity");
      if (error || !alias || currentMember()?.id !== id || !host.isConnected)
        throw Error();
      const result = await client
        .from("wiki_revisions")
        .select("title", { head: true, count: "exact" })
        .eq("author", alias);
      if (!host.isConnected || currentMember()?.id !== id) return;
      if (result.error || result.count === null) throw Error();
      const count = result.count;
      const tier = membership(count, tiers)!;
      const next = tiers.find((t) => t.min > count);
      const title = document.createElement("p");
      title.textContent =
        "공개 편집 " +
        count +
        "회 · " +
        tier.benefits.join(", ") +
        (next
          ? " · " + (next.min - count) + "회 더 편집하면 " + next.name
          : "");
      const key = "os:commerce:badge:" + id;
      const pick = document.createElement("select");
      pick.setAttribute("aria-label", "기여 배지");
      const badge = document.createElement("strong");
      for (const t of tiers)
        if (t.min <= count) pick.add(new Option(t.name, t.name));
      pick.value = tier.name;
      try {
        const saved = localStorage.getItem(key);
        if (tiers.some((t) => t.min <= count && t.name === saved))
          pick.value = saved!;
      } catch {}
      badge.textContent = " " + pick.value;
      pick.onchange = () => {
        if (currentMember()?.id !== id) return;
        badge.textContent = " " + pick.value;
        try {
          localStorage.setItem(key, pick.value);
        } catch {
          badge.textContent += " (이번 화면에만 적용)";
        }
      };
      output.replaceChildren(title, pick, badge);
      action.remove();
    } catch {
      output.textContent = "기여 횟수를 확인할 수 없습니다. 다시 시도하세요.";
      action.disabled = false;
    }
  };
}
export function mount(host: HTMLElement, ctx: Context): void | (() => void) {
  const { mode, query, userId } = ctx;
  if (!["shop", "market", "ads", "membership", "donate"].includes(mode)) return;
  host.replaceChildren();
  if (!userId || currentMember()?.id !== userId) return;
  const root = document.createElement("section");
  root.className = "card";
  host.append(root);
  const dispose = () => root.remove();
  const active = () =>
    root.parentElement === host && currentMember()?.id === userId;
  const {
    data: { subscription },
  } = client.auth.onAuthStateChange((_, session) => {
    if (session?.user.id !== userId) dispose();
  });
  async function start(id: string) {
    if (mode === "membership") return badges(root, id);
    if (mode === "ads") {
      const { ads } = await import("./ads");
      if (active()) ads(root, id);
    } else if (mode === "donate") {
      const { donate } = await import("./donate");
      if (active()) donate(root, id);
    } else {
      const { seller } = await import("./seller");
      if (active()) seller(root, id, mode, query);
    }
  }
  void start(userId).catch(() => {
    if (active())
      root.textContent = "관리 도구를 불러오지 못했습니다. 다시 열어 주세요.";
  });
  return () => {
    subscription.unsubscribe();
    dispose();
  };
}
