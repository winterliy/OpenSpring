const valid = (s, max = 128) =>
  typeof s === "string" && s.length <= max && !!s.trim();
const eventOK = (e) =>
  e &&
  valid(e.id) &&
  valid(e.topic) &&
  valid(e.title, 300) &&
  Number.isSafeInteger(e.at) &&
  e.at >= 0;

// Feed only events already authorized by the current user's existing requests.
export function createInbox(userId, storage = localStorage) {
  if (!valid(userId)) throw new TypeError("로그인이 필요합니다.");
  const key = "os:inbox:v1:" + userId;
  const listeners = new Set();
  function load() {
    let data;
    try {
      data = JSON.parse(storage.getItem(key));
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error;
    }
    return {
      topics: Array.isArray(data?.topics)
        ? data.topics.filter((t) => valid(t))
        : [],
      muted: data?.muted === true,
      since: Object.fromEntries(
        Object.entries(data?.since || {}).filter(([, v]) =>
          Number.isSafeInteger(v),
        ),
      ),
      events: Array.isArray(data?.events)
        ? data.events.filter(eventOK).slice(0, 100)
        : [],
    };
  }
  let state = load();
  function update(fn) {
    const next = load();
    const changed = fn(next);
    if (changed) storage.setItem(key, JSON.stringify(next));
    state = next;
    if (changed) for (const notify of listeners) notify();
    return !!changed;
  }
  return {
    watch(fn) {
      listeners.add(fn);
      const sync = (e) => {
        if (e.key === key || e.key === null) {
          state = load();
          fn();
        }
      };
      globalThis.addEventListener?.("storage", sync);
      return () => {
        listeners.delete(fn);
        globalThis.removeEventListener?.("storage", sync);
      };
    },
    since: (t) => state.since[t] || 0,
    subscribed: (t) => state.topics.includes(t),
    muted: () => state.muted,
    subscribe: (t) =>
      update((s) => {
        if (!valid(t) || s.topics.includes(t)) return false;
        s.since[t] = Date.now();
        return s.topics.push(t);
      }),
    unsubscribe: (t) =>
      update((s) => {
        const i = s.topics.indexOf(t);
        if (i < 0) return false;
        delete s.since[t];
        s.topics.splice(i, 1);
        return true;
      }),
    mute: (flag) =>
      update((s) => {
        if (typeof flag !== "boolean" || s.muted === flag) return false;
        if (!flag) for (const topic of s.topics) s.since[topic] = Date.now();
        s.muted = flag;
        return true;
      }),
    ingest: (batch) =>
      update((s) => {
        if (s.muted || !Array.isArray(batch)) return false;
        const seen = new Set(s.events.map((e) => e.id));
        const topics = new Set(s.topics);
        const before = s.events.length;
        const original = new Set(seen);
        for (const e of batch) {
          if (!eventOK(e) || !topics.has(e.topic) || seen.has(e.id)) continue;
          seen.add(e.id);
          const { id, topic, title, at } = e;
          s.events.push({ id, topic, title, at, read: false });
        }
        if (before === s.events.length) return false;
        s.events.sort((a, b) => b.at - a.at);
        s.events.length = Math.min(100, s.events.length);
        return s.events.some((e) => !original.has(e.id));
      }),
    list: () => state.events.map((e) => ({ ...e })),
    unread: () => state.events.filter((e) => !e.read).length,
    markRead: (id) =>
      update((s) => {
        const event = s.events.find((e) => e.id === id);
        if (!event || event.read) return false;
        event.read = true;
        return true;
      }),
    readAll: () =>
      update((s) => {
        if (!s.events.some((e) => !e.read)) return false;
        for (const e of s.events) e.read = true;
        return true;
      }),
  };
}

// One in-flight read per signed-in feed. Cursor is advanced only after storage succeeds.
export function createFeed(inbox, fetchDelta) {
  let pending, cursor;
  const controller = new AbortController();
  return {
    stop: () => controller.abort(),
    refresh() {
      if (pending) return pending;
      if (controller.signal.aborted || inbox.muted())
        return Promise.resolve(false);
      pending = Promise.resolve()
        .then(() =>
          controller.signal.aborted
            ? null
            : fetchDelta(cursor, controller.signal),
        )
        .then((page) => {
          if (controller.signal.aborted || inbox.muted()) return false;
          if (!Array.isArray(page.events))
            throw new TypeError("잘못된 알림 목록");
          const changed = inbox.ingest(page.events);
          cursor = page.cursor;
          return changed;
        })
        .finally(() => {
          pending = undefined;
        });
      return pending;
    },
  };
}
