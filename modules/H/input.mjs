import { readFile } from "node:fs/promises";

// The public rows are the final allowlist after crawler exclusions. Never
// publish a URL from the frontier alone, including stale entries after --restore.
export async function readPages(
  publicFile = "public/web-index.json",
  frontierFile = ".index-cache/frontier.json",
) {
  const pages = JSON.parse(await readFile(publicFile, "utf8"));
  if (!Array.isArray(pages)) throw Error("Invalid public web index");
  const approved = new Map(pages.map((page) => [page.url, page]));
  let frontier;
  try {
    frontier = JSON.parse(await readFile(frontierFile, "utf8"));
  } catch (error) {
    if (error.code === "ENOENT") return pages;
    throw error;
  }

  for (const [seed, state] of Object.entries(frontier)) {
    if (!state?.cache || !Array.isArray(state.rows)) continue;
    for (const row of state.rows) {
      const page = approved.get(row.url);
      if (!page || page.noindex || page.nosnippet || row.noindex || row.nosnippet)
        continue;
      if (page.title !== row.title || (page.summary ?? "") !== (row.summary ?? ""))
        continue;
      if (!URL.canParse(seed) || !URL.canParse(row.url)) continue;
      const url = new URL(row.url);
      if (url.protocol !== "https:" || url.origin !== new URL(seed).origin) continue;
      const body = state.cache[row.url]?.body;
      if (typeof body === "string" && body.trim()) page.body = body;
    }
  }
  return pages;
}
