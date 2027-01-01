import fs from "node:fs/promises";
import { syncBuiltinESMExports } from "node:module";
import { readPages } from "./input.mjs";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, stat } from "node:fs/promises";
import { join } from "node:path";
import {
  indexPages,
  publish,
  restorePrevious,
  writeGroup,
} from "./snapshot.mjs";
import { catalog, sourceCounts, findTitles } from "../../bulk.ts";

const out = await mkdtemp(join(import.meta.dirname, ".fixture-"));
const original = globalThis.fetch;
try {
  const real = JSON.parse(await readFile("public/web-index.json", "utf8"));
  const { sources } = indexPages(real);
  console.table(sources);
  const titles = {};
  for (const name of ["wiki", "domains", "mdn"])
    titles[name] = await writeGroup(out, name, ["test\tTest\t/ko/docs/Test"]);
  const pages = [
    { url: "https://a.test/1", title: "첫 문서", body: "서울 서울 데이터" },
    { url: "https://a.test/1#link", title: "같은 문서", body: "서울" },
    { url: "https://a.test/2", title: "둘째", summary: "서울" },
    { url: "https://a.test/3", title: "제외", body: "서울", noindex: true },
    { url: "https://b.test/", title: "제외", body: "서울", nosnippet: true },
    { url: "https://c.test/", title: "세 번째", body: "서울 공원" },
  ];
  const publicFile = join(out, "web-index.json");
  const frontier = join(out, "frontier.json");
  const rows = pages.map(({ body, ...row }) => row);
  await fs.writeFile(publicFile, JSON.stringify(rows));
  assert.deepEqual(await readPages(publicFile, frontier), rows);
  const cache = Object.fromEntries(
    pages.map(({ url, body }) => [url, { body }]),
  );
  await fs.writeFile(
    frontier,
    JSON.stringify({
      "https://a.test/": {
        rows: [rows[0], { ...rows[2], title: "stale" }, rows[3], rows[5]],
        cache,
      },
    }),
  );
  const joined = await readPages(publicFile, frontier);
  assert.deepEqual(
    joined.filter((row) => row.body),
    [pages[0]],
  );
  const counts = await publish(out, titles, pages);
  assert.deepEqual(counts["a.test"], { titles: 2, bodies: 1 });
  assert.deepEqual(counts["b.test"], { titles: 1, bodies: 0 });
  const before = await readFile(join(out, "catalog.json"), "utf8");
  const file = join(out, JSON.parse(before).body.blocks[0][2]);
  const time = (await stat(file)).mtimeMs;
  await publish(out, titles, pages);
  assert.equal((await stat(file)).mtimeMs, time);
  await assert.rejects(publish(out, { ...titles, mdn: null }, pages));
  // An invalid source must not overwrite the published manifest.
  await assert.rejects(publish(out, titles, null));
  const rename = fs.rename;
  try {
    fs.rename = async (from, to) => {
      if (to === join(out, "catalog.json"))
        throw new Error("mock rename failure");
      return rename(from, to);
    };
    syncBuiltinESMExports();
    await assert.rejects(
      publish(out, titles, pages.slice(0, 1)),
      /mock rename failure/,
    );
  } finally {
    fs.rename = rename;
    syncBuiltinESMExports();
  }
  assert.equal(await readFile(join(out, "catalog.json"), "utf8"), before);
  const backup = join(out, "test-backup");
  await publish(out, titles, pages.slice(0, 1), backup);
  const after = await readFile(join(out, "catalog.json"), "utf8");
  assert.notEqual(after, before);
  const valid = await readFile(file);
  await fs.writeFile(file, "damaged");
  await assert.rejects(restorePrevious(out, backup), /Damaged shard/);
  assert.equal(await readFile(join(out, "catalog.json"), "utf8"), after);
  await fs.writeFile(file, valid);
  await restorePrevious(out, backup);
  assert.equal(await readFile(join(out, "catalog.json"), "utf8"), before);
  await fs.writeFile(join(backup, "previous.json"), after);
  // A corrupt old-only shard must not block publishing a healthy generation.
  await fs.writeFile(file, "damaged");
  await assert.rejects(
    publish(out, { ...titles, wiki: { ...titles.wiki, count: 999 } }, pages.slice(0, 1), backup),
    /Invalid count/,
  );
  assert.equal(await readFile(join(out, "catalog.json"), "utf8"), before);
  await publish(out, titles, pages.slice(0, 1), backup);
  assert.equal(await readFile(join(out, "catalog.json"), "utf8"), after);
  assert.equal(await readFile(join(backup, "previous.json"), "utf8"), after);
  await fs.writeFile(file, valid);
  await publish(out, titles, pages, backup);
  const loads = [];
  globalThis.fetch = async (path) => {
    assert.match(path, /^\.\/web\/(catalog\.json|body-[a-f0-9]+\.txt)$/);
    loads.push(path);
    return new Response(await readFile(join(out, path.slice(6))));
  };
  assert.deepEqual(await catalog(), titles);
  assert.deepEqual((await sourceCounts())["a.test"], counts["a.test"]);
  assert.equal(
    (await findTitles("body", "서울", 1, 1))[0].url,
    "https://a.test/1",
  );
  assert.deepEqual(await findTitles("body", "서울 공원", 3), [
    { title: "세 번째", url: "https://c.test/" },
  ]);
  assert.deepEqual(await findTitles("body", "서울 공원", 3, 1), []);
  assert.equal(loads.length, 2);
  console.log("Snapshot, source counts and body queries OK");
} finally {
  globalThis.fetch = original;
  await rm(out, { recursive: true, force: true });
}
