import assert from "node:assert/strict";
import test from "node:test";
import { renderEmptyCell } from "./cells.ts";

function cell(textContent, threshold, childElementCount = 0) {
  const classes = new Set(["custom", threshold]);
  const attrs = new Map();
  return {
    textContent, childElementCount, classes, attrs,
    classList: { remove: (...names) => names.forEach(name => classes.delete(name)) },
    setAttribute: (name, value) => attrs.set(name, value),
  };
}

function render(...cells) {
  for (const c of cells) {
    if (c.childElementCount) continue;
    const raw = c.textContent;
    renderEmptyCell(c, raw);
    renderEmptyCell(c, raw);
  }
}

test("empty sparklines have an accessible placeholder after repeated formatting", () => {
  for (const value of ["spark()", "  SpArK(  ) ", "spark(\t)"]) {
    const c = cell(value, "bad");
    render(c);
    assert.equal(c.textContent, "—");
    assert.equal(c.attrs.get("aria-label"), "추이 데이터 없음");
    assert.deepEqual([...c.classes], ["custom"]);
  }
});

test("blank scores clear threshold classes without treating zero as empty", () => {
  for (const threshold of ["bad", "pending", "ok"]) {
    const empty = cell("", threshold);
    const spaces = cell("  ", threshold);
    const zero = cell("0", threshold);
    render(empty, spaces, zero);
    for (const c of [empty, spaces]) {
      assert.deepEqual([...c.classes], ["custom"]);
      assert.equal(c.textContent.trim(), "");
      assert.equal(c.attrs.size, 0);
    }
    assert.equal(zero.textContent, "0");
    assert.ok(zero.classes.has(threshold));
    assert.equal(zero.attrs.size, 0);
  }
});

test("rendered content, invalid series and nonempty values remain untouched", () => {
  for (const [value, children] of [["", 1], ["spark()", 1], ["spark(1,,3)", 0], ["spark(0,0)", 0], ["-5", 0]]) {
    const c = cell(value, "ok", children);
    render(c);
    assert.equal(c.textContent, value);
    assert.ok(c.classes.has("ok"));
    assert.equal(c.attrs.size, 0);
  }
});
