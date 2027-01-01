import { client } from "../../cloud";
import { readState, videoListColumns } from "./model";

export type VideoRow = {
  id: string;
  author: string;
  title: string;
  resource: string;
  body: string;
  created_at: string;
};

const uuid = /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i;

export async function loadRows(
  kind: "series" | "clip" | "live",
  userId: string | null,
  signal: AbortSignal,
  selected = "",
): Promise<VideoRow[]> {
  const rows = new Map<string, VideoRow>();
  const load = async (ids?: string[]) => {
    signal.throwIfAborted();
    const query = client
      .from("portal_entries")
      .select(videoListColumns)
      .eq("kind", kind);
    const page = ids
      ? query.in("id", ids)
      : query
          .order("created_at", { ascending: false })
          .order("id", { ascending: false })
          .limit(100);
    const { data, error } = await page.abortSignal(signal);
    signal.throwIfAborted();
    if (error) throw error;
    for (const row of (data ?? []) as VideoRow[]) {
      if (!rows.has(row.id)) rows.set(row.id, row);
    }
  };
  await load();

  let state;
  try {
    const scope = userId ? "member:" + userId : "guest";
    state = readState(
      (userId ? localStorage : sessionStorage).getItem("os:videos:v1:" + scope),
    );
  } catch {
    state = readState(null);
  }
  const saved =
    kind === "live"
      ? [selected.toLowerCase(), ...Object.keys(state.schedules)]
      : [...state.playlist, ...state.likes];
  const missing = [...new Set(saved)].filter(
    (id) => uuid.test(id) && !rows.has(id),
  );
  // Bound URL length and avoid one PostgREST request per saved item.
  for (let i = 0; i < missing.length; i += 40)
    await load(missing.slice(i, i + 40));
  if (!missing.length) return [...rows.values()];
  return [...rows.values()].sort(
    (a, b) =>
      b.created_at.localeCompare(a.created_at) || b.id.localeCompare(a.id),
  );
}
