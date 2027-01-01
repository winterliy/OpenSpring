import { load } from "cheerio";
import robots from "robots-parser";
import { readFile, writeFile } from "node:fs/promises";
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
  return Buffer.concat(chunks).toString();
}
const previous = JSON.parse(await readFile(file, "utf8").catch(() => "[]"));
async function crawl(seed) {
  const queue = new Set([seed]),
    rows = [];
  try {
    const path = new URL("/robots.txt", seed).href;
    const rules = robots(path, await read(path));
    const wait = Math.max(2, rules.getCrawlDelay(agent) || 0);
    if (wait > 15) return previous.filter((x) => x.url.startsWith(seed));
    for (const url of queue) {
      if (!rules.isAllowed(url, agent)) continue;
      await delay(wait * 1000);
      try {
        const $ = load(await read(url));
        const tags = (
          $('meta[name="robots"]').attr("content") || ""
        ).toLowerCase();
        const title = $("title").text().trim().slice(0, 160);
        if (title && !/noindex|none/.test(tags))
          rows.push({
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
          if (queue.size >= 24) break;
          try {
            let link = new URL($(a).attr("href"), url);
            link.hash = "";
            if (
              link.href.startsWith(seed) &&
              !link.search &&
              /\/$|\.html$|\/[-\w]+$/.test(link.pathname)
            )
              queue.add(link.href);
          } catch {}
        }
      } catch (e) {
        console.warn(url, e.message);
      }
    }
  } catch (e) {
    console.warn(seed, e.message);
    return previous.filter((x) => x.url.startsWith(seed));
  }
  console.log(seed, rows.length);
  return rows.length ? rows : previous.filter((x) => x.url.startsWith(seed));
}
const rows = (await Promise.all(sites.map(crawl))).flat();
if (!rows.length) throw Error("no index");
await writeFile(file, JSON.stringify(rows, null, 2) + "\n");
