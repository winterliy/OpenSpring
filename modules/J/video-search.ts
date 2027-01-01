export type Video = { id: string; title: string; doc?: string };
type Page = { videos: Video[]; next?: string; previous?: string };
type Source = { Title: string; desc: string; body: string };
const pattern =
  /(?:\[youtube\(|youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^ \n]*?&)?v=|shorts\/|embed\/|live\/))([\w-]{11})(?![\w-])/gi;

export function localVideos(posts: Source[], query: string): Video[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const pasted = new Set(Array.from(query.matchAll(pattern), (m) => m[1]));
  const videos = new Map<string, Video>();
  for (const post of posts) {
    const body = post.body;
    for (const m of body.matchAll(pattern)) {
      const id = m[1];
      if (videos.has(id)) continue;
      const at = m.index!;
      const end = body.indexOf("\n", at);
      const line = body.slice(
        body.lastIndexOf("\n", at) + 1,
        end < 0 ? body.length : end,
      );
      const context = [
        post.Title,
        post.desc,
        line,
        body.slice(Math.max(0, at - 100), at + 150),
      ]
        .join(" ")
        .toLowerCase();
      if (pasted.has(id) || words.every((word) => context.includes(word))) {
        const caption = line.split("|", 2)[1]?.trim().slice(0, 160);
        videos.set(id, { id, title: caption || post.Title, doc: post.Title });
      }
    }
  }
  // A pasted URL can use a different YouTube host than the source document.
  for (const id of pasted) {
    if (!videos.has(id)) videos.set(id, { id, title: id });
  }
  return [...videos.values()];
}

// Memory-only, scoped to this tab. Never persist queries, API keys or page tokens.
const pages = new Map<string, { expires: number; result: Promise<Page> }>();
export function videoPage(term: string, token: string, key: string) {
  const id = JSON.stringify([term, token, key]);
  const existing = pages.get(id);
  if (existing && existing.expires > Date.now()) return existing.result;
  pages.delete(id);
  if (pages.size >= 24) pages.delete(pages.keys().next().value!);
  const result = requestPage(term, token, key).catch((error) => {
    if (pages.get(id)?.result === result) pages.delete(id);
    throw error;
  });
  pages.set(id, { expires: Date.now() + 90000, result });
  return result;
}

async function requestPage(
  term: string,
  token: string,
  key: string,
): Promise<Page> {
  const params = new URLSearchParams({
    part: "snippet",
    type: "video",
    videoEmbeddable: "true",
    q: term,
    maxResults: "10",
    relevanceLanguage: "ko",
    key,
    fields: "nextPageToken,prevPageToken,items(id/videoId,snippet/title)",
  });
  if (token) params.set("pageToken", token);
  const response = await fetch(
    "https://www.googleapis.com/youtube/v3/search?" + params,
    {
      signal: AbortSignal.timeout(12000),
      credentials: "omit",
    },
  );
  if (!response.ok) throw Error("YouTube " + response.status);
  const data = await response.json();
  if (!Array.isArray(data?.items)) throw Error("Invalid YouTube response");
  const unique = new Map<string, Video>();
  for (const item of data.items) {
    const id = item?.id?.videoId;
    const title = item?.snippet?.title;
    if (
      typeof id === "string" &&
      /^[\w-]{11}$/.test(id) &&
      typeof title === "string" &&
      !unique.has(id)
    )
      unique.set(id, { id, title });
  }
  return {
    videos: [...unique.values()],
    next:
      typeof data.nextPageToken === "string" ? data.nextPageToken : undefined,
    previous:
      typeof data.prevPageToken === "string" ? data.prevPageToken : undefined,
  };
}
