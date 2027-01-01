import assert from "node:assert/strict";
import { media } from "../../media.ts";

// Model DOM assignment order without loading remote resources.
const assignments = [];
class Element extends EventTarget {
  children = [];
  sandbox = {};
  remove() {
    this.removed = true;
  }
  append(...nodes) {
    this.children.push(...nodes);
  }
  set src(url) {
    assignments.push([url, this.loading ?? this.preload]);
  }
  replaceWith(...nodes) {
    this.replacement = nodes;
  }
}
globalThis.location = new URL("https://example.test/app/");
globalThis.document = { createElement: () => new Element() };
globalThis.Image = Element;
for (const kind of ["gallery", "video", "audio"]) {
  const root = new Element();
  const url = "https://example.test/item";
  media(root, kind, [url, url, url + "|다른 설명"].join("\n"));
  assert.equal(root.children.length, 2);
  const node = root.children[0].children[0];
  node.dispatchEvent(new Event("error"));
  const link = node.replacement[1];
  assert.equal(link.href, url);
  assert.equal(link.rel, "noopener noreferrer");
}
assert.deepEqual(
  assignments.map(([, mode]) => mode),
  ["lazy", "lazy", "none", "none", "none", "none"],
);
const box = new Element();
media(box, "embed", "https://example.test/embed");
assert.equal(assignments.length, 6);
assert.equal(box.children[0].children[0].href, "https://example.test/embed");
assert.throws(() => media(box, "photo", "javascript:void(0)"));

// Refuse invalid sources before assigning a network resource.
for (const [kind, url] of [
  ["embed", "http://example.invalid/doc"],
  ["photo", "data:text/plain,invalid"],
  ["video", "https://["],
  ["youtube", "https://youtu.be/short"],
  ["youtube", "https://notyoutube.com/watch?v=abcdefghijk"],
]) {
  const invalid = new Element();
  assert.throws(() => media(invalid, kind, url));
  assert.equal(invalid.children.length, 0);
}
assert.equal(assignments.length, 6);

// Canonical paths deduplicate. Failure is handled exactly once, even on repeated events.
const photos = new Element();
const caption = "<b>사진</b>";
media(
  photos,
  "photo",
  "./a.png | " + caption + "\nhttps://example.test/app/a.png|" + caption,
);
assert.equal(photos.children.length, 1);
const image = photos.children[0].children[0];
assert.equal(image.alt, caption);
image.dispatchEvent(new Event("error"));
const firstFailure = image.replacement;
assert.equal(firstFailure[1].href, "https://example.test/app/a.png");
assert.equal(firstFailure[1].target, "_blank");
assert.ok(firstFailure[1].textContent.includes(caption));
image.dispatchEvent(new Event("error"));
assert.strictEqual(image.replacement, firstFailure);

// Keep the original destination available even when a third-party frame fails.
const slide = "https://docs.google.com/presentation/d/abc/edit?slide=2";
const slides = new Element();
media(slides, "embed", slide);
const [original, load] = slides.children[0].children;
assert.equal(assignments.length, 7);
load.onclick();
assert.equal(assignments.at(-1)[0], slide.replace("/edit", "/embed"));
const [collapse, frame] = load.replacement;
assert.equal(frame.sandbox.value, "allow-scripts");
frame.dispatchEvent(new Event("error"));
assert.equal(original.href, slide);
assert.equal(original.rel, "noopener noreferrer");
collapse.onclick();
assert.ok(frame.removed);
assert.strictEqual(collapse.replacement[0], load);
for (const action of ["pub", "view", "present", "embed", ""]) {
  const deck = new Element();
  const base = "https://docs.google.com/presentation/d/e/published-document/";
  media(deck, "embed", base + action);
  deck.children[0].children[1].onclick();
  assert.equal(assignments.at(-1)[0], base + "embed");
}
console.log(
  "Media fallback, deduplication, preload, invalid source and embed checks passed",
);
