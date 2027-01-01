// Node 24: node --test modules/L/independent-test.mjs
import assert from "node:assert/strict";
import test from "node:test";
import { computeTable, projection, viewIndices } from "./model.ts";

const view = (data, options = {}) =>
  viewIndices(data, {
    field: -1,
    value: null,
    query: "",
    sort: -1,
    dir: 1,
    ...options,
  });

test("same-row operations retain precision until rendering and leave source intact", () => {
  const row = [
    "작업", "1", "3", "=SUM(B,C)", "=AVG(B,C)", "=MIN(B,C)", "=MAX(B,C)",
    "=COUNT(B,C)", "=RATIO(B,C)", "=PRODUCT(I,C)", "=DIFF(C,B)",
  ];
  const source = [row.slice()];
  assert.deepEqual(computeTable(source, row.length), [
    ["작업", "1", "3", "4", "2", "1", "3", "2", "33.33", "100", "2"],
  ]);
  assert.deepEqual(source, [row]);
});

test("related rows are deduplicated, trimmed, and recalculated through chained formulas", () => {
  const source = [
    ["합계", " 가,나, 가 ", "", ...["SUM", "AVG", "COUNT", "MIN", "MAX"].map(
      (op) => "=ROLLUP(B,C," + op + ")",
    )],
    ["가", "", "=PRODUCT(D,E)", "2", "5"],
    ["나", "", "-4"],
    ["상위", "합계", "=ROLLUP(B,D,SUM)"],
  ];
  const before = computeTable(source, 8);
  assert.deepEqual(before[0].slice(3), ["6", "3", "2", "-4", "10"]);
  assert.equal(before[3][2], "6");
  source[1][3] = "4";
  const after = computeTable(source, 8);
  assert.deepEqual(after[0].slice(3), ["16", "8", "2", "-4", "20"]);
  assert.equal(after[3][2], "16");
  assert.equal(before[3][2], "6");
});

test("an empty relation is distinct from an unresolved or ambiguous reference", () => {
  const f = ["SUM", "COUNT", "AVG"].map((op) => "=ROLLUP(B,C," + op + ")");
  const result = computeTable([
    ["empty", "", "", ...f],
    ["missing", "valid,unknown", "", ...f],
    ["ambiguous", "dup", "", ...f],
    ["valid", "", "2"],
    ["dup", "", "3"],
    ["dup", "", "5"],
  ], 6);
  assert.deepEqual(result[0].slice(3), ["0", "0", "—"]);
  for (const r of result.slice(1, 3)) assert.deepEqual(r.slice(3), ["—", "—", "—"]);
});

test("cycles across rows and columns invalidate dependents but not unrelated cells", () => {
  const rollup = "=ROLLUP(B,C,SUM)";
  const rows = [
    ["A", "B", rollup, "=SUM(C)"],
    ["B", "A", "=SUM(D)", rollup],
    ["self", "self", rollup, "=SUM(D)"],
    ["other", "B", rollup, "=SUM(C)"],
    ["safe", "A", "4", "=PRODUCT(C,C)"],
  ];
  const data = computeTable(rows, 4);
  for (const r of data.slice(0, 4)) assert.deepEqual(r.slice(2), ["—", "—"]);
  assert.deepEqual(data[4].slice(2), ["4", "16"]);
  rows[1][2] = "2";
  assert.deepEqual(computeTable(rows, 4)[0].slice(2), ["2", "2"]);
});

test("invalid expressions and zero divisors yield an error marker", () => {
  const row = ["a", "0", "=RATIO(B,B)", "=SUM(Z)", "=UNKNOWN(B)", "=ROLLUP(A,B,XYZ)"];
  assert.deepEqual(computeTable([row], row.length)[0].slice(2), ["—", "—", "—", "—"]);
});

test("visible rows preserve source identities across filtering, ordering and edits", () => {
  const rows = [
    ["A", "진행", "10"], ["B", "완료", "2"], ["C", "진행", "2"], ["D", "", "8"],
  ];
  const original = structuredClone(rows);
  assert.deepEqual(view(rows, { sort: 2 }), [1, 2, 3, 0]);
  assert.deepEqual(view(rows, { sort: 2, dir: -1 }), [0, 3, 1, 2]);
  assert.deepEqual(view(rows, { query: "  b " }), [1]);
  assert.deepEqual(view(rows, { field: 1, value: "" }), [3]);
  assert.deepEqual(view(rows, { field: 1, value: "진행", query: "완료" }), []);
  assert.deepEqual(rows, original);
  const filters = { field: 1, value: "진행", sort: 2 };
  const ids = view(rows, filters);
  assert.deepEqual(ids, [2, 0]);
  rows[ids[0]][1] = "완료";
  assert.deepEqual(view(rows, filters), [0]);
  assert.deepEqual(view(rows, { field: 1, value: "완료" }), [1, 2]);
  assert.deepEqual(view(rows), [0, 1, 2, 3]);
});

test("a 1,000-row chain evaluates in either source order", () => {
  const rows = Array.from({ length: 1000 }, (_, i) => [
    String(i), String(i + 1), i === 999 ? "1" : "=ROLLUP(B,C,SUM)",
  ]);
  const forward = computeTable(rows, 3);
  const backward = computeTable(rows.toReversed(), 3).toReversed();
  assert.equal(forward.length, 1000);
  assert.equal(backward.length, 1000);
  for (let i = 0; i < rows.length; i++) {
    assert.equal(forward[i][2], "1", "forward row " + i);
    assert.equal(backward[i][2], "1", "backward row " + i);
  }
});

test("double-letter columns and dataset limits remain consistent", () => {
  const row = Array(50).fill("");
  row[0] = "first";
  row[1] = "=SUM(AA,AX)";
  row[2] = "=SUM(AY)";
  row[26] = "11";
  row[49] = "-3";
  assert.deepEqual(computeTable([row], 50)[0].slice(1, 3), ["8", "—"]);
  assert.throws(() => computeTable([], 51));
  assert.throws(() => computeTable(Array.from({ length: 1001 }, () => [""]), 1));
});

test("cached query and sort repeat without rescanning row values", () => {
  let reads = 0;
  const rows = Array.from({ length: 1000 }, (_, i) =>
    new Proxy(["작업" + i, String(i % 31)], {
      get(target, prop) {
        if (prop === "0" || prop === "1") reads++;
        return Reflect.get(target, prop);
      },
    }),
  );
  const options = { field: 0, value: null, query: "작업", sort: 1, dir: -1 };
  const lookup = projection(rows);
  const before = lookup(options);
  assert.equal(before.length, 1000);
  const firstReads = reads;
  assert(firstReads >= 1000);
  const after = lookup(options);
  assert.deepEqual(after, before);
  assert.equal(reads, firstReads);
  assert.equal(lookup({ ...options, query: "작업1" }).length, 111);
  assert.equal(reads, firstReads);
  assert.equal(lookup({ ...options, sort: -1, dir: 1 })[0], 0);
});
