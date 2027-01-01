import { readFile, writeFile, mkdir } from "node:fs/promises";
import { crawl, restore, policy } from "../modules/G/crawler.mjs";
import exclusions from "../modules/G/exclusions.json" with { type: "json" };
import { estimate } from "../modules/G/cost.mjs";
import { publishRows } from "../modules/G/publish.mjs";
import scopes from "../modules/G/public-body-scopes.json" with { type: "json" };
const rate = Number(process.env.OPENSPRING_CRAWL_USD_PER_GIB || 0);
estimate([], rate);
const file = "public/web-index.json";
const state = ".index-cache/frontier.json";
const allow = policy(exclusions);
// Preserve checked-in legacy links without contacting GitHub at crawl or restore time.
const archived = [
  "https://winterliy.github.io/INAZINA/",
  "https://docs.github.com/ko/",
];
const sites = [
  "https://go.dev/doc/",
  "https://www.python.org/about/",
  "https://doc.rust-lang.org/book/",
  "https://developer.mozilla.org/ko/docs/Web/",
  "https://ko.react.dev/learn",
  "https://kubernetes.io/ko/docs/",
  "https://docs.djangoproject.com/ko/",
  "https://www.postgresql.org/docs/current/",
  "https://www.typescriptlang.org/docs/",
  "https://git-scm.com/book/ko/",
];

async function readJson(path, fallback) {
  try {
    return JSON.parse(await readFile(path, "utf8"));
  } catch (e) {
    if (e.code === "ENOENT") return fallback;
    throw e;
  }
}
const previous = await readJson(state, {});
const initial = await readJson(file, []);
const local = process.argv.includes("--restore");
const next = {};
const rows = archived.flatMap((seed) => [
  ...restore(seed, undefined, initial, allow).rows.values(),
]);
const groups = await Promise.all(
  sites.map(async (seed) => {
    if (local)
      return publishRows(
        [...restore(seed, previous[seed], initial, allow).rows.values()],
        previous[seed]?.cache,
        scopes,
      );
    const data = await crawl(seed, previous[seed], initial, allow);
    next[seed] = data;
    console.log(seed, data.stats);
    return publishRows(data.rows, data.cache, scopes);
  }),
);
rows.push(...groups.flat());
if (!local) {
  await mkdir(".index-cache", { recursive: true });
  const totals = estimate(
    Object.values(next).map((data) => data.stats),
    rate,
  );
  const report = {
    totals,
    publicRows: rows.length,
    publicBodies: rows.filter((r) => r.body).length,
    sources: Object.fromEntries(
      sites.map((seed, i) => [
        seed,
        {
          ...next[seed].stats,
          publicRows: groups[i].length,
          publicBodies: groups[i].filter((r) => r.body).length,
        },
      ]),
    ),
  };
  console.log("crawl estimate", report.totals);
  await writeFile(".index-cache/crawl-report.json", JSON.stringify(report));
  await writeFile(state, JSON.stringify(next));
}
await writeFile(file, JSON.stringify(rows) + "\n");
