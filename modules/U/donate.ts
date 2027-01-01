import { donationPlan } from "./commerce";

type Plan = Pick<ReturnType<typeof donationPlan>, "name" | "goal" | "planned">;

function validate({ name, goal, planned }: Plan): Plan {
  if (typeof name !== "string" || name.length > 80)
    throw Error("캠페인 이름은 80자 이내로 입력하세요.");
  const plan = donationPlan(name.normalize("NFC"), goal, planned);
  return { name: plan.name, goal, planned };
}

export function donate(host: HTMLElement, userId: string): void {
  host.replaceChildren();
  if (!userId?.trim()) {
    host.textContent = "로그인 후 개인 기부 계획을 관리할 수 있습니다.";
    return;
  }
  const key = "openspring:donation-plans:v1:" + userId;
  host.innerHTML = `<h3>캠페인별 기부 계획</h3>
    <p>이 기기의 현재 계정에만 저장됩니다. 결제와 송금은 지원하지 않습니다.</p>
    <form>
      <label>캠페인 이름 <input type="text" required maxlength="80"></label>
      <label>목표 금액(원) <input type="number" required min="1" step="1"></label>
      <label>계획 금액(원) <input type="number" required min="0" step="1" value="0"></label>
      <button type="submit">계획 추가</button>
      <button type="reset" hidden>수정 취소</button>
    </form>
    <p role="status"></p><div></div>`;
  const form = host.querySelector("form")!;
  const [name, goal, planned] = form.querySelectorAll("input");
  const [save, cancel] = form.querySelectorAll("button");
  const status = host.querySelector<HTMLElement>('[role="status"]')!;
  const list = host.querySelector("div")!;
  let snapshot: string | null;
  let plans: Plan[];
  let editing = -1;
  try {
    snapshot = localStorage.getItem(key);
    plans = JSON.parse(snapshot ?? "[]").map(validate);
  } catch {
    status.textContent =
      "저장된 계획을 읽을 수 없습니다. 기기 저장 설정과 데이터를 확인하세요.";
    form.remove();
    return;
  }
  form.onreset = () => {
    editing = -1;
    save.textContent = "계획 추가";
    cancel.hidden = true;
    status.textContent = "";
  };
  function persist(next: Plan[], message: string) {
    try {
      const data = JSON.stringify(next);
      if (localStorage.getItem(key) !== snapshot) {
        status.textContent =
          "다른 창에서 계획이 변경됐습니다. 새로고침 후 다시 시도하세요.";
        return;
      }
      if (data !== snapshot) localStorage.setItem(key, data);
      snapshot = data;
      plans = next;
    } catch {
      status.textContent =
        "저장하지 못했습니다. 기기 저장 공간과 권한을 확인하세요.";
      return;
    }
    form.reset();
    render();
    status.textContent = message;
  }
  form.onsubmit = (event) => {
    event.preventDefault();
    try {
      const plan = validate({
        name: name.value,
        goal: goal.valueAsNumber,
        planned: planned.valueAsNumber,
      });
      if (plans.some((p, i) => i !== editing && p.name === plan.name))
        throw Error("같은 이름의 캠페인이 있습니다. 기존 계획을 수정하세요.");
      const next = plans.slice();
      next[editing < 0 ? plans.length : editing] = plan;
      persist(next, "기부 계획을 저장했습니다.");
    } catch (error) {
      status.textContent =
        error instanceof Error ? error.message : "입력값을 확인하세요.";
    }
  };
  function render() {
    list.replaceChildren();
    if (!plans.length) list.textContent = "아직 등록된 계획이 없습니다.";
    const won = (n: number) => n.toLocaleString("ko-KR") + "원";
    plans.forEach(({ name: title, goal: target, planned: amount }, i) => {
      const card = document.createElement("article");
      const heading = document.createElement("h4");
      heading.textContent = title;
      const meter = document.createElement("progress");
      meter.max = target;
      meter.value = Math.min(target, amount);
      meter.setAttribute("aria-label", title + " 계획 달성률");
      const summary = document.createElement("p");
      const { remaining } = donationPlan(title, target, amount);
      summary.textContent =
        "계획 " +
        won(amount) +
        " / 목표 " +
        won(target) +
        " · 남은 금액 " +
        won(remaining);
      const edit = document.createElement("button");
      edit.type = "button";
      edit.textContent = "수정";
      edit.onclick = () => {
        editing = i;
        name.value = title;
        goal.valueAsNumber = target;
        planned.valueAsNumber = amount;
        save.textContent = "수정 저장";
        cancel.hidden = false;
        status.textContent = "";
        name.focus();
      };
      const remove = document.createElement("button");
      remove.type = "button";
      remove.textContent = "삭제";
      remove.onclick = () => {
        if (editing !== -1) {
          status.textContent = "먼저 수정 중인 계획을 저장하거나 취소하세요.";
          return;
        }
        if (remove.textContent === "삭제") {
          remove.textContent = "삭제 확인";
          return;
        }
        persist(
          plans.filter((_, index) => index !== i),
          "기부 계획을 삭제했습니다.",
        );
      };
      remove.onblur = () => {
        remove.textContent = "삭제";
      };
      card.append(heading, meter, summary, edit, remove);
      list.append(card);
    });
  }
  render();
}
