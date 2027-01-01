import assert from "node:assert/strict";
import { test } from "node:test";
import { parseAmount } from "./amount.ts";

test("decimal preview accepts zero, signed amounts and fractional input", () => {
  for (const [input, expected] of [
    ["0", 0], ["-0.00", 0], [" -125.25 ", -125.25], ["+.5", 0.5],
    ["00001", 1], ["999999999.999999", 999999999.999999],
  ]) assert.equal(parseAmount(input), expected, input);
});

test("preview rejects malformed, ambiguous or excessive precision", () => {
  for (const input of [
    "", " ", "-", ".", "12.", "1.2.3", "1 2", "1,000", "Infinity", "NaN",
    "1e3", "0xff", "0b10", "1234567891234567", "12345678912345.67", "0.1234567",
  ]) assert.equal(parseAmount(input), null, input);
});
