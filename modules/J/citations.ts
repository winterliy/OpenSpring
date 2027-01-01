// Links cited on matching pages, never a search-provider ranking.
export function citations(payload: any, videos: boolean) {
  const pages = payload?.query?.pages;
  if (
    payload?.error ||
    (!pages &&
      payload?.query?.searchinfo?.totalhits !== 0 &&
      !payload?.batchcomplete &&
      payload?.batchcomplete !== "")
  )
    throw Error("검색 응답 오류");
  const seen = new Set<string>();
  const items: { title: string; url: string }[] = [];
  for (const page of Object.values<any>(pages ?? {}).sort(
    (a, b) => a.index - b.index,
  )) {
    if (typeof page?.title !== "string" || !Array.isArray(page.extlinks))
      continue;
    for (const ref of page.extlinks) {
      let url: URL;
      try {
        url = new URL(ref["*"]);
      } catch {
        continue;
      }
      if (url.protocol !== "https:" || url.username || url.password) continue;
      const host = url.hostname.replace(/^(www|m)\./, "");
      if (videos) {
        const id =
          host === "youtu.be"
            ? url.pathname.slice(1)
            : host === "youtube.com"
              ? url.pathname === "/watch"
                ? url.searchParams.get("v")
                : url.pathname.match(/^\/(?:shorts|embed|live)\/([\w-]+)$/)?.[1]
              : null;
        if (!id || !/^[\w-]{11}$/.test(id)) continue;
        url = new URL("https://www.youtube.com/watch?v=" + id);
      }
      url.hash = "";
      if (seen.has(url.href)) continue;
      seen.add(url.href);
      items.push({
        title:
          page.title +
          " · " +
          (videos ? "YouTube " + url.searchParams.get("v") : host),
        url: url.href,
      });
    }
  }
  return items;
}
export function citationPages(q: string, videos = false) {
  let cached: Promise<ReturnType<typeof citations>> | undefined;
  return async (page: number) => {
    if (!q.trim() || q.length > 100 || /@|\d[\d -]{7,}\d|https?:\/\//i.test(q))
      throw Error("검색어 확인");
    const params = new URLSearchParams({
      action: "query",
      format: "json",
      origin: "*",
      generator: "search",
      gsrsearch: q,
      gsrlimit: "5",
      prop: "extlinks",
      ellimit: "100",
    });
    cached ??= fetch("https://ko.wikipedia.org/w/api.php?" + params, {
      credentials: "omit",
      referrerPolicy: "no-referrer",
      signal: AbortSignal.timeout(10000),
    })
      .then(async (r) => {
        if (!r.ok) throw Error("연결 실패");
        return citations(await r.json(), videos);
      })
      .catch((err) => {
        cached = undefined;
        throw err;
      });
    const rows = await cached;
    return {
      items: rows.slice((page - 1) * 10, page * 10),
      more: rows.length > page * 10,
    };
  };
}
