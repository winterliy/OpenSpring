import { createHash } from "node:crypto";
import { load } from "cheerio";
import robots from "robots-parser";
import { setTimeout as delay } from "node:timers/promises";

const agent = "OpenSpringBot";
const maxSize = 1500000;
export function normalize(value, seed) {
  try {
    const base = new URL(seed),
      u = new URL(value, base);
    u.hash = "";
    const root = base.pathname;
    if (
      u.origin !== base.origin ||
      u.username ||
      u.password ||
      u.href.length > 450 ||
      u.href.includes("?") ||
      /%(?:2f|5c)/i.test(u.pathname)
    )
      return;
    if (
      u.pathname !== root &&
      !u.pathname.startsWith(root.endsWith("/") ? root : root + "/")
    )
      return;
    return u.href;
  } catch {
    return;
  }
}

export function policy(entries) {
  const excluded = entries.map((value) => {
    const url = new URL(value);
    if (
      url.protocol !== "https:" ||
      url.search ||
      url.hash ||
      url.username ||
      url.password
    )
      throw Error("Invalid exclusion");
    return url.href;
  });
  return (url) =>
    !excluded.some((x) => url === x || (x.endsWith("/") && url.startsWith(x)));
}

export function restore(seed, state, initial, allow) {
  const rows = new Map(),
    queue = new Set();
  for (const item of state?.rows ?? initial) {
    const url = normalize(item.url, seed);
    if (url && allow(url))
      rows.set(url, { url, title: item.title, summary: item.summary || "" });
  }
  for (const value of state?.queue ?? [seed]) {
    const url = normalize(value, seed);
    if (url && allow(url)) queue.add(url);
  }
  return { rows, queue };
}

function extract(html, header, url) {
  const $ = load(html);
  const tags = [header];
  $("meta[name]").each((_, el) => {
    if (/^(robots|openspringbot)$/i.test($(el).attr("name").trim()))
      tags.push($(el).attr("content") || "");
  });
  const directives = tags
    .join(" ")
    .toLowerCase()
    .split(/[\s,;]+/);
  const has = (...v) => v.some((x) => directives.includes(x));
  const links = [];
  if (!has("nofollow", "none"))
    for (const el of $("a[href]")) {
      if (/\bnofollow\b/i.test($(el).attr("rel") || "")) continue;
      try {
        links.push(new URL($(el).attr("href"), url).href);
      } catch {}
      if (links.length >= 10000) break;
    }
  const title = $("title").first().text().trim().slice(0, 160);
  if (!title || has("noindex", "none")) return { links };
  const limited =
    has("nosnippet", "noarchive") ||
    /max-snippet\s*:\s*\d/.test(directives.join(" "));
  let body = "",
    summary = "";
  if (!limited) {
    $(
      "script,style,nav,header,footer,form,aside,noscript,template,[hidden]",
    ).remove();
    const main = $("main,article,[role=main]").first();
    body = main
      .find("h1,h2,h3,p,li")
      .slice(0, 80)
      .map((_, el) => $(el).text())
      .get()
      .join(" ")
      .trim()
      .replace(/\s+/g, " ")
      .slice(0, 1200);
    summary = (
      $('meta[name="description"]').attr("content") ||
      $("h1,h2").slice(0, 4).text()
    )
      .trim()
      .replace(/\s+/g, " ")
      .slice(0, 140);
  }
  return { links, row: { url, title, summary }, body };
}

