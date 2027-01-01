import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");

test("Z task IDs and acceptance criteria match the roadmap regardless of status", () => {
  const tasks = read("../../TASKS.md");
  const brief = read("../../coordination/tasks/Z.md");
  const normalize = s => s.trim().replace(/\s+/g, " ");
  const assigned = [...brief.matchAll(/^- (OS-Z-\d+)\s*·\s*(.+)$/gm)];
  assert.ok(assigned.length, "No Z assignments found");
  const rows = tasks.split("\n").map(row => row.split("|").map(normalize))
    .filter(([, id]) => /^OS-Z-\d+$/.test(id));
  assert.deepEqual(rows.map(([, id, , goal]) => [id, goal]).sort(),
    assigned.map(([, id, goal]) => [id, normalize(goal)]).sort());
});

test("offline reproduction commands point to existing Z scripts", () => {
  const commands = [...read("README.md").matchAll(/`node [^`\n]*?modules\/Z\/([\w.-]+\.mjs)`/g)];
  assert.ok(commands.length, "Document a runnable node command in modules/Z/README.md");
  for (const [, file] of commands)
    assert.ok(statSync(new URL(file, import.meta.url)).isFile(), file);
});

test("Studio UI examples exercise supported range and database syntax", () => {
  const examples = [...read("../../STUDIO.md").matchAll(/^```ui\s*\n([\s\S]*?)^```/gm)]
    .flatMap(([, lines]) => lines.split("\n"))
    .map(line => line.split("|").map(cell => cell.trim()));
  const blocks = read("../../blocks.ts");
  for (const widget of ["range", "database"]) {
    const rows = examples.filter(([kind]) => kind === widget);
    assert.ok(rows.length, "STUDIO.md missing example for " + widget);
    assert.match(blocks, new RegExp('["\']' + widget + '["\']'), widget);
    for (const [, title, ...args] of rows) {
      assert.ok(title && args.length, widget);
      if (widget === "range") {
        const [min, max, low, high] = args.map(Number);
        assert.ok(args.slice(0, 4).every(Boolean) && min <= low && low <= high && high <= max, title);
      } else {
        for (const row of args) {
          const [name, status, date] = row.split(";").map(s => s.trim());
          assert.ok(name && status, row);
          if (date) assert.equal(new Date(date).toISOString().slice(0, 10), date);
        }
      }
    }
  }
});
