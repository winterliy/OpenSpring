type Page = { Title: string; aliases: readonly string[]; body: string };
type State = { title: string; removed: boolean; destination: string | null };
type Route = {
  status: "live" | "removed" | "missing" | "cycle" | "ambiguous";
  title: string;
  path: string[];
};

// Build from a single snapshot. Rebuild after a move, deletion or restore.
export function historyIndex(
  posts: readonly Page[],
  states: readonly State[] = [],
) {
  const titles = new Set(posts.map((p) => p.Title));
  const removed = new Set<string>();
  const aliases = new Map<string, string | null>();
  const redirects = new Map<string, string>();
  const incoming = new Map<string, string[]>();
  for (const p of posts) {
    const target = /^#(?:redirect|넘겨주기)\s+(.+)/i.exec(p.body)?.[1];
    if (target)
      redirects.set(
        p.Title,
        target
          .trim()
          .replace(/^\[\[(.+)\]\]$/, "$1")
          .split(/[|#]/)[0]
          .trim(),
      );
    for (const alias of p.aliases) {
      const old = aliases.get(alias);
      aliases.set(alias, old === undefined || old === p.Title ? p.Title : null);
    }
  }
  for (const state of states) {
    if (state.removed) {
      removed.add(state.title);
      redirects.delete(state.title);
    } else if (state.destination) {
      titles.add(state.title);
      redirects.set(state.title, state.destination);
    }
  }
  const canonical = (name: string) =>
    titles.has(name) || removed.has(name) || !aliases.has(name)
      ? name
      : (aliases.get(name) ?? null);
  for (const [source, raw] of redirects) {
    const target = canonical(raw);
    if (!target) continue;
    const refs = incoming.get(target) ?? [];
    refs.push(source);
    incoming.set(target, refs);
  }
  function resolve(query: string): Route {
    const path: string[] = [];
    const seen = new Set<string>();
    let raw = query;
    for (;;) {
      const title = canonical(raw);
      if (title === null) return { status: "ambiguous", title: raw, path };
      if (seen.has(title)) return { status: "cycle", title, path };
      path.push(title);
      seen.add(title);
      if (removed.has(title)) return { status: "removed", title, path };
      if (!titles.has(title)) return { status: "missing", title, path };
      const next = redirects.get(title);
      if (next === undefined) return { status: "live", title, path };
      raw = next;
    }
  }
  function predecessors(query: string) {
    const start = canonical(query);
    if (!start || resolve(start).status !== "live") return [];
    const queue = [start];
    const seen = new Set(queue);
    for (let i = 0; i < queue.length; i++) {
      for (const title of incoming.get(queue[i]) ?? []) {
        if (!seen.has(title)) {
          queue.push(title);
          seen.add(title);
        }
      }
    }
    return queue.slice(1);
  }
  return { resolve, predecessors };
}
