import { client, account, currentMember } from "./cloud";
import { btn, toast, modal } from "./blocks";
import { esc, url } from "./wiki";
import { saveButton } from "./planner";
import { names } from "./catalog";
type Entry = {
  id: string;
  title: string;
  body: string;
  author: string;
  kind: string;
  resource: string;
  created_at: string;
  updated_at: string;
};
const hints: Record<string, string> = {
  forms:
    "질문을 한 줄에 하나씩 입력하세요. 응답은 작성자와 응답자만 볼 수 있습니다.",
  ads: "회원이 직접 공개하는 무료 홍보 게시판입니다. 광고에는 출처 링크를 넣어 주세요.",
  shop: "판매할 상품과 가격을 등록하세요. 구매 문의는 쪽지로 보냅니다. 결제와 배송은 제공하지 않습니다.",
  market:
    "중고 물품의 상태와 거래 지역을 적어 주세요. 거래 문의는 쪽지로 주고받습니다.",
  news: "회원이 공유한 뉴스입니다. 원문 링크와 직접 쓴 요약을 올려 주세요.",
  education: "강의와 실습 자료를 공유하고 댓글로 질문하세요.",
  expert:
    "경험과 전문 분야를 소개하고 쪽지로 상담을 받습니다. 자격은 별도로 검증하지 않습니다.",
  qa: "질문을 올리고 공개 답변을 주고받으세요.",
  food: "레시피나 맛집의 위치, 메뉴와 가격을 소개하세요.",
  novel: "작품 제목과 회차를 적고 본문에 직접 쓴 이야기를 연재하세요.",
  webtoon: "공개 가능한 이미지 주소를 읽는 순서대로 한 줄씩 넣으세요.",
  series:
    "직접 만든 영상과 회차를 공유하세요. MP4 또는 WebM 주소로 재생합니다.",
  clip: "세로형 짧은 영상을 공유하세요. MP4 또는 WebM 주소로 재생합니다.",
  live: "카메라와 마이크로 방송하고 회원이 참여합니다. 직접 연결 시 상대방에게 IP 주소가 노출될 수 있습니다.",
};
function safe(raw: string) {
  try {
    const u = new URL(raw);
    return u.protocol === "https:" && !u.username && !u.password ? u.href : "";
  } catch {
    return "";
  }
}
export async function publish(host: HTMLElement, kind: string, id: string) {
  const video = ["series", "clip"].includes(kind),
    comic = kind === "webtoon",
    product = ["market", "shop"].includes(kind),
    forms = kind === "forms";
  const label = names[kind];
  const intro = document.createElement("p");
  intro.textContent = hints[kind];
  host.append(intro);
  const who = currentMember() ? await client.rpc("portal_identity") : null;
  const me = who?.data;
  function edit(old?: Entry) {
    if (!currentMember()) return account();
    if (!me) return toast("인증 상태와 활동 권한을 확인하세요.");
    const d = modal(label + (old ? " 수정" : " 등록"), "member");
    const f = document.createElement("form");
    f.className = "memberFields";
    const resources =
      video ||
      comic ||
      ["ads", "education", "news", "food", "shop"].includes(kind);
    f.innerHTML = `<label>제목<input required maxlength="100"></label>
 <label>${forms ? "질문 목록" : "본문"}<textarea rows="6" maxlength="20000" required></textarea></label>
 ${product ? '<label>가격 (원)<input name="price" type="number" required min="0" max="999999999"></label>' : ""}
 ${resources ? `<label>${comic ? "이미지 주소 목록" : video ? "영상 주소" : "출처 · 관련 링크"}<textarea name="resource" maxlength="4000" placeholder="https://" ${video || comic || kind === "news" ? "required" : ""}></textarea></label>` : ""}
 <small>필명과 본문이 공개됩니다. 권한이 있는 자료만 올리세요. 외부 미디어는 열람할 때 해당 사이트에 연결됩니다.</small>
 <button class="cloudPrimary">공개 등록</button><output role="status"></output>`;
    const title = f.querySelector("input")!,
      body = f.querySelector("textarea")!,
      resource = f.querySelector<HTMLTextAreaElement>("[name=resource]"),
      price = f.querySelector<HTMLInputElement>("[name=price]"),
      msg = f.querySelector("output")!,
      submit = f.querySelector("button")!;
    title.value = old?.title || "";
    body.value = old?.body || "";
    if (price && old) {
      price.value = old.body.match(/^(\d+)원/)?.[1] || "";
      body.value = body.value.split("\n").slice(1).join("\n");
    }
    if (resource) resource.value = old?.resource || "";
    if (resource && (video || comic)) {
      const input = document.createElement("input");
      input.type = "file";
      input.accept = video
        ? "video/mp4,video/webm"
        : "image/png,image/jpeg,image/webp,image/gif";
      input.multiple = comic;
      input.onchange = async () => {
        if (
          !input.files?.length ||
          !confirm(
            "파일은 등록 전에 공개 저장됩니다. 파일당 10MB, 하루 10개까지 업로드할 수 있습니다. 계속할까요?",
          )
        )
          return;
        submit.disabled = input.disabled = true;
        try {
          const bucket = client.storage.from("wiki-media");
          for (const file of Array.from(input.files)) {
            const ext = file.type.split("/")[1]?.replace("jpeg", "jpg");
            if (
              !/^(jpg|png|webp|gif|mp4|webm)$/.test(ext) ||
              file.size > 10485760
            )
              throw Error();
            const key = crypto.randomUUID() + "." + ext;
            if ((await bucket.upload(key, file)).error) throw Error();
            resource.value =
              (comic && resource.value ? resource.value + "\n" : "") +
              bucket.getPublicUrl(key).data.publicUrl;
          }
          msg.value = "공개 업로드 완료";
        } catch {
          msg.value = "크기, 파일 형식과 업로드 한도를 확인하세요.";
        } finally {
          submit.disabled = input.disabled = false;
        }
      };
      resource.after(input);
    }
    f.onsubmit = async (e) => {
      e.preventDefault();
      if (submit.disabled) return;
      const raw = resource?.value.trim() || "";
      if (
        raw &&
        (comic ? raw.split("\n") : [raw]).some(
          (x) => !safe(x) || (!comic && x.includes("\n")),
        )
      ) {
        msg.value = "HTTPS 주소를 확인하세요.";
        return;
      }
      if (forms && body.value.split("\n").length > 20) {
        msg.value = "질문은 최대 20개입니다.";
        return;
      }
      const entry = {
        title: title.value.trim(),
        body: (price ? price.value + "원\n" : "") + body.value.trim(),
        resource: raw,
      };
      submit.disabled = true;
      const table = client.from("portal_entries");
      const res = await (
        old
          ? table.update(entry).eq("id", old.id)
          : table.insert({ ...entry, kind })
      )
        .select("id")
        .single();
      submit.disabled = false;
      if (res.error) {
        msg.value = res.error.message.includes("FORM_LOCKED")
          ? "응답이 있는 폼은 수정할 수 없습니다."
          : "항목을 확인하고 5초 뒤 다시 시도하세요.";
        return;
      }
      d.close();
      if (old) refresh();
      else location.hash = kind + "/" + res.data.id;
    };
    d.append(f);
  }
  function refresh() {
    if (host.isConnected) window.dispatchEvent(new Event("hashchange"));
  }
  if (!id) {
    const bar = document.createElement("div"),
      list = document.createElement("div"),
      query = document.createElement("input");
    bar.className = "sbar";
    list.className = "hubList";
    query.placeholder = label + " 검색";
    query.type = "search";
    bar.append(
      query,
      btn(kind === "live" ? "방송 개설" : label + " 등록", () => edit()),
    );
    host.append(bar, list);
    const { data, error } = await client
      .from("portal_entries")
      .select("*")
      .eq("kind", kind)
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) {
      list.textContent = "목록을 불러오지 못했습니다.";
      return;
    }
    const draw = () => {
      list.replaceChildren();
      for (const r of data as Entry[]) {
        if (
          ![r.title, r.body, r.author]
            .join(" ")
            .toLowerCase()
            .includes(query.value.toLowerCase())
        )
          continue;
        const a = document.createElement("a");
        a.className = "hubTile";
        a.href = "#" + kind + "/" + r.id;
        a.innerHTML = `<small>${label} · ${esc(r.author)}</small><h3>${esc(r.title)}</h3><p>${esc(r.body.slice(0, 120))}</p><small>${new Date(r.created_at).toLocaleDateString("ko-KR")}</small>`;
        list.append(a);
      }
      if (!list.childElementCount)
        list.textContent = "최근 100건에 표시할 글이 없습니다.";
    };
    query.oninput = draw;
    draw();
    return;
  }
  const { data: r, error } = await client
    .from("portal_entries")
    .select("*")
    .eq("kind", kind)
    .eq("id", id)
    .single();
  if (error) {
    host.append("게시물을 찾지 못했습니다.");
    return;
  }
  const bar = document.createElement("div");
  bar.className = "sbar";
  bar.innerHTML = `<a href="#${kind}">← 목록</a><small>${esc(r.author)}</small>`;
  host.append(bar);
  if (me === r.author) bar.append(btn("수정", () => edit(r)));
  else
    bar.insertAdjacentHTML(
      "beforeend",
      `<a href="#note/${url(r.author)}">${product ? "구매 문의" : "쪽지 보내기"}</a>`,
    );
  if (
    me === r.author ||
    (me &&
      (await client.rpc("wiki_admin", { op: "overview", item: "" })).error ===
        null)
  )
    bar.append(
      btn("삭제", async () => {
        if (!confirm("글과 모든 댓글·응답을 삭제할까요?")) return;
        if ((await client.from("portal_entries").delete().eq("id", id)).error)
          toast("삭제 실패");
        else location.hash = kind;
      }),
    );
  const title = document.createElement("h2");
  title.textContent = r.title;
  if (
    [
      "novel",
      "webtoon",
      "series",
      "clip",
      "education",
      "shop",
      "market",
      "food",
      "news",
    ].includes(kind)
  ) {
    bar.append(
      saveButton(
        product ? "관심 상품 저장" : "내 서재에 저장",
        product ? "keep" : "shelf",
        () => ({ title: r.title, body: location.href }),
      ),
    );
  }
  host.append(title);
  if (kind === "live" && host.isConnected) {
    const { studio } = await import("./broadcast");
    if (host.isConnected) studio(host, r, me);
  }
  if (!forms) {
    const text = document.createElement("p");
    text.className = "hubBody";
    text.textContent = r.body;
    host.append(text);
  }
  if (kind === "food")
    host.insertAdjacentHTML(
      "beforeend",
      `<a href="#places/${url(r.title)}">지도에서 찾기</a>`,
    );
  if (comic || video) {
    for (const path of comic ? r.resource.split("\n") : [r.resource]) {
      if (!safe(path)) continue;
      const media = document.createElement(video ? "video" : "img");
      media.className = "hubMedia " + kind;
      if (media instanceof HTMLVideoElement) {
        media.controls = true;
        media.playsInline = true;
        media.preload = "metadata";
        const key = "os:play:" + id;
        let last = 0;
        media.onloadedmetadata = () => {
          const at = Number(localStorage.getItem(key));
          if (at > 3 && at < media.duration - 3) media.currentTime = at;
        };
        media.ontimeupdate = () => {
          if (Date.now() - last > 3000 && !media.ended) {
            last = Date.now();
            localStorage.setItem(key, String(media.currentTime));
          }
        };
        media.onended = () => localStorage.removeItem(key);
        host.append(
          btn("처음부터", () => {
            media.currentTime = 0;
            localStorage.removeItem(key);
          }),
        );
      } else {
        media.loading = "lazy";
        media.alt = r.title;
      }
      media.src = safe(path);
      host.append(media);
    }
  } else if (safe(r.resource)) {
    const a = document.createElement("a");
    a.href = safe(r.resource);
    a.textContent = new URL(a.href).hostname + " 원문 ↗";
    a.rel = "noreferrer";
    a.target = "_blank";
    host.append(a);
  }
  const replies = document.createElement("div");
  host.append(replies);
  const response = forms ? "응답" : kind === "qa" ? "답변" : "댓글";
  const show = async () => {
    const { data, error } = await client
      .from("portal_letters")
      .select("*")
      .eq("entry", id)
      .order("created_at")
      .limit(300);
    if (error) {
      replies.textContent = "조회에 실패했습니다.";
      return;
    }
    replies.innerHTML = `<h3>${response} ${data.length}건</h3>`;
    for (const row of data) {
      const item = document.createElement("div");
      item.className = "hubBody";
      item.textContent =
        row.sender +
        " · " +
        new Date(row.created_at).toLocaleString("ko-KR") +
        "\n" +
        row.body;
      if (row.sender === me)
        item.append(
          btn("회수", async () => {
            if (confirm("회수할까요?")) {
              await client.from("portal_letters").delete().eq("id", row.id);
              show();
            }
          }),
        );
      replies.append(item);
    }
  };
  await show();
  if (forms && me === r.author)
    host.append(
      btn("응답 내려받기", async () => {
        const { data, error } = await client
          .from("portal_letters")
          .select("sender,created_at,body")
          .eq("entry", id)
          .order("created_at")
          .limit(300);
        if (error) {
          toast("응답 조회 실패");
          return;
        }
        const a = document.createElement("a");
        a.href = URL.createObjectURL(
          new Blob([JSON.stringify(data, null, 2)], {
            type: "application/json",
          }),
        );
        a.download = "responses-" + id + ".json";
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1500);
      }),
      "최근 조회 범위와 동일한 첫 300건",
    );
  const poll = async () => {
    if (!replies.isConnected) return;
    if (!document.hidden && !replies.contains(document.activeElement))
      await show();
    setTimeout(poll, 30000);
  };
  setTimeout(poll, 30000);
  if (!me) {
    host.append(btn("로그인", () => account()));
    return;
  }
  const f = document.createElement("form");
  f.className = "memberFields";
  const questions = forms
    ? r.body
        .split("\n")
        .filter((x: string) => x.trim())
        .slice(0, 20)
    : [response];
  for (const question of questions) {
    const label = document.createElement("label");
    label.textContent = question;
    const area = document.createElement("textarea");
    area.required = true;
    area.maxLength = 1500;
    label.append(area);
    f.append(label);
  }
  const send = document.createElement("button");
  send.textContent = forms ? "비공개 응답 제출" : response + " 공개 등록";
  send.className = "cloudPrimary";
  f.append(send);
  f.onsubmit = async (e) => {
    e.preventDefault();
    send.disabled = true;
    const body = Array.from(
      f.querySelectorAll("textarea"),
      (a, i) => (forms ? questions[i] + " → " : "") + a.value.trim(),
    ).join("\n");
    const { error } = await client
      .from("portal_letters")
      .insert({ channel: forms ? "response" : "comment", body, entry: id });
    send.disabled = false;
    if (error)
      toast(
        error.code === "23505" ? "이미 제출했습니다." : "등록하지 못했습니다.",
      );
    else {
      f.reset();
      show();
    }
  };
  host.append(f);
}
