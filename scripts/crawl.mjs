import { load } from "cheerio";
import robots from "robots-parser";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { setTimeout as delay } from "node:timers/promises";
const file = "public/web-index.json";
const agent = "OpenSpringBot";
const sites = [
  "https://winterliy.github.io/INAZINA/",
  "https://go.dev/doc/",
  "https://www.python.org/about/",
  "https://doc.rust-lang.org/book/",
  "https://developer.mozilla.org/ko/docs/Web/",
  "https://ko.react.dev/learn",
  "https://docs.github.com/ko/",
  "https://kubernetes.io/ko/docs/",
  "https://docs.djangoproject.com/ko/",
  "https://www.postgresql.org/docs/current/",
  "https://www.typescriptlang.org/docs/",
  "https://git-scm.com/book/ko/",
];
async function read(url) {
  const r = await fetch(url, {
    headers: {
      "user-agent": agent + "/1.0 (+https://winterliy.github.io/OpenSpring/)",
    },
    redirect: "error",
    signal: AbortSignal.timeout(6000),
  });
  if (url.endsWith("/robots.txt") && r.status === 404) return "";
  if (
    !r.ok ||
    !/^text\/(html|plain)/i.test(r.headers.get("content-type") || "")
  )
    throw Error("HTTP " + r.status);
  const chunks = [];
  let size = 0;
  for await (const chunk of r.body) {
    size += chunk.length;
    if (size > 1500000) throw Error("page size");
    chunks.push(chunk);
  }
  const html = Buffer.concat(chunks).toString();
  if (url.endsWith("/robots.txt")) return html;
  return { html, directives: r.headers.get("x-robots-tag") || "" };
}
await mkdir(".index-cache", { recursive: true });
const state = ".index-cache/frontier.json";
const previous = JSON.parse(await readFile(state, "utf8").catch(() => "{}"));
const initial = JSON.parse(await readFile(file, "utf8").catch(() => "[]"));
const next = {};
if (process.argv.includes("--restore")) {
  const restored = sites.flatMap(
    (seed) =>
      previous[seed]?.rows || initial.filter((x) => x.url.startsWith(seed)),
  );
  if (restored.length)
    await writeFile(file, JSON.stringify(restored, null, 2) + "\n");
  process.exit(0);
}
async function crawl(seed) {
  const old = previous[seed] || {
    queue: [seed],
    rows: initial.filter((x) => x.url.startsWith(seed)),
  };
  const valid = (url) =>
    url.startsWith(seed) && url.length <= 450 && !/[?#]/.test(url);
  const queue = new Set(old.queue.filter(valid));
  const rows = new Map(
    old.rows.filter((x) => valid(x.url)).map((x) => [x.url, x]),
  );
  if (!queue.size) queue.add(seed);
  const seen = new Set();
  const snapshot = () => {
    const items = Array.from(rows.values());
    next[seed] = { queue: [...queue], rows: items };
    return items;
  };
  try {
    const path = new URL("/robots.txt", seed).href;
    const rules = robots(path, await read(path));
    const wait = Math.max(2, rules.getCrawlDelay(agent) || 0);
    if (wait > 15) return snapshot();
    for (const url of rows.keys())
      if (!rules.isAllowed(url, agent)) rows.delete(url);
    for (const url of queue) {
      if (seen.size >= 40) break;
      queue.delete(url);
      if (!rules.isAllowed(url, agent) || seen.has(url)) continue;
      seen.add(url);
      await delay(wait * 1000);
      try {
        const { html, directives } = await read(url);
        const $ = load(html);
        const tags = (
          directives +
          " " +
          ($('meta[name="robots"],meta[name="openspringbot"]').attr(
            "content",
          ) || "")
        ).toLowerCase();
        const title = $("title").text().trim().slice(0, 160);
        rows.delete(url);
        if (title && !/noindex|none/.test(tags))
          rows.set(url, {
            url,
            title,
            summary: /nosnippet/.test(tags)
              ? ""
              : (
                  $('meta[name="description"]').attr("content") ||
                  $("h1,h2").slice(0, 4).text()
                )
                  .trim()
                  .replace(/\s+/g, " ")
                  .slice(0, 140),
          });
        if (/nofollow|none/.test(tags)) continue;
        for (const a of $("a[href]:not([rel~=nofollow])")) {
          if (queue.size >= 10000) break;
          try {
            let link = new URL($(a).attr("href"), url);
            link.hash = "";
            if (
              valid(link.href) &&
              !rows.has(link.href) &&
              !seen.has(link.href) &&
              !link.search &&
              /\/$|\.html$|\/[-\w]+$/.test(link.pathname)
            )
              queue.add(link.href);
          } catch {}
        }
      } catch (e) {
        console.warn(url, e.message);
        if (/HTTP (404|410)/.test(e.message)) rows.delete(url);
        if (/HTTP (429|503)/.test(e.message)) {
          queue.add(url);
          break;
        }
      }
    }
  } catch (e) {
    console.warn(seed, e.message);
    return snapshot();
  }
  console.log(seed, rows.size, queue.size);
  for (const url of rows.keys()) if (queue.size < 10000) queue.add(url);
  return snapshot();
}
const rows = (await Promise.all(sites.map(crawl))).flat();
if (!rows.length) throw Error("no index");
await writeFile(file, JSON.stringify(rows, null, 2) + "\n");

await writeFile(state, JSON.stringify(next));
