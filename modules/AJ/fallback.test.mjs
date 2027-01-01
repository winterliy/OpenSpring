import assert from "node:assert/strict";
import test from "node:test";
import { destinations, resolvePlaza } from "../../catalog.ts";

test("unconfigured and explicitly enabled plaza open the public NARU board", () => {
  const board = "https://winterliy.github.io/INAZINA/naru/?route=/board";
  assert.equal(resolvePlaza(), board);
  assert.equal(resolvePlaza("naru"), board);
});

test("unsupported plaza settings use the official home without network probes", (t) => {
  const network = t.mock.method(globalThis, "fetch", () => {
    throw new Error("Unexpected network request");
  });
  for (const path of [
    "",
    "disabled",
    "NARU",
    " naru ",
    "naru/",
    "../naru",
    "naru?route=/other",
    "//example.org",
    "https://example.org",
    "javascript:void(0)",
    "__proto__",
  ]) {
    assert.equal(resolvePlaza(path), destinations.works, path);
  }
  assert.equal(network.mock.callCount(), 0);
});
