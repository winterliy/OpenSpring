import { streamingEnabled } from "./limits";
import { client } from "./cloud";
import { btn, toast } from "./blocks";

// A private invitation carries only the random room ID. SDP never enters the database.
export function studio(
  host: HTMLElement,
  entry: { author: string; id: string },
  me: string,
) {
  if (!streamingEnabled) return;
  if (!me) {
    host.insertAdjacentHTML(
      "beforeend",
      '<p class="hubNotice">로그인 후 라이브에 참여할 수 있습니다.</p>',
    );
    return;
  }
  const owner = me === entry.author,
    bar = document.createElement("div"),
    out = document.createElement("output"),
    video = document.createElement("video");
  bar.className = "sbar";
  video.className = "hubMedia";
  video.controls = video.playsInline = true;
  video.muted = owner;
  const peers = new Set<RTCPeerConnection>(),
    rooms = new Set<ReturnType<typeof client.channel>>(),
    handled = new Set<string>();
  let running = false,
    source: MediaStream | undefined,
    timer = 0,
    invite: string | undefined;
  const channel = async (key: string, creator: boolean) => {
    const room = client.channel("rtc-" + key);
    rooms.add(room);
    const pc = new RTCPeerConnection({
      iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
    });
    peers.add(pc);
    pc.onconnectionstatechange = () => {
      if (running)
        out.value =
          pc.connectionState === "connected"
            ? "라이브 연결됨"
            : pc.connectionState === "failed"
              ? "연결 실패 · 네트워크 환경을 확인하세요."
              : pc.connectionState;
    };
    pc.ontrack = (e) => {
      video.srcObject = e.streams[0];
      video.play().catch(() => (out.value = "재생 버튼을 누르세요."));
    };
    const transmit = async (desc: RTCSessionDescriptionInit) => {
      await pc.setLocalDescription(desc);
      if (pc.iceGatheringState !== "complete")
        await new Promise<void>((resolve) => {
          const t = setTimeout(resolve, 5000);
          pc.onicegatheringstatechange = () => {
            if (pc.iceGatheringState === "complete") {
              clearTimeout(t);
              resolve();
            }
          };
        });
      if (running)
        await room.send({
          type: "broadcast",
          event: creator ? "offer" : "answer",
          payload: { sdp: pc.localDescription?.sdp },
        });
    };
    room.on(
      "broadcast",
      { event: creator ? "answer" : "offer" },
      async ({ payload }) => {
        if (!running || pc.remoteDescription) return;
        try {
          await pc.setRemoteDescription({
            type: creator ? "answer" : "offer",
            sdp: payload.sdp,
          });
          if (!creator) await transmit(await pc.createAnswer());
        } catch {
          out.value = "연결 오류 · 다시 시도하세요.";
        }
      },
    );
    await new Promise<void>((resolve, reject) =>
      room.subscribe((state) => {
        if (state === "SUBSCRIBED") resolve();
        else if (["CHANNEL_ERROR", "TIMED_OUT", "CLOSED"].includes(state))
          reject(Error());
      }),
    );
    if (creator && source && running) {
      for (const track of source.getTracks()) pc.addTrack(track, source);
      await transmit(await pc.createOffer());
    }
  };
  const poll = async () => {
    const { data } = await client
      .from("portal_letters")
      .select("id,sender,body")
      .eq("channel", "signal")
      .eq("recipient", me)
      .eq("subject", entry.id)
      .gt("created_at", new Date(Date.now() - 90000).toISOString())
      .limit(50);
    if (!running) return;
    for (const item of data || []) {
      if (handled.has(item.id) || !/^[-a-f0-9]{36}$/.test(item.body)) continue;
      handled.add(item.id);
      const join = btn(item.sender + " 시청 허용", () => {
        join.remove();
        channel(item.body, true).catch(() => toast("연결하지 못했습니다."));
      });
      bar.append(join);
    }
  };
  async function stop() {
    running = false;
    clearInterval(timer);
    source?.getTracks().forEach((t) => t.stop());
    video.srcObject = null;
    peers.forEach((p) => p.close());
    peers.clear();
    rooms.forEach((r) => client.removeChannel(r));
    rooms.clear();
    if (invite)
      void client
        .from("portal_letters")
        .delete()
        .eq("id", invite)
        .then(() => {});
    bar.replaceChildren(start, out);
    out.value = "종료됨";
  }
  const start = btn(owner ? "카메라 방송 시작" : "시청 요청", async () => {
    if (
      !confirm(
        "직접 연결 방식으로 상대방과 Google STUN 서버에 IP 주소가 노출될 수 있습니다. 계속할까요?",
      )
    )
      return;
    running = true;
    bar.replaceChildren(btn("종료", stop), out);
    try {
      if (owner) {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: true,
        });
        if (!running || !host.isConnected) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        source = stream;
        video.srcObject = stream;
        await video.play();
        out.value = "방송 중 · 시청 요청을 허용하세요.";
        timer = window.setInterval(poll, 4000);
        poll();
      } else {
        const key = crypto.randomUUID();
        await channel(key, false);
        if (!running) return;
        const { data, error } = await client
          .from("portal_letters")
          .insert({
            channel: "signal",
            subject: entry.id,
            body: key,
            recipient: entry.author,
          })
          .select("id")
          .single();
        if (error) throw error;
        invite = data.id;
        out.value = "방송자 승인 대기 중 · 요청은 90초간 유효합니다.";
      }
    } catch {
      stop();
      out.value = "권한과 연결 상태를 확인하세요.";
    }
  });
  bar.append(start, out);
  host.append(video, bar);
  const cleanup = () => {
    stop();
    window.removeEventListener("pagehide", cleanup);
    window.removeEventListener("hashchange", cleanup);
  };
  window.addEventListener("hashchange", cleanup);
  window.addEventListener("pagehide", cleanup);
}
