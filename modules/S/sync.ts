import { client, currentMember } from "../../cloud";
import { readState } from "./model";

function snapshot(raw: string) {
  const value = JSON.parse(raw);
  const clean = readState(raw);
  for (const field of [
    "subscriptions",
    "likes",
    "playlist",
    "schedules",
  ] as const) {
    if (JSON.stringify(value?.[field]) !== JSON.stringify(clean[field])) {
      throw new Error("invalid snapshot");
    }
  }
  return clean;
}

export function mountSync(
  host: HTMLElement,
  userId: string,
  refresh: () => void,
): void {
  if (!userId || currentMember()?.id !== userId) return;
  const key = "os:videos:v1:member:" + userId;
  const panel = document.createElement("details");
  const title = document.createElement("summary");
  title.textContent = "영상 설정 백업 및 복원";
  const hint = document.createElement("p");
  hint.textContent =
    "구독·좋아요·재생목록·준비 일정을 내 계정에 한 벌만 저장합니다. 변경 사항은 자동 전송되지 않습니다.";
  const bar = document.createElement("div");
  bar.className = "sbar";
  const message = document.createElement("output");
  const active = () => currentMember()?.id === userId && panel.isConnected;
  const buttons: HTMLButtonElement[] = [];
  const options = [
    ["백업", "이 기기의 영상 설정으로 기존 계정 백업을 덮어쓸까요?"],
    ["복원", "계정 백업으로 이 기기의 영상 설정을 덮어쓸까요?"],
    ["백업 삭제", "이 기기의 설정은 유지하고 계정 백업을 지울까요?"],
  ] as const;
  for (const [label, question] of options) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    buttons.push(button);
    bar.append(button);
    button.onclick = async () => {
      if (button.disabled || !active() || !confirm(question)) return;
      for (const control of buttons) control.disabled = true;
      message.textContent = "처리 중…";
      try {
        const table = client.from("video_preferences");
        if (label === "복원") {
          const previous = localStorage.getItem(key);
          const { data, error } = await table
            .select("snapshot")
            .eq("owner_id", userId)
            .maybeSingle();
          if (!active()) return;
          if (error) throw error;
          if (!data) {
            message.textContent = "저장한 백업이 없습니다.";
            return;
          }
          if (localStorage.getItem(key) !== previous) {
            message.textContent =
              "조회 중 이 기기의 설정이 변경되어 복원을 중단했습니다.";
            return;
          }
          const clean = snapshot(JSON.stringify(data.snapshot));
          localStorage.setItem(key, JSON.stringify(clean));
          message.textContent = "복원했습니다.";
          refresh();
        } else if (label === "백업") {
          const raw = localStorage.getItem(key);
          if (!raw) {
            message.textContent = "이 기기에 백업할 설정이 없습니다.";
            return;
          }
          const { error } = await table.upsert({
            owner_id: userId,
            snapshot: snapshot(raw),
          });
          if (error) throw error;
          message.textContent = "백업했습니다.";
        } else {
          const { error } = await table.delete().eq("owner_id", userId);
          if (error) throw error;
          message.textContent = "계정 백업을 삭제했습니다.";
        }
      } catch {
        message.textContent =
          "계정 백업 작업에 실패했습니다. 저장소와 연결 상태를 확인하세요. 기기 저장은 계속 사용할 수 있습니다.";
      } finally {
        for (const control of buttons) control.disabled = false;
      }
    };
  }
  panel.append(title, hint, bar, message);
  host.append(panel);
}
