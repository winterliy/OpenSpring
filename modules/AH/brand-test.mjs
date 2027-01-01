// OS-AH-001. Source and asset contracts only. No browser or network.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL("../../" + path, import.meta.url), "utf8");
const main = read("main.ts");
const css = read("portal.css");
const portal = read("portal.ts");
const images = (html) => html.match(/<img\b[^>]*>/g) ?? [];

function asset(name) {
  const svg = read("public/brand/" + name + ".svg");
  assert.match(svg, /^<svg\b[^>]*xmlns="http:\/\/www.w3.org\/2000\/svg"/);
  assert.match(svg, /<\/svg>\s*$/);
  assert.doesNotMatch(svg, /<script|<foreignObject|\bhref\s*=|\bon\w+\s*=|url\s*\(/i);
  const box = svg.match(/viewBox="([^"]+)"/)?.[1].split(/\s+/).map(Number);
  assert.ok(box?.length === 4 && box.every(Number.isFinite));
  assert.ok(box[2] > 0 && box[3] > 0);
  return svg;
}

for (const [slug, label, views] of [
  ["openspring", "OpenSpring", [[portal, 2], [read("login.ts"), 1]]],
  ["spring-writer", "Spring Writer", [[main, 1]]],
]) {
  test(label + " keeps artwork and accessible labels across both themes", () => {
    const light = asset(slug);
    const dark = asset(slug + "-dark");
    const geometry = (svg) => svg.replace(/fill="[^"]*"/g, "");
    assert.equal(geometry(light), geometry(dark));
    assert.notEqual(light, dark);
    assert.ok(light.includes('aria-label="' + label + '"'));
    for (const [view, expected] of views) {
      const marks = images(view).filter((img) => img.includes('src="./brand/' + slug + '.svg"'));
      assert.equal(marks.length, expected);
      for (const img of marks) {
        assert.ok(img.includes('alt="' + label + '"'));
        assert.match(img, /class="[^"]*\bwordmark\b/);
      }
    }
    assert.ok(css.split("}").some((rule) =>
      rule.includes('[data-theme="dark"]') && rule.includes('.wordmark[alt="' + label + '"]') &&
      rule.includes("/brand/" + slug + "-dark.svg")
    ));
  });
}

test("local icons follow the writer route and default to OpenSpring", () => {
  assert.notEqual(asset("openspring-icon"), asset("spring-writer-icon"));
  assert.match(read("index.html"), /rel="icon" href="\.\/brand\/openspring-icon\.svg"/);
  assert.match(main, /mode === "writer"\s*\? "\.\/brand\/spring-writer-icon\.svg"\s*:\s*"\.\/brand\/openspring-icon\.svg"/);
});
