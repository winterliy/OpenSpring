type Entry = { title: string; slug: string; lang: string; date: string };

export function directory(
  repos: Entry[],
  posts: { Title: string; desc: string }[],
) {
  const docs = new Map<string, string>();
  for (const { Title, desc } of posts)
    if (!docs.has(Title)) docs.set(Title, desc);
  const rows = repos.map((r) => {
    const desc = docs.get(r.title) || "";
    return {
      ...r,
      desc,
      available: docs.has(r.title),
      text: [r.slug, r.title, desc].join(" ").toLowerCase(),
    };
  });
  return (query: string, language: string) => {
    const q = query.trim().toLowerCase();
    return rows.filter(
      (r) => (!language || language === r.lang) && r.text.includes(q),
    );
  };
}
