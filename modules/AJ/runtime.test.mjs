import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";

const root = new URL("../../", import.meta.url);
const files = ["", "modules/AJ/"].flatMap((dir) =>
  readdirSync(new URL(dir, root))
    .filter((file) => /\.tsx?$/.test(file))
    .map((file) => dir + file),
);
const sources = new Map(
  files.map((path) => [path, readFileSync(new URL(path, root), "utf8")]),
);

// Offline source checks cover explicit endpoints. Public repository links,
// static repository metadata and the Pages origin are still supported.
test("runtime sources contain no GitHub API or raw content endpoints", () => {
  const remote =
    /\b(?:api\.github\.com|raw\.github(?:usercontent)?\.com|gist\.githubusercontent\.com|github\.com\/[^/\s]+\/[^/\s]+\/raw)\b/i;
  for (const [path, source] of sources)
    assert.doesNotMatch(source, remote, path);
});

test("wiki reads use Supabase without legacy generated document bundles", () => {
  const legacy =
    /["'`](?:\.\.?\/|\/)*(?:public\/)?(?:\.legacy\/|posts\/|revisions\/|(?:posts|changes|search-index)\.json\b)/i;
  for (const [path, source] of sources)
    assert.doesNotMatch(source, legacy, path);
  for (const table of ["wiki_current", "wiki_revisions", "wiki_archive"]) {
    assert.match(
      sources.get("cloud.ts"),
      new RegExp(String.raw`\.from\(\s*["']${table}["']\s*\)`),
    );
  }
});
