import { readFileSync, writeFileSync } from "node:fs";
import MiniSearch from "minisearch";
const index = new MiniSearch({ fields: ["title", "body"], idField: "title" });
index.addAll(
  JSON.parse(readFileSync("public/posts.json", "utf8")).map((p) => ({
    title: p.Title,
    body: p.Source,
  })),
);
writeFileSync("public/search-index.json", JSON.stringify(index));
import { execFileSync } from "node:child_process";
const log = execFileSync(
  "git",
  [
    "-c",
    "core.quotePath=false",
    "log",
    "-300",
    "--format=%x1e%H%x1f%cI%x1f%an%x1f%s",
    "--name-status",
    "-M",
    "-C",
    "--",
    "posts",
  ],
  { encoding: "utf8" },
);
const changes = [];
for (const entry of log.split("\x1e").filter(Boolean)) {
  const [meta, ...paths] = entry.split("\n");
  const [hash, date, author, summary] = meta.split("\x1f");
  if (!/^[a-f0-9]{40}$/.test(hash)) continue;
  for (const change of paths.filter((x) => x.endsWith(".ispr"))) {
    const [code, ...names] = change.split("\t");
    const type =
      { A: "생성", R: "이동", M: "수정", D: "삭제", C: "복사" }[code[0]] ||
      "기타";
    changes.push({
      hash,
      date,
      author,
      summary,
      type,
      path: names.join(" → "),
    });
  }
}
writeFileSync("public/changes.json", JSON.stringify(changes));
