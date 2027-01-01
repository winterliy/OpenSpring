// Run with node --test modules/S/*.mjs on Node 24. No media or network requests.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { test } from "node:test";
import { readState } from "./model.ts";

const js = stripTypeScriptTypes(
  readFileSync(new URL("./shelf.ts", import.meta.url), "utf8"),
).replace(
  '"./model"',
  JSON.stringify(new URL("./model.ts", import.meta.url).href),
);
const { mountShelf, mountSchedule } = await import(
  "data:text/javascript;base64," + Buffer.from(js).toString("base64")
);

let loads = 0;
const route = new EventTarget();
const storage = new Map();
class Element extends EventTarget {
  constructor(name) {
    super();
    this.name = name;
  }
  children = [];
  value = "";
  style = {};
  append(...items) {
    for (const it of items) {
      it.parentElement = this;
      this.children.push(it);
    }
  }
  before(item) {
    this.previous = item;
  }
  add(item) {
    if (!this.children.length) this.value = item.value;
    this.append(item);
  }
  replaceChildren() {
    this.children = [];
  }
  setAttribute(name, value) {
    this[name] = value;
  }
  removeAttribute(name) {
    delete this[name];
  }
  remove() {
    this.parentElement.children = this.parentElement.children.filter(
      (el) => el !== this,
    );
  }
  set src(url) {
    loads++;
  }
  play() {
    return Promise.resolve();
  }
  pause() {}
  load() {}
  focus() {}
  reportValidity() {
    return true;
  }
}
globalThis.Option = class {
  constructor(label, value) {
    this.value = value;
  }
};
globalThis.window = route;
globalThis.document = { createElement: (name) => new Element(name) };
globalThis.localStorage = {
  getItem: (k) => storage.get(k) ?? null,
  setItem: (k, v) => storage.set(k, v),
};
globalThis.fetch = () => {
  throw Error("Unexpected fetch");
};

test("100 clips share a single list response; only explicit playback attaches a source", () => {
  const rows = Array.from({ length: 100 }, (_, i) => ({
    id: String(i),
    author: "user" + (i % 4),
    title: "title" + i,
    body: "text",
    resource: "https://example.org/" + i + ".mp4",
  }));
  const list = new Element("div"),
    query = new Element("input");
  mountShelf(list, query, rows, "clip", "a");
  const [bar, , , feed] = list.previous.children;
  const [view] = bar.children;
  view.value = "feed";
  view.onchange();
  assert.equal(feed.children.length, 100);
  const controls = (i) => feed.children[i].children[3].children;
  controls(0)[1].onclick();
  assert.equal(controls(4)[1]["aria-pressed"], "true");
  controls(2)[2].onclick();
  controls(2)[3].onclick();
  for (const mode of ["subscriptions", "playlist", "likes", "recommended"]) {
    view.value = mode;
    view.onchange();
    assert.equal(
      feed.children.length,
      mode === "subscriptions" ? 25 : mode === "recommended" ? 100 : 1,
    );
  }
  query.value = "title88";
  query.dispatchEvent(new Event("input"));
  assert.equal(feed.children.length, 1);
  query.value = "";
  query.dispatchEvent(new Event("input"));
  assert.equal(loads, 0);
  const holder = (i) => feed.children[i].children[2];
  controls(0)[0].onclick();
  controls(0)[0].onclick();
  assert.equal(loads, 1);
  controls(1)[0].onclick();
  assert.equal(loads, 2);
  assert.equal(holder(0).children.length, 0);
  assert.equal(holder(1).children.length, 1);
  route.dispatchEvent(new Event("hashchange"));
  assert.equal(holder(1).children.length, 0);
});

test("schedule stays local, restricted to owner and removable; malformed dates ignored", () => {
  const host = new Element("div"),
    row = { author: "me", id: "item" };
  mountSchedule(host, row, "other", "b");
  assert.equal(host.children.length, 0);
  mountSchedule(host, row, "me", "b");
  const form = host.children[0],
    input = form.children[0].children[0];
  const submit = () => form.onsubmit({ preventDefault() {} });
  const read = () => readState(storage.get("os:videos:v1:member:b"));
  input.value = "2000-01-01T12:00";
  submit();
  assert.deepEqual(read().schedules, {});
  input.value = "2099-01-01T12:00";
  submit();
  assert.deepEqual(read().schedules, { item: input.value });
  assert.deepEqual(read().playlist, []);
  form.children[2].onclick();
  assert.deepEqual(read().schedules, {});
  assert.deepEqual(
    readState('{"schedules":{"item":"2027-02-30T01:00"}}').schedules,
    {},
  );
});

test("video list projection omits redundant fields without dropping search or playback data", async () => {
  const { videoListColumns } = await import("./model.ts");
  const rows = Array.from({ length: 100 }, (_, i) => ({
    id: String(i),
    author: "user" + (i % 4),
    title: "title" + i,
    body: "text",
    resource: "https://example.org/" + i + ".mp4",
    kind: "clip",
    created_at: "2027-01-01T00:00:00Z",
    updated_at: "2027-01-01T00:00:00Z",
  }));
  const project = rows.map((row) =>
    Object.fromEntries(videoListColumns.split(",").map((k) => [k, row[k]])),
  );
  assert.deepEqual(
    project,
    rows.map(({ kind, updated_at, ...row }) => row),
  );
  const size = (input) => Buffer.byteLength(JSON.stringify(input));
  assert.equal(size(rows), 18671);
  assert.equal(size(project), 13671);
});
