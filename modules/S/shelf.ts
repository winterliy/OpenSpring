import { mediaURL, rank, readState, toggle } from "./model";
import type { Field, State } from "./model";

type Row = {
  id: string;
  author: string;
  title: string;
  body: string;
  resource: string;
};
type Kind = "series" | "clip";

function node<K extends keyof HTMLElementTagNameMap>(tag: K, label = "") {
  const element = document.createElement(tag);
  element.textContent = label;
  return element;
}

function action(label: string, run: () => void) {
  const el = node("button", label);
  el.type = "button";
  el.onclick = run;
  return el;
}

function preferences(userId: string, notice: HTMLElement) {
  const key = "os:videos:v1:" + (userId ? "member:" + userId : "guest");
  const read = () => {
    try {
      return readState((userId ? localStorage : sessionStorage).getItem(key));
    } catch {
      notice.textContent = "브라우저 저장소를 사용할 수 없습니다.";
      return readState(null);
    }
  };
  const save = (update: (s: State) => State) => {
    try {
      const next = update(
        readState((userId ? localStorage : sessionStorage).getItem(key)),
      );
      (userId ? localStorage : sessionStorage).setItem(
        key,
        JSON.stringify(next),
      );
      notice.textContent = "이 기기에 저장했습니다.";
      return next;
    } catch {
      notice.textContent =
        "저장하지 못했습니다. 브라우저 저장 공간을 확인하세요.";
      return null;
    }
  };
  return { read, save };
}

// Pass the list response through unchanged. Filtering, sorting and playback need no extra DB calls.
export function mountShelf(
  list: HTMLElement,
  query: HTMLInputElement,
  rows: Row[],
  kind: Kind,
  userId: string,
  standalone = false,
) {
  const panel = node("section"),
    bar = node("div"),
    feed = node("div"),
    notice = node("output");
  const channel = node("select"),
    view = node("select");
  const prefs = preferences(userId, notice);
  bar.className = "sbar";
  view.setAttribute("aria-label", "영상 보기");
  channel.setAttribute("aria-label", "채널");
  const clips = kind === "clip";
  view.add(new Option("최신순", "default"));
  if (standalone) view.remove(0);
  if (clips) view.add(new Option("세로 피드", "feed"));
  view.add(new Option("추천", "recommended"));
  view.add(new Option("구독 채널", "subscriptions"));
  view.add(new Option("재생목록", "playlist"));
  view.add(new Option("좋아요", "likes"));
  channel.add(new Option("모든 채널", ""));
  for (const name of new Set(rows.map((r) => r.author)))
    channel.add(new Option(name, name));
  const hint = node(
    "small",
    "최근 목록 기준 · 구독과 반응은 이 기기에 저장됩니다.",
  );
  bar.append(view, channel);
  panel.append(bar, hint, notice, feed);
  list.before(panel);

  let active: HTMLVideoElement | undefined;
  function unload() {
    if (!active) return;
    active.pause();
    active.removeAttribute("src");
    active.load();
    active.remove();
    active = undefined;
  }
  // Pause playback when a clip leaves the viewport.
  const observer =
    typeof IntersectionObserver === "function"
      ? new IntersectionObserver((entries) => {
          for (const e of entries)
            if (!e.isIntersecting && active && e.target === active)
              active.pause();
        })
      : null;
  const changePlayer = (row: Row, holder: HTMLElement) => {
    const url = mediaURL(row.resource);
    if (!url) {
      notice.textContent = "재생 가능한 영상 주소가 없습니다.";
      return;
    }
    if (active?.parentElement === holder) {
      active.focus();
      return;
    }
    observer?.disconnect();
    unload();
    const player = node("video");
    active = player;
    player.className = "hubMedia " + kind;
    player.controls = player.playsInline = true;
    player.preload = "none";
    player.setAttribute("aria-label", row.title);
    player.src = url;
    holder.append(player);
    observer?.observe(player);
    void player.play().catch(() => {
      if (active === player)
        notice.textContent = "재생 버튼을 누르거나 영상 주소를 확인하세요.";
    });
  };
  function draw() {
    observer?.disconnect();
    unload();
    feed.replaceChildren();
    const mode = view.value;
    list.hidden = mode !== "default" || !!channel.value;
    if (!list.hidden) return;
    const state = prefs.read();
    const term = query.value.trim().toLowerCase();
    const ordered = rank(
      rows,
      mode === "recommended" ? state : readState(null),
    );
    const ids =
      mode === "playlist"
        ? state.playlist
        : mode === "likes"
          ? state.likes
          : null;
    const byId = new Map(ordered.map((row) => [row.id, row]));
    const selection = ids ? ids.flatMap((id) => byId.get(id) || []) : ordered;
    const visible = selection.filter(
      (row) =>
        (!channel.value || channel.value === row.author) &&
        (mode !== "subscriptions" ||
          state.subscriptions.includes(row.author)) &&
        (!term ||
          [row.title, row.body, row.author]
            .join(" ")
            .toLowerCase()
            .includes(term)),
    );
    if (!visible.length) {
      feed.append(node("p", "최근 목록에서 조건에 맞는 영상이 없습니다."));
      return;
    }
    if (clips) {
      feed.style.maxHeight = "75dvh";
      feed.style.overflowY = "auto";
      feed.style.scrollSnapType = "y proximity";
      feed.tabIndex = 0;
      feed.setAttribute("aria-label", "숏폼 세로 피드");
    }
    const followers = new Map<string, Array<(state: State) => void>>();
    for (const row of visible) {
      const item = node("article"),
        link = node("a", row.title),
        controls = node("div"),
        holder = node("div");
      item.className = "hubBody";
      item.style.scrollSnapAlign = "start";
      link.href = "#" + kind + "/" + encodeURIComponent(row.id);
      controls.className = "sbar";
      const creator = action(row.author, () => {
        channel.value = row.author;
        draw();
      });
      function addToggle(
        field: Field,
        value: string,
        label: string,
        selected: string,
      ) {
        const button = action(label, () => {
          const next = prefs.save((s) => toggle(s, field, value));
          if (!next) return;
          if (mode === field && !next[field].includes(value)) {
            draw();
            view.focus();
          } else if (field === "subscriptions") {
            for (const refresh of followers.get(value) || []) refresh(next);
          } else update(next);
        });
        function update(s: State) {
          const on = s[field].includes(value);
          button.setAttribute("aria-pressed", String(on));
          button.textContent = on ? selected : label;
        }
        update(state);
        if (field === "subscriptions") {
          const channelButtons = followers.get(value) || [];
          channelButtons.push(update);
          followers.set(value, channelButtons);
        }
        controls.append(button);
      }
      controls.append(action("재생", () => changePlayer(row, holder)));
      addToggle("subscriptions", row.author, "구독", "구독 중");
      addToggle("playlist", row.id, "목록에 저장", "목록에서 삭제");
      addToggle("likes", row.id, "좋아요", "좋아요 취소");
      item.append(link, creator, holder, controls);
      feed.append(item);
    }
    feed.scrollTop = 0;
  }
  query.addEventListener("input", draw);
  view.onchange = channel.onchange = draw;
  // A route replacement discards the list. Release the active decoder immediately.
  const cleanup = () => {
    observer?.disconnect();
    unload();
  };
  window.addEventListener("hashchange", cleanup, { once: true });
  if (standalone) draw();
  return () => {
    cleanup();
    query.removeEventListener("input", draw);
    window.removeEventListener("hashchange", cleanup);
    panel.remove();
  };
}

