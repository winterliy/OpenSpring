import assert from "node:assert/strict";
import test from "node:test";
import { renameRow } from "./links.ts";
import { serializeDataset } from "./source.ts";
import { computeTable, projection } from "./model.ts";
import { datasetRange } from "./writer.ts";
import { groupsOf, timelineOrder } from "./views.ts";
const rows = [
  ["출시", "설계, 구현", "=ROLLUP(B,C,SUM)", "설계"],
  ["설계", "", "2", "준비"],
  ["구현", "", "3", "준비"],
];
const head = ["작업", "연결", "시간", "메모"];
test("rename and edit preserves references without changing source or unrelated text", () => {
  const updated = renameRow(rows, 1, ["시안", "", "8", "준비"]);
  assert.equal(rows[0][1], "설계, 구현");
  assert.equal(updated[0][1], "시안, 구현");
  assert.equal(updated[0][3], "설계");
  assert.equal(computeTable(updated, 4)[0][2], "11");
  for (const key of ["", "구현", "항,목", "=SUM(B)"])
    assert.throws(() => renameRow(rows, 1, [key]));
});
test("unique writer fence only, guard nested, deleted and duplicate blocks", () => {
  const data = [head, ...rows],
    block = serializeDataset(data);
  const text = "설명\n" + block + "\n끝";
  assert.deepEqual(datasetRange(text, data), {
    start: 3,
    end: 3 + block.length,
  });
  for (const unsafe of [
    block + "\n" + block,
    block + "\n" + block.replaceAll("```", "~~~"),
    block.replaceAll("```", "````") + "\n" + block,
    block.replace("설계", "변경"),
    "~~~~\n" + block + "\n~~~~",
    block.slice(0, -3),
  ])
    assert.equal(datasetRange(unsafe, data), undefined);
  for (const cell of ["a|b", "a\nb", "```", "a".repeat(50001)])
    assert.throws(() => serializeDataset([head, [cell]]));
});
test("filtered groups retain sorted source IDs and invalid dates sort last", () => {
  const data = computeTable(rows, 4);
  const ids = projection(data)({
    field: 3,
    value: "준비",
    sort: 2,
    dir: -1,
    query: "",
  });
  assert.deepEqual(groupsOf(ids, data, 3).get("준비"), [2, 1]);
  assert(Number.isFinite(timelineOrder("2028-02-29")));
  assert.equal(timelineOrder("2027-02-29"), Infinity);
});
