import { client, currentMember, account } from "./cloud";
import { names } from "./catalog";
import { btn, toast } from "./blocks";

export function saveButton(
  label: string,
  kind: string,
  get: () => { title: string; body: string; day?: string },
) {
  let previous = "";
  let formOwner = currentMember()?.id;
  const save = btn(label, async () => {
    if (save.disabled || !save.isConnected) return;
    const owner = currentMember()?.id;
    if (!owner) return account();
    formOwner ??= owner;
    if (formOwner !== owner)
      return toast("계정이 바뀌었습니다. 화면을 다시 열어 주세요.");
    const { title, body, day } = get();
    if (
      !title.trim() ||
      day === "" ||
      ((kind === "trip" || kind === "calendar") && !day)
    )
      return toast("이름과 날짜를 확인하세요.");
    if (Array.from(title).length > 120 || Array.from(body).length > 8000)
      return toast("제목은 120자, 내용은 8,000자까지 저장할 수 있습니다.");
    const key = JSON.stringify([owner, title, body, day]);
    if (previous === key && !confirm("같은 기록을 한 번 더 저장할까요?"))
      return;
    const active = () => save.isConnected && currentMember()?.id === owner;
    if (!active()) return;
    save.disabled = true;
    try {
      const { error } = await client
        .from("personal_items")
        .insert({ kind, title, body, ...(day ? { day } : {}) });
      if (!active()) return;
      if (error) {
        if (!error.code) previous = key;
        return toast(
          "저장 결과를 확인할 수 없습니다. 저장한 기록을 확인해 주세요.",
        );
      }
      previous = key;
    } catch {
      if (active()) {
        previous = key;
        toast(
          "연결이 끊겼습니다. 다시 저장하기 전에 저장한 기록을 확인하세요.",
        );
      }
      return;
    } finally {
      save.disabled = false;
    }
    toast("내 계정에 저장했습니다.");
    if (typeof BroadcastChannel === "function") {
      try {
        const updates = new BroadcastChannel("os-records-" + owner);
        try {
          updates.postMessage(kind);
        } finally {
          updates.close();
        }
      } catch {
        // The record was saved even when cross-tab messaging is unavailable.
      }
    }
  });
  return save;
}
export function planner(host: HTMLElement, mode: string) {
  const trip = [
    "travel",
    "hotel",
    "train",
    "bus",
    "ship",
    "flight",
    "tickets",
  ].includes(mode);
  const plan = trip
    ? "여행 수첩"
    : mode === "donate"
      ? "기부 계획"
      : "비교 메모";
  const wrap = document.createElement("div");
  wrap.className = "planner";
  const labels: Record<string, string[]> = {
    realty: ["단지 · 지역", "면적 · 거래 유형", "관심 가격"],
    bank: ["금융기관 · 상품명", "금리 · 기간", "수수료 · 조건"],
    stocks: ["관심 종목", "종목 코드", "확인할 공시"],
    donate: ["기관 · 캠페인", "기부 예정 금액", "확인 사항"],
    hotel: ["숙소명", "지역", "숙박 인원"],
    tickets: ["공연명", "공연장", "좌석 · 인원"],
    travel: ["목적지", "일정", "인원"],
  };
  const fields = labels[mode] || ["출발지", "도착지", "편명 · 시간"];
  const dated = trip || mode === "donate";
  wrap.innerHTML = `<h2>${plan}</h2><div class="planFields">${fields.map((v, i) => `<label>${v}<input maxlength="100" ${i === 0 ? "required" : ""}></label>`).join("")}${dated ? '<label>날짜<input type="date" required></label>' : ""}</div><div class="sbar"></div><small>계정에 개인 기록만 저장합니다. 예약·결제·송금은 진행되지 않습니다.</small>`;
  const kind = trip ? "trip" : dated ? "calendar" : "memo";
  const inputs = Array.from(wrap.querySelectorAll("input"));
  const values = () => inputs.map((i) => i.value.trim());
  const bar = wrap.querySelector(".sbar")!;
  const save = saveButton(plan + "에 저장", kind, () => {
    const [a, b, c, day] = values();
    return {
      title: a ? names[mode] + " · " + a : "",
      body: fields[1] + "　" + b + "\n" + fields[2] + "　" + c,
      ...(dated ? { day } : {}),
    };
  });
  save.className = "primary";
  bar.append(save);
  if (trip || mode === "realty")
    bar.append(
      btn(
        "지도에서 찾기",
        () =>
          (location.hash =
            "places/" +
            encodeURIComponent(
              values()[fields[1] === "도착지" || mode === "tickets" ? 1 : 0],
            )),
      ),
    );
  const a = document.createElement("a");
  a.href = "#" + kind;
  a.textContent = "저장한 기록 →";
  bar.append(a);
  host.append(wrap);
}
