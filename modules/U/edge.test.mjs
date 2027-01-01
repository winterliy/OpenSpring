import assert from "node:assert/strict";
import {
  sellerPatch,
  options,
  inventory,
  checkout,
  membership,
  donationPlan,
  adPerformance,
} from "./commerce.ts";
const row = {
  id: "item",
  author: "a",
  kind: "shop",
  body: "100원",
  updated_at: "2027-01-01",
};
for (const name of ["", "a|b", "a\nb", "가".repeat(41)])
  assert.throws(() => sellerPatch(row, "a", [{ name, stock: 1 }]));
assert.throws(() => sellerPatch({ ...row, kind: "ads" }, "a", []));
assert.throws(() => options("옵션 | 잘못된 행"));
assert.throws(() => options("옵션 | 봄 | 1\n옵션 | 봄 | 2"));
const recent = {
  ...row,
  body: "100원\n옵션 | 봄 | 0",
  updated_at: "2027-01-02",
};
assert.deepEqual(inventory([recent, row]), [
  { id: "item", items: [{ name: "봄", stock: 0 }] },
]);
assert.throws(() => membership(-1, []));
assert.equal(membership(4, [{ min: 5 }]), null);
assert.throws(() => adPerformance(Infinity, 0));
assert.throws(() => donationPlan(" ", 5, 0));
assert.equal(donationPlan("봄", 5, 6).remaining, 0);
for (const mode of ["shop", "market", "ads", "membership", "donate"])
  assert.throws(() => checkout(mode), /중지/);
console.log("U edge cases OK");

import { productDescription } from "./commerce.ts";
assert.equal(productDescription("본문\n옵션 | 봄 | 0"), "본문");
assert.equal(productDescription("본문\n옵션 | 기타"), "본문\n옵션 | 기타");
assert.equal(productDescription("옵션 설명"), "옵션 설명");
