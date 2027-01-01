import assert from "node:assert/strict";
import { templates, visuals, shapes } from "./visual.ts";
import { pageStyle } from "./print.ts";
for (const nl of ["\n", "\r\n"]) {
  for (const [kind, content] of Object.entries(templates)) {
    const text = ["abc", "```" + kind, content, "```", "xyz"].join(nl);
    const [b] = visuals(text);
    assert.equal(b.body, content);
    const next = text.slice(0, b.start) + "test" + text.slice(b.end);
    assert.equal(visuals(next)[0].body, "test");
    assert.equal(next, text.replace(content, "test"));
  }
}
assert.equal(visuals("````js\n```shape\n[]\n```\n````").length, 0);
assert.equal(shapes(templates.shape).length, 1);
for (const value of [
  "[]",
  templates.shape.replace("rect", "script"),
  templates.shape.replace("220", "900"),
  templates.shape.replace("#16895b", "url(#x)"),
])
  assert.throws(() => shapes(value));
assert.match(pageStyle(true), /A4 landscape/);
assert.match(pageStyle(false), /A4 portrait/);
console.log("visual block reopening, shape constraints and print modes OK");

for (const indent of ["", "  "]) {
  const src = "```shape\n" + indent + "```";
  const [block] = visuals(src);
  const edited =
    src.slice(0, block.start) +
    templates.shape +
    (block.needsNewline ? "\n" : "") +
    src.slice(block.end);
  assert.equal(visuals(edited)[0].body, templates.shape);
}
