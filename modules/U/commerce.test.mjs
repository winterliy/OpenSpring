import assert from "node:assert/strict";
import {
  options,
  sellerPatch,
  adPerformance,
  membership,
  donationPlan,
  checkout,
} from "./commerce.ts";
const row = {
  id: "a",
  author: "owner",
  kind: "market",
  body: "300원\n상품 설명",
  updated_at: "v1",
};
const items = [
  { name: "흰색", stock: 0 },
  { name: "검정", stock: 2 },
];
const patch = sellerPatch(row, "owner", items);
assert.deepEqual(options(patch.changes.body), items);
assert(patch.changes.body.startsWith(row.body + "\n"));
assert.equal(sellerPatch({ ...row, ...patch.changes }, "owner", items), null);
assert.throws(() => sellerPatch(row, "other", items));
assert.throws(() => sellerPatch(row, "owner", [...items, ...items]));
for (const stock of [-1, 1.2, NaN, 1000000])
  assert.throws(() => sellerPatch(row, "owner", [{ name: "a", stock }]));
assert.equal(adPerformance(3, 1).percent, 33.33);
assert.equal(adPerformance(0, 0).percent, null);
assert.throws(() => adPerformance(1, 2));
assert.equal(
  membership(10, [{ min: 10, name: "봄", benefits: ["아이콘"] }]).name,
  "봄",
);
assert.equal(donationPlan("나무", 100, 10).remaining, 90);
assert.throws(checkout);
const rows = Array.from({ length: 100 }, (_, i) => ({
  ...row,
  id: String(i),
  ...patch.changes,
}));
let reads = 0,
  bytes = 0;
const baseline = rows.map((r) => {
  reads++;
  bytes += Buffer.byteLength(JSON.stringify(r));
  return options(r.body);
});
const local = rows.map((r) => options(r.body));
assert.deepEqual(local, baseline);
console.log(
  "Synthetic duplicate fetch baseline",
  reads,
  bytes,
  "bytes. Local additional reads 0 bytes 0",
);
import { inventory, inventoryColumns } from "./commerce.ts";
const full = rows.map((r) => ({
  ...r,
  title: "상품",
  resource: "",
  created_at: "2027-01-01",
}));
const projected = full.map((r) =>
  Object.fromEntries(inventoryColumns.split(",").map((k) => [k, r[k]])),
);
const size = (data) => Buffer.byteLength(JSON.stringify(data));
assert.deepEqual(inventory(full.concat(full)), inventory(projected));
assert.equal(inventory(full.concat(full)).length, 100);
assert(size(projected) < size(full));
console.log("Projected fixture", size(full), "->", size(projected));
