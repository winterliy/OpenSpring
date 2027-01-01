// One snapshot per loadWiki result. Rebuild when replacing the document list.
type Page = { Title: string; aliases: string[]; cats: string[] };
export function documentIndex<T extends Page>(
  posts: T[],
  references: (doc: T) => string[],
) {
  const titles = new Map<string, T>(),
    names = new Map<string, T>();
  const categories = new Map<string, number>();
  const incoming = new Map<string, T[]>();
  const order = new Map<T, number>();
  for (const [i, p] of posts.entries()) {
    order.set(p, i);
    if (!titles.has(p.Title)) titles.set(p.Title, p);
    for (const name of [p.Title, ...p.aliases])
      if (!names.has(name)) names.set(name, p);
    for (const c of new Set(p.cats))
      categories.set(c, (categories.get(c) ?? 0) + 1);
    for (const name of new Set(references(p))) {
      const sources = incoming.get(name);
      if (sources) sources.push(p);
      else incoming.set(name, [p]);
    }
  }
  const backlinks = (p: T) => {
    const direct = incoming.get(p.Title) ?? [];
    if (!p.aliases.length) return direct;
    const sources = new Set(direct);
    for (const a of p.aliases)
      for (const source of incoming.get(a) ?? []) sources.add(source);
    return [...sources].sort((a, b) => order.get(a)! - order.get(b)!);
  };
  return {
    titles,
    names,
    categories,
    incoming,
    backlinks,
    missing: [...incoming.keys()].filter((t) => !names.has(t)),
    lookup: (t: string) => titles.get(t) ?? names.get(t),
  };
}
