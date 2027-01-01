import { readFileSync, existsSync } from "node:fs";
import assert from "node:assert/strict";
const read = (p) => readFileSync(p, "utf8");
const owners = read("coordination/OWNERSHIP.md");
const plan = read("TASKS.md");
const letters = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"];
const codes = [...letters, ...letters.slice(0, 10).map((c) => "A" + c)];
const paths = [];
const seen = new Set();
const status = read("coordination/STATUS.md");
const allowed =
  "TODO READY IN_PROGRESS FALLBACK DEFERRED PARTIAL BLOCKED REVIEW TESTING DONE DEPLOYED EXCLUDED".split(
    " ",
  );
for (const c of codes) {
  const spec = read("coordination/tasks/" + c + ".md");
  assert.ok(existsSync("coordination/handoffs/" + c + ".md"));
  assert.ok(read("coordination/ASSIGNMENTS.md").includes("fork/" + c + "`"));
  const line = owners.split("\n").find((l) => l.startsWith("| " + c + " |"));
  assert.ok(line?.includes("modules/" + c + "/"), c);
  for (const [, p] of line.matchAll(/`([^`]+)`/g)) {
    assert(
      !paths.some(
        (k) => k === p || k.startsWith(p + "/") || p.startsWith(k + "/"),
      ),
      "Overlapping ownership " + p,
    );
    paths.push(p.replace(/\/$/, ""));
  }
  const ids = [...spec.matchAll(/^- (OS-[A-Z]+-\d{3}) · (.+)$/gm)];
  assert(ids.length > 0, c);
  for (const [, id, criteria] of ids) {
    assert(id.startsWith("OS-" + c + "-") && !seen.has(id), id);
    seen.add(id);
    const rows = plan.split("\n").filter((s) => s.startsWith("| " + id + " |"));
    assert.equal(rows.length, 1, id);
    const [, , state, goal] = rows[0].split("|").map((s) => s.trim());
    assert(allowed.includes(state), id);
    assert.equal(goal, criteria, id);
    if (id.endsWith("-001"))
      assert(status.includes("| " + c + " | " + state + " |"), id);
  }
}
assert.equal(plan.match(/^\| OS-/gm).length, seen.size);
console.log(
  codes.length + " areas, " + seen.size + " tasks, unique ownership OK",
);
