import { episodeFields, readingControls } from "./modules/T/controls";
import { episodeBook } from "./modules/T/public-episodes";
import { productDescription, stockPanel } from "./modules/U/commerce";
import { setNewsRows } from "./modules/W/news";
import { appendTerms, reputation } from "./modules/R/knowledge";
import {
  parseForm,
  fields,
  summarize,
  visibleResponses,
  type Question,
} from "./modules/R/forms";
import { lesson, learn } from "./modules/R/education";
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
  const memberId = currentMember()?.id;
  let me = "";
  let identity: PromiseLike<unknown> | undefined;
  async function identify() {
    if (!memberId || memberId !== currentMember()?.id) return;
    identity ??= client.rpc("portal_identity").then(({ data, error }) => {
      if (error) identity = undefined;
      else if (currentMember()?.id === memberId) me = data;
    });
    await identity;
  }
  if (kind === "news") setNewsRows([]);
  if (id) await identify();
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
    const episodeTitle = !old && (comic || kind === "novel")
      ? episodeFields(f, title)
      : () => title.value.trim();
    if (kind === "qa" || kind === "expert")
      body.placeholder =
        "[[용어]]를 입력하면 내부 문서와 지식백과 검색으로 연결됩니다.";
    if (forms || kind === "education") {
      const hint = document.createElement("small");
      hint.textContent = forms
        ? "한 줄에 한 문항을 작성하세요. 예시 단일|참석|예|아니요 또는 복수|요일|월|수. 조건부 질문은 ?1=예|희망 시간 형식으로 작성합니다. ?1=예|?2=월|설명은 두 조건 모두 충족해야 표시됩니다."
        : "시험은 한 줄에 시험|질문|정답 번호|보기1|보기2 형식으로 추가하세요. 정답은 공개 자료에 포함됩니다.";
      body.parentElement!.after(hint);
    }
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
      let publicTitle: string;
      try {
        publicTitle = episodeTitle();
        if (forms) parseForm(body.value);
        if (kind === "education") lesson(body.value);
      } catch (error) {
        msg.value = (error as Error).message;
        return;
      }
      const entry = {
        title: publicTitle,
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
    const add = btn(
      kind === "live" ? "방송 소개 등록" : label + " 등록",
      () =>
        void identify().then(() => {
          if (host.isConnected) edit();
        }),
    );
    add.className = "primary";
    (head || bar).append(add);
    list.append(empty("불러오는 중…"));
    host.append(bar, list);
    const entries = client.from("portal_entries");
    const rows = kind === "news"
      ? entries.select("id,title,author,created_at,body,resource,updated_at")
      : entries.select("id,title,author,created_at,body");
    const { data, error } = await rows
      .eq("kind", kind)
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) {
      list.replaceChildren(empty("목록을 불러오지 못했습니다."));
      return;
    }
    if (kind === "news" && list.isConnected) setNewsRows(data as Entry[]);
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
          excerpt = `<span>${esc((product ? productDescription(text) : text).slice(0, 160))}</span>`;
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
    .select("id,title,author,created_at,updated_at,resource,body")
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
  text.textContent = product ? productDescription(content) : content;
  const episode = comic || kind === "novel" ? document.createElement("section") : null;
  if (episode) {
    if (memberId && currentMember()?.id === memberId) {
      const book = episodeBook(comic ? "webtoon" : "novel", r);
      host.append(readingControls(book, memberId, episode));
    }
    host.append(episode);
  }
  if (!forms && !video) (episode ?? host).append(text);
  if (product) stockPanel(host, { ...r, kind });
  if (kind === "education") {
    try {
      text.textContent = learn(
        host,
        content,
        "os:lesson:" +
          [currentMember()?.id || "guest", id, r.updated_at].join(":"),
      );
    } catch {
      host.append(empty("시험 형식을 확인하세요."));
    }
  }
  const profiles = reputation(async (sender) => {
    const result = await client
      .from("accepted_replies")
      .select("question,portal_letters!inner(),portal_entries(title)", {
        count: "exact",
      })
      .eq("portal_letters.sender", sender)
      .order("question")
      .limit(5)
      .overrideTypes<
        { question: string; portal_entries: { title: string } | null }[],
        { merge: false }
      >();
    if (result.error || result.count === null)
      throw Error("채택 기록 조회 실패");
    return {
      count: result.count,
      questions: result.data.flatMap((row) =>
        row.portal_entries
          ? [{ id: row.question, title: row.portal_entries.title }]
          : [],
      ),
    };
  });
  if (kind === "qa" || kind === "expert") {
    if (kind === "expert") bar.append(profiles.control(r.author));
    const related = document.createElement("nav");
    related.className = "sbar";
    related.setAttribute("aria-label", "관련 지식");
    related.innerHTML =
      '<a href="#search/' +
      url(r.title) +
      '">내부 용어·문서 검색</a><a href="#encyclopedia/' +
      url(r.title) +
      '">지식백과 검색</a>';
    host.append(related);
    appendTerms(host, r.title + "\n" + content);
  }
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
      (episode ?? host).append(media);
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
  let qs: Question[] = [];
  if (forms) {
    try {
      qs = parseForm(r.body);
    } catch {
      replies.append(empty("기존 폼 형식입니다. 조건부 분기 없이 표시합니다."));
      qs = r.body
        .split("\n")
        .filter((line: string) => line.trim())
        .slice(0, 20)
        .map((raw: string) => ({
          raw,
          title: raw,
          multiple: false,
          options: [],
        }));
    }
  }
  const viewer = currentMember()?.id;
  const owner = forms && !!me && me === r.author;
  let snapshot: { sender: string; created_at: string; body: string }[] | null =
    null;
  let version = 0;
  const show = async () => {
    if (forms && !me) return;
    const ticket = ++version;
    const query = client
      .from("portal_letters")
      .select(
        kind === "qa"
          ? "id,sender,body,created_at,accepted_replies(question)"
          : "id,sender,body,created_at",
      )
      .eq("entry", id)
      .eq("channel", forms ? "response" : "comment");
    if (forms && !owner) query.eq("sender", me);
    type Reply = {
      id: string;
      sender: string;
      body: string;
      created_at: string;
      accepted_replies?: { question: string } | null;
    };
    const { data: rows, error } = await query
      .order("created_at", { ascending: !forms })
      .limit(forms && !owner ? 1 : 300)
      .overrideTypes<Reply[], { merge: false }>();
    if (
      ticket !== version ||
      !replies.isConnected ||
      currentMember()?.id !== viewer
    )
      return;
    if (error || !rows) {
      snapshot = null;
      replies.replaceChildren(empty("조회에 실패했습니다."));
      return;
    }
    const data = forms ? visibleResponses(rows, me, r.author) : rows;
    if (owner)
      snapshot = data.map(({ sender, body, created_at }) => ({
        sender,
        body,
        created_at,
      }));
    replies.innerHTML = `<h2>${forms ? (owner ? "최근 응답" : "내 응답") : response} ${data.length}건</h2>`;
    const accepted =
      kind === "qa"
        ? data.find((row) => row.accepted_replies?.question === id)?.id
        : null;
    if (owner && data.length) {
      const report = document.createElement("details"),
        summary = document.createElement("summary");
      summary.textContent = "문항별 응답 집계";
      report.append(summary);
      const groups = summarize(qs, data);
      for (const [index, counts] of groups.entries()) {
        if (!counts.size) continue;
        const key = qs[index].title;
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
    const shown = new Set<string>();
    for (const row of data) {
      const item = document.createElement("div");
      item.className = "hubBody";
      item.innerHTML = `<div><strong>${esc(row.sender)}</strong><small>${new Date(row.created_at).toLocaleString("ko-KR", { dateStyle: "medium", timeStyle: "short" })}</small></div><p>${esc(row.body)}</p>`;
      if (accepted === row.id) item.prepend("✓ 채택된 답변");
      if (kind === "qa" && row.sender !== r.author && !shown.has(row.sender)) {
        shown.add(row.sender);
        item.append(profiles.control(row.sender));
      }
      if (kind === "qa" || kind === "expert") appendTerms(item, row.body);
      if (kind === "qa" && me === r.author && row.sender !== me)
        item.append(
          btn(accepted === row.id ? "채택 취소" : "답변 채택", async () => {
            const { error } = await client.rpc("accept_reply", {
              question_id: id,
              reply_id: accepted === row.id ? null : row.id,
            });
            if (error) toast("채택을 변경할 수 없습니다.");
            else {
              profiles.clear();
              await show();
            }
          }),
        );
      if (row.sender === me)
        item.firstElementChild!.append(
          btn("회수", async () => {
            if (confirm("회수할까요?")) {
              const result = await client
                .from("portal_letters")
                .delete()
                .eq("id", row.id);
              if (result.error) return toast("회수하지 못했습니다.");
              profiles.clear();
              show();
            }
          }),
        );
      replies.append(item);
    }
  };
  await show();
  if (owner) {
    const saver = document.createElement("div"),
      limit = document.createElement("small");
    saver.className = "entrySave";
    limit.textContent = "화면에 표시한 최근 300건까지 저장합니다.";
    saver.append(
      btn("응답 내려받기", () => {
        if (!snapshot || currentMember()?.id !== viewer)
          return toast("응답을 다시 확인하세요.");
        const data = snapshot;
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
  if (!forms || me)
    replies.before(
      btn(response + " 새로고침", () => {
        profiles.clear();
        void show();
      }),
    );
  if (!forms) {
    const poll = async () => {
      if (!replies.isConnected || currentMember()?.id !== viewer) return;
      if (
        !document.hidden &&
        !replies.contains(document.activeElement) &&
        !replies.querySelector("details[open]") &&
        replies.getBoundingClientRect().top < window.innerHeight &&
        replies.getBoundingClientRect().bottom > 0
      )
        await show();
      setTimeout(poll, 30000);
    };
    setTimeout(poll, 30000);
  }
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
  const collect = forms ? fields(f, qs) : null;
  if (!forms) {
    const label = document.createElement("label"),
      area = document.createElement("textarea");
    label.textContent = response;
    if (kind === "qa" || kind === "expert")
      area.placeholder = "[[용어]]로 내부 문서를 연결할 수 있습니다.";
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
    if (send.disabled || viewer !== currentMember()?.id) return;
    let body: string;
    try {
      body = collect ? collect() : f.querySelector("textarea")!.value.trim();
    } catch (error) {
      toast((error as Error).message);
      return;
    }
    if (!body) return;
    send.disabled = true;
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