export async function crawl(
  seed,
  state,
  initial,
  allow,
  { request = fetch, sleep = delay, now = Date.now } = {},
) {
  const { rows, queue } = restore(seed, state, initial, allow);
  const cache = new Map(Object.entries(state?.cache ?? {}));
  const stats = {
    requests: 0,
    bytes: 0,
    unchanged: 0,
    failed: 0,
    bodyBytes: 0,
  };
  let retryAt = state?.retryAt || 0;
  function snapshot() {
    const saved = {};
    for (const url of rows.keys()) {
      const m = cache.get(url);
      if (m) {
        saved[url] = m;
        stats.bodyBytes += Buffer.byteLength(m.body || "");
      }
    }
    stats.rows = rows.size;
    return {
      queue: [...queue],
      rows: [...rows.values()],
      cache: saved,
      retryAt,
      stats,
    };
  }
  async function get(url, m) {
    const headers = { "user-agent": agent + "/1.1" };
    if (m?.etag) headers["if-none-match"] = m.etag;
    if (m?.modified) headers["if-modified-since"] = m.modified;
    const signal = AbortSignal.timeout(6000);
    stats.requests++;
    const r = await request(url, { headers, redirect: "error", signal });
    if ([429, 503].includes(r.status)) {
      const hint = r.headers.get("retry-after");
      const time =
        hint && /^\d+$/.test(hint)
          ? now() + Number(hint) * 1000
          : Date.parse(hint || "");
      retryAt = Math.max(now() + 60000, Number.isFinite(time) ? time : 0);
    }
    if (!r.ok) {
      await r.body?.cancel();
      return { status: r.status, headers: r.headers };
    }
    if (
      r.status !== 200 ||
      !/^text\/(html|plain)\b/i.test(r.headers.get("content-type") || "") ||
      Number(r.headers.get("content-length")) > maxSize
    ) {
      await r.body?.cancel();
      throw Error("invalid response");
    }
    const chunks = [];
    let size = 0;
    for await (const chunk of r.body) {
      stats.bytes += chunk.length;
      size += chunk.length;
      if (size > maxSize) throw Error("page size");
      chunks.push(chunk);
    }
    return {
      status: r.status,
      headers: r.headers,
      text: Buffer.concat(chunks).toString(),
    };
  }
  if (retryAt > now()) return snapshot();
  retryAt = 0;
  const path = new URL("/robots.txt", seed).href;
  let rules;
  try {
    const r = await get(path);
    if (r.status !== 200 && r.status !== 404) throw Error("robots unavailable");
    rules = robots(path, r.text || "");
  } catch {
    stats.failed++;
    return snapshot();
  }
  const permitted = (url) => allow(url) && rules.isAllowed(url, agent) === true;
  for (const url of rows.keys()) if (!permitted(url)) rows.delete(url);
  for (const url of queue) if (!permitted(url)) queue.delete(url);
  const wait = Math.max(2, rules.getCrawlDelay(agent) || 0);
  if (wait > 15) return snapshot();
  if (!queue.size && permitted(seed)) queue.add(seed);
  const pending = new Set();
  const seen = new Set();
  for (const url of queue) {
    if (seen.size >= 40) break;
    queue.delete(url);
    seen.add(url);
    await sleep(wait * 1000);
    try {
      const m = rows.has(url) ? cache.get(url) : undefined;
      const { status, headers, text } = await get(url, m);
      if ([404, 410, 401, 403].includes(status)) {
        rows.delete(url);
        continue;
      }
      const header = headers.get("x-robots-tag") || "";
      if (status === 304 && m) {
        stats.unchanged++;
        if (
          /\b(noindex|none)\b/i.test(header) ||
          /\b(no-store|private)\b/i.test(headers.get("cache-control") || "")
        )
          rows.delete(url);
        else if (/nosnippet|noarchive|max-snippet/i.test(header)) {
          rows.get(url).summary = "";
          cache.delete(url);
        }
        continue;
      }
      if (status !== 200) throw Error("response");
      const restricted = /\b(no-store|private)\b/i.test(
        headers.get("cache-control") || "",
      );
      if (restricted) {
        rows.delete(url);
        continue;
      }
      const { row, body, links } = extract(text, header, url);
      if (row) {
        rows.set(url, row);
        cache.set(url, {
          body,
          digest: body
            ? createHash("sha256").update(text).digest("hex")
            : undefined,
          etag: headers.get("etag"),
          modified: headers.get("last-modified"),
        });
      } else rows.delete(url);
      for (const link of links) {
        if (queue.size >= 10000) break;
        const target = normalize(link, seed);
        if (
          target &&
          !rows.has(target) &&
          !seen.has(target) &&
          permitted(target) &&
          /\/$|\.html$|\/[-\w]+$/.test(new URL(target).pathname)
        )
          queue.add(target);
      }
    } catch {
      stats.failed++;
      pending.add(url);
      if (retryAt) break;
    }
  }
  for (const url of pending) queue.add(url);
  if (permitted(seed) && !rows.has(seed)) queue.add(seed);
  for (const url of rows.keys()) if (queue.size < 10000) queue.add(url);
  return snapshot();
}
