export type Field = "likes" | "subscriptions" | "playlist";
export type State = Record<Field, string[]> & {
  schedules: Record<string, string>;
};
const max = 500;

export function readState(raw: string | null): State {
  let data: Partial<State> = {};
  try {
    const value = JSON.parse(raw || "{}");
    if (value && typeof value === "object") data = value;
  } catch {
    /* A corrupt preference must not break the feed. */
  }
  function items(key: Field) {
    const list = data[key];
    return Array.isArray(list)
      ? [
          ...new Set(
            list.filter(
              (v) => typeof v === "string" && v.trim() && v.length <= 256,
            ),
          ),
        ].slice(0, max)
      : [];
  }
  const schedules: Record<string, string> = {};
  for (const [id, date] of Object.entries(
    (!Array.isArray(data.schedules) && data.schedules) || {},
  ).slice(0, max)) {
    if (
      /^[a-z0-9-]{1,80}$/i.test(id) &&
      typeof date === "string" &&
      /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(date) &&
      Number.isFinite(Date.parse(date + "Z")) &&
      new Date(date + "Z").toISOString().slice(0, 16) === date
    )
      schedules[id] = date;
  }
  return {
    subscriptions: items("subscriptions"),
    playlist: items("playlist"),
    likes: items("likes"),
    schedules,
  };
}

export function toggle(state: State, field: Field, value: string): State {
  const old = state[field];
  const next = old.includes(value)
    ? old.filter((v) => v !== value)
    : [value, ...old].slice(0, max);
  return { ...state, [field]: next };
}

export function rank<T extends { id: string; author: string }>(
  rows: T[],
  state: State,
): T[] {
  const likes = new Set(state.likes);
  const followed = new Set(state.subscriptions);
  const seen = new Set<string>();
  const creators = new Set<string>();
  const unique = rows.filter((row) => {
    if (seen.has(row.id)) return false;
    seen.add(row.id);
    if (likes.has(row.id)) creators.add(row.author);
    return true;
  });
  const groups: T[][] = [[], [], []];
  for (const row of unique) {
    groups[
      followed.has(row.author) ? 0 : creators.has(row.author) ? 1 : 2
    ].push(row);
  }
  return groups.flat();
}

export function mediaURL(raw: string): string {
  try {
    const u = new URL(raw);
    if (
      u.protocol !== "https:" ||
      u.username ||
      u.password ||
      /\.(m3u8|mpd)(?:[;/]|$)/i.test(decodeURIComponent(u.pathname))
    )
      return "";
    return u.href;
  } catch {
    return "";
  }
}

// List-only projection. Keep body for the existing full-text client filter.
export const videoListColumns = "id,author,title,body,resource,created_at";
