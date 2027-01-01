// topics is a Map of stable topic IDs to public display labels.
export function mountInbox(host, inbox, topics) {
  const root = document.createElement("section");
  root.setAttribute("aria-label", "통합 알림함");
  function add(tag, text, parent = root) {
    const el = document.createElement(tag);
    el.textContent = text;
    parent.append(el);
    return el;
  }
  function button(label, action, parent) {
    const el = add("button", label, parent);
    el.type = "button";
    el.onclick = () => {
      error.textContent = "";
      try { action(); }
      catch { error.textContent = "저장 공간을 확인하고 다시 시도하세요."; }
    };
    return el;
  }

  const heading = add("h2", "");
  add("p", "이 브라우저에 최근 알림 100개를 보관합니다. 수신을 중단해도 이전 알림은 남습니다.");
  const settings = add("fieldset", "");
  add("legend", "수신 설정", settings);
  const mute = button("전체 수신 거부", () => inbox.mute(!inbox.muted()), settings);
  const subscriptions = new Map();
  for (const [id, label] of topics) {
    subscriptions.set(id, button(label + " 구독", () =>
      inbox.subscribed(id) ? inbox.unsubscribe(id) : inbox.subscribe(id), settings));
  }
  const settingsHint = add("p", "", settings);
  const controls = add("div", "");
  const topic = add("select", "", add("label", "주제 ", controls));
  add("option", "전체 주제", topic).value = "";
  for (const [id, label] of topics) add("option", label, topic).value = id;
  const unread = add("input", "", add("label", "안 읽은 알림만 ", controls));
  unread.type = "checkbox";
  const readAll = button("모두 읽음", () => inbox.readAll(), controls);
  const error = add("p", "");
  error.setAttribute("role", "alert");
  const summary = add("p", "");
  summary.setAttribute("role", "status");
  const list = add("ol", "");
  list.setAttribute("aria-label", "알림 목록");
  const date = new Intl.DateTimeFormat("ko-KR", {dateStyle:"medium",timeStyle:"short"});

  function paint() {
    const active = document.activeElement;
    const previous = [...list.querySelectorAll("button")].indexOf(active);
    const muted = inbox.muted();
    const count = inbox.unread();
    const filtered = unread.checked || !!topic.value;
    heading.textContent = "알림함 · 안 읽은 알림 " + count;
    mute.setAttribute("aria-pressed", String(muted));
    mute.textContent = muted ? "전체 수신 거부 켜짐" : "전체 수신 거부";
    for (const [id, el] of subscriptions) {
      const on = inbox.subscribed(id);
      el.setAttribute("aria-pressed", String(on));
      el.textContent = topics.get(id) + (on ? " 구독 중" : " 구독");
    }
    settingsHint.textContent = muted ? "모든 주제의 새 알림을 받지 않습니다." :
      [...topics.keys()].some(id => inbox.subscribed(id)) ? "" : "알림을 받을 주제를 구독하세요.";
    settingsHint.hidden = !settingsHint.textContent;
    // Never mark hidden items while a filter is active.
    readAll.hidden = filtered;
    readAll.disabled = !count;
    const items = inbox.list().filter(e =>
      (!topic.value || e.topic === topic.value) && (!unread.checked || !e.read));
    summary.textContent = items.length ? "표시 중 " + items.length + "건 · 전체 미확인 " + count + "건" :
      filtered ? "조건에 맞는 알림이 없습니다. 필터를 변경해 보세요." : "받은 알림이 없습니다.";
    const rows = document.createDocumentFragment();
    for (const e of items) {
      const row = add("li", "", rows);
      const when = new Date(e.at);
      add("small", (topics.get(e.topic) || e.topic) +
        (Number.isFinite(when.getTime()) ? " · " + date.format(when) : ""), row);
      add("p", e.title, row);
      if (e.read) add("span", "읽음", row);
      else {
        const mark = button("읽음 표시", () => inbox.markRead(e.id), row);
        mark.dataset.id = e.id;
        mark.setAttribute("aria-label", "읽음 표시 · " + e.title);
      }
    }
    list.replaceChildren(rows);
    list.hidden = !items.length;
    if (previous !== -1) {
      const buttons = [...list.querySelectorAll("button")];
      (buttons.find(el => el.dataset.id === active.dataset.id) ||
        buttons[previous] || buttons.at(-1) || unread).focus();
    } else if (active === readAll && readAll.disabled) unread.focus();
  }
  topic.onchange = unread.onchange = paint;
  host.replaceChildren(root);
  paint();
  const off = inbox.watch(paint);
  return () => { off(); root.remove(); };
}