export function mountSchedule(
  host: HTMLElement,
  entry: { id: string; author: string },
  me: string,
  userId: string,
) {
  if (!userId || !me || entry.author !== me) return;
  const form = node("form"),
    label = node("label", "방송 준비 일정 · 이 기기에만 저장");
  const input = node("input"),
    notice = node("output");
  const prefs = preferences(userId, notice);
  form.className = "sbar";
  input.type = "datetime-local";
  input.required = true;
  input.value = prefs.read().schedules[entry.id] || "";
  label.append(input);
  const save = node("button", "일정 저장");
  save.type = "submit";
  form.onsubmit = (e) => {
    e.preventDefault();
    if (!input.reportValidity()) return;
    if (!(Date.parse(input.value) > Date.now())) {
      notice.textContent = "현재보다 늦은 시간을 선택하세요.";
      return;
    }
    prefs.save((s) => {
      const schedules = {
        [entry.id]: input.value,
        ...Object.fromEntries(
          Object.entries(s.schedules)
            .filter(([id]) => id !== entry.id)
            .slice(0, 499),
        ),
      };
      return { ...s, schedules };
    });
  };
  form.append(
    label,
    save,
    action("일정 취소", () => {
      if (
        prefs.save((s) => {
          delete s.schedules[entry.id];
          return s;
        })
      )
        input.value = "";
    }),
    notice,
  );
  host.append(
    form,
    node(
      "small",
      "일정에 맞춰 자동 송출되지 않습니다. 대화는 아래 댓글을 이용하세요.",
    ),
  );
}
