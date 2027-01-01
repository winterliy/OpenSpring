import { gunzipSync } from "node:zlib";
import { mkdir, readFile, stat, rename } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { readPages } from "../modules/H/input.mjs";
import {
  publish,
  restorePrevious,
  writeGroup,
} from "../modules/H/snapshot.mjs";

const out = "public/web",
  cache = ".index-cache/";
await mkdir(out, { recursive: true });
await mkdir(cache, { recursive: true });
if (process.argv.includes("--restore-previous")) {
  await restorePrevious(out, cache);
  console.log("Restored verified previous search index");
  process.exit(0);
}
const sources = [
  [
    "ko.gz",
    "https://dumps.wikimedia.org/kowiki/latest/kowiki-latest-all-titles-in-ns0.gz",
  ],
  ["domains.csv", "https://downloads.majestic.com/majestic_million.csv"],
  ["mdn.json", "https://developer.mozilla.org/ko/search-index.json"],
  ["en.json", "https://developer.mozilla.org/en-US/search-index.json"],
];
async function get([file, url]) {
  const path = cache + file;
  const saved = await stat(path).catch(() => null);
  if (!saved || Date.now() - saved.mtimeMs > 7 * 86400000) {
    try {
      execFileSync("curl", [
        "-fsSL",
        "--proto",
        "=https",
        "--proto-redir",
        "=https",
        "--max-time",
        "150",
        "--retry",
        "1",
        "--max-filesize",
        "145000000",
        url,
        "-o",
        path + ".part",
      ]);
      const probe = await readFile(path + ".part");
      if (file === "ko.gz") {
        if (
          !gunzipSync(probe, { maxOutputLength: 150000000 })
            .toString()
            .startsWith("page_title")
        )
          throw Error(file);
      } else if (file === "domains.csv") {
        if (
          probe.length < 40000000 ||
          !probe
            .toString("ascii", 0, 40)
            .startsWith("GlobalRank,TldRank,Domain")
        )
          throw Error(file);
      } else if (!Array.isArray(JSON.parse(probe))) throw Error(file);
      await rename(path + ".part", path);
    } catch (e) {
      if (!saved) throw e;
      console.warn("Using previous snapshot", file);
    }
  }
  return readFile(path);
}
const manifest = {};
const normalize = (s) =>
  s
    .normalize("NFC")
    .toLowerCase()
    .replace(/[\s_]+/g, "");
async function emit(name, items) {
  const rows = [];
  for (const value of items) {
    const title = value.split("\t", 1)[0];
    const key = normalize(title);
    if (key) rows.push(key + "\t" + value);
  }
  manifest[name] = await writeGroup(out, name, rows);
  console.log(name, rows.length);
}
async function wiki() {
  const titles = gunzipSync(await get(sources[0]), {
    maxOutputLength: 150000000,
  })
    .toString()
    .split("\n");
  if (titles.shift() !== "page_title" || titles.length < 1000000)
    throw Error("invalid title dump");
  await emit(
    "wiki",
    titles.filter((t) => t && !/[\t\r]/.test(t) && t.length <= 255),
  );
}
async function domains() {
  const names = [];
  for (const line of (await get(sources[1])).toString().split("\n")) {
    const name = line.split(",", 3)[2]?.toLowerCase();
    if (
      name &&
      name.length < 254 &&
      /^(?:[a-z0-9][a-z0-9-]{0,62}\.)+(?:[a-z]{2,63}|xn--[a-z0-9-]{2,59})$/.test(
        name,
      )
    )
      names.push(name);
  }
  if (names.length < 900000) throw Error("incomplete domain snapshot");
  await emit("domains", names);
}
await wiki();
await domains();
const docs = [];
for (const entry of sources.slice(2)) {
  for (const { title, url } of JSON.parse(await get(entry))) {
    if (
      typeof title === "string" &&
      /^\/(?:ko|en-US)\/docs\/[^\s\\]+$/.test(url)
    )
      docs.push(title.replace(/\s+/g, " ") + "\t" + url);
  }
}
await emit("mdn", docs);
const pages = await readPages();
const counts = await publish(out, manifest, pages, cache);
console.table(counts);
