import { streamingEnabled } from "./limits";
import { client, account, currentMember } from "./cloud";
import { btn, toast, modal } from "./blocks";
import { esc, url } from "./wiki";
import { saveButton } from "./planner";
import { names } from "./catalog";
import { avatar, tone } from "./spaces";
import { empty, gate } from "./shell";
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
/** 상품 본문 첫 줄의 "45000원"을 가격으로 떼어 낸다. */
function priced(body: string) {
  const [first, ...rest] = body.split("\n"),
    won = first.match(/^(\d+)원$/);
  return won
    ? { price: Number(won[1]).toLocaleString() + "원", text: rest.join("\n") }
    : { price: "", text: body };
}
const day = (s: string) => new Date(s).toLocaleDateString("ko-KR");
function safe(raw: string) {
  try {
    const u = new URL(raw);
    return u.protocol === "https:" && !u.username && !u.password ? u.href : "";
  } catch {
    return "";
  }
}
export async function publish(
  host: HTMLElement,
  kind: string,
  id: string,
  head?: HTMLElement,
) {
  const video = ["series", "clip"].includes(kind),
    comic = kind === "webtoon",
    product = ["market", "shop"].includes(kind),
    forms = kind === "forms";
  const label = names[kind];
  const who = currentMember() ? await client.rpc("portal_identity") : null;
  const me = who?.data;
  function edit(old?: Entry) {
    if (!currentMember()) return account();
    if (!me) return toast("인증 상태와 활동 권한을 확인하세요.");
    const d = modal(label + (old ? " 수정" : " 등록"), "member");
    const f = document.createElement("form");
    f.className = "memberFields";
    const resources =
      video || comic || ["ads", "education", "news", "food"].includes(kind);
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
      if (kind === "live" && raw && !new URL(raw).pathname.endsWith(".m3u8")) {
        msg.value = "공개 .m3u8 재생 주소를 입력하세요.";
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
    const covers = ["series", "clip", "live", "novel", "webtoon"].includes(
      kind,
    );
    list.className = product
      ? "productGrid"
      : covers
        ? "coverGrid"
        : "entryRows";
    query.placeholder = label + " 검색";
    query.setAttribute("aria-label", query.placeholder);
    query.type = "search";
    bar.append(query);
    const add = btn(kind === "live" ? "방송 소개 등록" : label + " 등록", () =>
      edit(),
    );
    add.className = "primary";
    (head || bar).append(add);
    list.append(empty("불러오는 중…"));
    host.append(bar, list);
    const { data, error } = await client
      .from("portal_entries")
      .select("*")
      .eq("kind", kind)
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) {
      list.replaceChildren(empty("목록을 불러오지 못했습니다."));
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
        const a = document.createElement("a"),
          { price, text } = product
            ? priced(r.body)
            : { price: "", text: r.body };
        a.href = "#" + kind + "/" + r.id;
        a.className = product ? "product" : covers ? "cover" : "entryRow";
        const title = `<strong>${esc(r.title)}</strong>`,
          by = `<small>${esc(r.author)} · ${day(r.created_at)}</small>`,
          excerpt = `<span>${esc(text.slice(0, 160))}</span>`;
        a.innerHTML = product
          ? `${price ? "<b>" + price + "</b>" : ""}${title}${excerpt}${by}`
          : covers
            ? `<i class="art" aria-hidden="true" style="--tone:${tone(r.title)}">${esc([...r.title][0] || "")}</i>` +
              title +
              by
            : title +
              (forms
                ? `<span>질문 ${r.body.split("\n").filter((x) => x.trim()).length}개</span>`
                : excerpt) +
              by;
        list.append(a);
      }
      if (!list.childElementCount)
        list.append(
          empty(
            data.length
              ? "최근 100건에 일치하는 글이 없습니다."
              : "아직 등록된 글이 없습니다.",
          ),
        );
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
    const back = document.createElement("a");
    back.href = "#" + kind;
    back.textContent = label + " 목록으로";
    host.append(empty("게시물을 찾지 못했습니다.", back));
    return;
  }
  const { price, text: content } = product
    ? priced(r.body)
    : { price: "", text: r.body };
  document.title = r.title + " · " + label + " · OpenSpring";
  host.classList.add("entryView");
  host.innerHTML = `<a class="entryBack" href="#${kind}">← ${esc(label)} 목록</a><h1>${esc(r.title)}</h1>${price ? `<p class="entryPrice">${price}</p>` : ""}<div class="entryBy">${avatar(r.author, "blog")}<span><strong>${esc(r.author)}</strong><small>${new Date(r.created_at).toLocaleString("ko-KR", { dateStyle: "medium", timeStyle: "short" })}</small></span><div class="sbar"></div></div>`;
  const bar = host.querySelector(".sbar")!;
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
  if (kind === "live" && !streamingEnabled) {
    const start = btn("방송 시작 중지됨", () => {});
    start.disabled = true;
    start.className = "entryPlay";
    host.append(start);
  } else if (
    kind === "live" &&
    safe(r.resource) &&
    new URL(r.resource).pathname.endsWith(".m3u8")
  ) {
    const player = document.createElement("video");
    player.controls = true;
    player.playsInline = true;
    player.className = "hubMedia";
    player.hidden = true;
    const status = document.createElement("output");
    const play = btn(
      "라이브 시청 · " + new URL(r.resource).hostname,
      async () => {
        play.disabled = true;
        player.hidden = false;
        const fail = () => {
          status.value =
            "재생할 수 없습니다. 방송 상태와 재생 주소를 확인하세요.";
          play.disabled = false;
        };
        let dispose = () => {};
        player.onerror = fail;
        try {
          if (player.canPlayType("application/vnd.apple.mpegurl"))
            player.src = r.resource;
          else {
            const { default: Hls } = await import("hls.js");
            if (!Hls.isSupported() || !host.isConnected) return fail();
            const hls = new Hls({
              enableWorker: true,
              xhrSetup: (_xhr, path) => {
                if (!safe(path)) throw Error("HTTPS required");
              },
            });
            dispose = () => hls.destroy();
            hls.on(Hls.Events.ERROR, (_, event) => {
              if (event.fatal) {
                dispose();
                fail();
              }
            });
            hls.loadSource(r.resource);
            hls.attachMedia(player);
          }
          window.addEventListener(
            "hashchange",
            () => {
              dispose();
              player.pause();
              player.removeAttribute("src");
              player.load();
            },
            { once: true },
          );
          await player.play().catch(() => {
            status.value = "재생 버튼을 누르세요.";
          });
        } catch {
          dispose();
          fail();
        }
      },
    );
    play.className = "primary entryPlay";
    host.append(play, player, status);
  } else if (kind === "live" && host.isConnected) {
    const { studio } = await import("./broadcast");
    if (host.isConnected) studio(host, r, me);
  }
  const text = document.createElement("p");
  text.className = "entryBody";
  text.textContent = content;
  if (!forms && !video) host.append(text);
  if (kind === "food")
    host.insertAdjacentHTML(
      "beforeend",
      `<a class="entryLink" href="#places/${url(r.title)}">지도에서 찾기 →</a>`,
    );
  if (comic || video) {
    for (const path of comic ? r.resource.split("\n") : [r.resource]) {
      if (!safe(path)) continue;
      const media = document.createElement(video ? "video" : "img");
      let again: HTMLElement | undefined;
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
        again = document.createElement("div");
        again.className = "quiet entryAgain";
        again.append(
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
      if (again) host.append(again);
    }
  } else if (!product && kind !== "live" && safe(r.resource)) {
    const a = document.createElement("a");
    a.className = "entryLink";
    a.href = safe(r.resource);
    a.textContent = new URL(a.href).hostname + " 원문 ↗";
    a.rel = "noreferrer";
    a.target = "_blank";
    host.append(a);
  }
  if (video) host.append(text);
  const replies = document.createElement("div");
  replies.className = "replies";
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
      replies.replaceChildren(empty("조회에 실패했습니다."));
      return;
    }
    replies.innerHTML = `<h2>${response} ${data.length}건</h2>`;
    const accepted =
      kind === "qa"
        ? (
            await client
              .from("accepted_replies")
              .select("reply")
              .eq("question", id)
              .maybeSingle()
          ).data?.reply
        : null;
    if (forms && me === r.author && data.length) {
      const report = document.createElement("details"),
        summary = document.createElement("summary");
      summary.textContent = "문항별 응답 집계";
      report.append(summary);
      const groups = new Map<string, Map<string, number>>();
      for (const row of data)
        for (const line of String(row.body).split("\n")) {
          const [key, value] = line.split(" → ");
          if (!key || !value) continue;
          if (!groups.has(key)) groups.set(key, new Map());
          const counts = groups.get(key)!;
          counts.set(value, (counts.get(value) || 0) + 1);
        }
      for (const [key, counts] of groups) {
        const block = document.createElement("p");
        block.textContent =
          key +
          " · " +
          Array.from(counts)
            .sort((a, b) => b[1] - a[1])
            .map(([name, n]) => name + " (" + n + ")")
            .join(", ");
        report.append(block);
      }
      replies.append(report);
    }
    for (const row of data) {
      const item = document.createElement("div");
      item.className = "hubBody";
      item.innerHTML = `<div><strong>${esc(row.sender)}</strong><small>${new Date(row.created_at).toLocaleString("ko-KR", { dateStyle: "medium", timeStyle: "short" })}</small></div><p>${esc(row.body)}</p>`;
      if (accepted === row.id) item.prepend("✓ 채택된 답변");
      if (kind === "qa" && me === r.author && row.sender !== me)
        item.append(
          btn(accepted === row.id ? "채택 취소" : "답변 채택", async () => {
            const { error } = await client.rpc("accept_reply", {
              question_id: id,
              reply_id: accepted === row.id ? null : row.id,
            });
            if (error) toast("채택을 변경할 수 없습니다.");
            else await show();
          }),
        );
      if (row.sender === me)
        item.firstElementChild!.append(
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
  if (forms && me === r.author) {
    const saver = document.createElement("div"),
      limit = document.createElement("small");
    saver.className = "entrySave";
    limit.textContent = "최근 300건까지 저장합니다.";
    saver.append(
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
      limit,
    );
    host.append(saver);
  }
  const poll = async () => {
    if (!replies.isConnected) return;
    if (!document.hidden && !replies.contains(document.activeElement))
      await show();
    setTimeout(poll, 30000);
  };
  setTimeout(poll, 30000);
  if (!me) {
    if (forms)
      replies.insertAdjacentHTML(
        "beforebegin",
        `<ol class="entryQuestions">${r.body
          .split("\n")
          .filter((x: string) => x.trim())
          .map((x: string) => "<li>" + esc(x) + "</li>")
          .join("")}</ol>`,
      );
    host.append(gate(`로그인하면 ${response}을 남길 수 있습니다.`));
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
    const parts = question.split("|").map((x: string) => x.trim());
    if (forms && parts.length > 2 && ["단일", "복수"].includes(parts[0])) {
      label.textContent = parts[1];
      area.hidden = true;
      area.required = false;
      const controls: HTMLInputElement[] = [];
      for (const option of parts.slice(2)) {
        const control = document.createElement("input"),
          caption = document.createElement("span");
        control.type = parts[0] === "단일" ? "radio" : "checkbox";
        control.name = "item" + f.childElementCount;
        control.value = option;
        controls.push(control);
        control.onchange = () => {
          area.value = controls
            .filter((c) => c.checked)
            .map((c) => c.value)
            .join(", ");
        };
        caption.append(control, option);
        label.append(caption);
      }
    }
    label.append(area);
    f.append(label);
  }
  const send = document.createElement("button");
  send.textContent = forms ? "비공개 응답 제출" : response + " 공개 등록";
  send.className = "cloudPrimary";
  f.append(send);
  f.onsubmit = async (e) => {
    e.preventDefault();
    if (
      forms &&
      Array.from(f.querySelectorAll("textarea")).some((t) => !t.value.trim())
    ) {
      toast("모든 문항에 응답하세요.");
      return;
    }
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
  if (forms) replies.before(f);
  else host.append(f);
}
