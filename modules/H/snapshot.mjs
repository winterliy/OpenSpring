import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, rename, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";

// Content-addressed files are safe to share across generations. Replace the
// catalog last, so interrupted writes never expose a partial generation.
async function replace(path, bytes) {
  const temp = path + "." + randomUUID() + ".part";
  try {
    await writeFile(temp, bytes, { flag: "wx" });
    await rename(temp, path);
  } finally {
    await unlink(temp).catch((error) => {
      if (error.code !== "ENOENT") throw error;
    });
  }
}

export async function writeGroup(out, name, rows) {
  rows.sort();
  const blocks = [];
  for (let i = 0; i < rows.length; i += 4096) {
    const batch = rows.slice(i, i + 4096);
    const content = batch.join("\n");
    const digest = createHash("sha256")
      .update(content)
      .digest("hex")
      .slice(0, 16);
    const path = name + "-" + digest + ".txt";
    const file = join(out, path);
    const previous = await readFile(file, "utf8").catch((error) => {
      if (error.code !== "ENOENT") throw error;
    });
    if (previous !== content) await replace(file, content);
    blocks.push([
      batch[0].split("\t", 1)[0],
      batch.at(-1).split("\t", 1)[0],
      path,
      batch.length,
    ]);
  }
  return { count: rows.length, blocks };
}

export function indexPages(pages) {
  const sources = Object.create(null);
  const postings = [];
  const seen = new Set();
  for (const page of pages) {
    if (page.noindex || !URL.canParse(page.url) || !page.title?.trim())
      continue;
    const url = new URL(page.url);
    if (url.protocol !== "https:" || url.username || url.password) continue;
    url.hash = "";
    if (seen.has(url.href)) continue;
    seen.add(url.href);
    const stats = (sources[url.host] ??= { titles: 0, bodies: 0 });
    stats.titles++;
    // Only explicit crawler-approved body text. A snippet is never a full body.
    if (page.nosnippet || typeof page.body !== "string") continue;
    const terms = new Set(
      page.body
        .normalize("NFC")
        .toLowerCase()
        .match(/[\p{L}\p{N}]+/gu),
    );
    const before = postings.length;
    const reference =
      "\t" + page.title.replace(/\s+/g, " ").trim() + "\t" + url.href;
    for (const term of terms) {
      if (term.length <= 255) postings.push(term + reference);
    }
    if (postings.length > before) stats.bodies++;
  }
  return { sources, postings };
}

async function validateFiles(out, json) {
  const manifest = JSON.parse(json);
  for (const name of ["wiki", "domains", "mdn", "body"]) {
    const group = manifest[name];
    if (name === "body" && !group) continue;
    if (!group?.count && name !== "body") throw Error("Empty " + name);
    let total = 0;
    for (const [lo, hi, path, size] of group.blocks) {
      if (!new RegExp("^" + name + "-[a-f0-9]{16}[.]txt$").test(path))
        throw Error("Invalid snapshot path");
      const text = await readFile(join(out, path), "utf8");
      const hash = createHash("sha256").update(text).digest("hex").slice(0, 16);
      const lines = text.split("\n");
      if (
        path !== name + "-" + hash + ".txt" ||
        (size != null && size !== lines.length) ||
        !lines[0].startsWith(lo + "\t") ||
        !lines.at(-1).startsWith(hi + "\t")
      )
        throw Error("Damaged shard " + path);
      total += lines.length;
    }
    if (total !== group.count) throw Error("Invalid count " + name);
  }
}

// Explicit operator action only. Never roll back automatically when a source
// has been removed by policy. Keep the previous manifest outside public/.
export async function restorePrevious(out, backupDir) {
  const json = await readFile(join(backupDir, "previous.json"), "utf8");
  await validateFiles(out, json);
  await replace(join(out, "catalog.json"), json);
}

export async function publish(out, titles, pages, backupDir) {
  for (const key of ["wiki", "domains", "mdn"]) {
    if (!titles[key]?.count || !titles[key].blocks.length)
      throw Error("missing title index: " + key);
  }
  const { sources, postings } = indexPages(pages);
  const body = await writeGroup(out, "body", postings);
  const data = { ...titles, body, sources };
  const target = join(out, "catalog.json");
  const json = JSON.stringify(data);
  const current = await readFile(target, "utf8").catch((e) => {
    if (e.code !== "ENOENT") throw e;
  });
  if (current === json) return sources;
  if (current && backupDir) {
    let canBackUp = true;
    try {
      await validateFiles(out, current);
    } catch {
      // Do not overwrite the last backup with an unusable generation.
      canBackUp = false;
      await validateFiles(out, json);
      console.warn("Invalid current index. Retaining previous backup.");
    }
    if (canBackUp) {
      await mkdir(backupDir, { recursive: true });
      await replace(join(backupDir, "previous.json"), current);
    }
  }
  await replace(target, json);
  return sources;
}
