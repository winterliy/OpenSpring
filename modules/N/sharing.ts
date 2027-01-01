type SharedDraft = {
  id: string;
  label: string;
  rev: number;
  guest: string;
  mine: true;
};

export function sharing(
  rpc: (
    params: Record<string, unknown>,
  ) => PromiseLike<{ data: any; error: any }>,
): HTMLElement {
  const panel = document.createElement("details");
  const summary = document.createElement("summary");
  const refresh = document.createElement("button");
  const status = document.createElement("output");
  const list = document.createElement("div");
  summary.textContent = "내가 공유한 클라우드 초안";
  refresh.type = "button";
  refresh.textContent = "목록 새로고침";
  panel.append(summary, refresh, status, list);
  let rows: SharedDraft[] | undefined;

  function draw(retryId?: string) {
    list.replaceChildren();
    if (!rows?.length) {
      list.textContent = "공유 중인 초안이 없습니다.";
      return;
    }
    for (const row of rows) {
      const line = document.createElement("p");
      const button = document.createElement("button");
      button.type = "button";
      button.textContent =
        row.id === retryId ? "공유 해제 재시도" : "공유 해제";
      button.onclick = () => {
        if (
          !refresh.disabled &&
          line.parentElement === list &&
          confirm(
            row.label +
              " v" +
              row.rev +
              " · " +
              row.guest +
              " 모두의 편집과 조회 권한을 해제할까요?",
          )
        )
          void request(row);
      };
      line.append(row.label + " v" + row.rev + " · " + row.guest + " ", button);
      list.append(line);
    }
  }

  async function request(target?: SharedDraft) {
    if (refresh.disabled) return;
    refresh.disabled = true;
    list.inert = true;
    status.value = target ? "공유 해제 중…" : "목록 확인 중…";
    try {
      if (target) {
        const { data, error } = await rpc({
          action: "revoke",
          book: target.id,
          version: target.rev,
        });
        if (!error && data?.id === target.id && data.guest === null) {
          rows = rows?.filter((row) => row.id !== target.id);
          draw();
          status.value = target.label + " 공유를 해제했습니다.";
          return;
        }
        if (!error?.message?.includes("CONFLICT")) throw new Error();
      }
      // Refresh metadata only. Never retry a write without the owner's confirmation.
      const { data, error } = await rpc({ action: "list" });
      if (error || !Array.isArray(data)) throw new Error();
      rows = data.filter((row) => row?.mine === true && row.guest);
      draw(target?.id);
      status.value = !target
        ? ""
        : rows.some((row) => row.id === target.id)
          ? "버전이 변경됐습니다. 최신 버전과 편집자를 확인하고 다시 시도하세요."
          : "이 초안은 현재 공유 목록에 없습니다.";
    } catch {
      rows = undefined;
      list.replaceChildren();
      status.value =
        "공유 상태를 확인할 수 없습니다. 로그인과 연결을 확인하고 목록을 새로고침하세요.";
    } finally {
      refresh.disabled = false;
      list.inert = false;
    }
  }
  panel.ontoggle = () => {
    if (panel.open && !rows) void request();
  };
  refresh.onclick = () => void request();
  return panel;
}
