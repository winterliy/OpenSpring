import assert from "node:assert/strict";
import test from "node:test";
import { google } from "./google.ts";

function mount(query, cx) {
  const children = [];
  const ownerDocument = {
    createElement(tag) {
      return {
        tag,
        setAttribute(name, value) { this[name] = value; },
        remove() { children.splice(children.indexOf(this), 1); },
      };
    },
  };
  google({ ownerDocument, append(item) { children.push(item); } }, query, cx);
  return children;
}

test("empty queries do not create outbound controls", () => {
  assert.deepEqual(mount("   ", "abc"), []);
});

test("missing or malformed IDs only offer an encoded Google link", () => {
  for (const id of ["", undefined, '"><script>', "a?b=c"]) {
    const items = mount("서울 & 부산 #1", id);
    assert.equal(items.length, 1);
    assert.equal(new URL(items[0].href).searchParams.get("q"), "서울 & 부산 #1");
    assert.equal(items[0].rel, "noopener noreferrer");
  }
});

test("widget is opt-in, sandboxed, safely escaped, and removable", () => {
  const items = mount("</span><script>alert(1)</script>&", "123:test_-");
  assert.equal(items.length, 2);
  const button = items[1];
  button.onclick();
  const frame = items[2];
  assert.equal(frame.tag, "iframe");
  assert.equal(frame.referrerPolicy, "no-referrer");
  assert.doesNotMatch(frame.sandbox, /allow-same-origin|allow-top-navigation/);
  assert.doesNotMatch(frame.srcdoc, /<script>alert/);
  assert.match(frame.srcdoc, /&lt;script&gt;alert/);
  assert.match(frame.srcdoc, /cse\.google\.com\/cse\.js\?cx=123%3Atest_-/);
  button.onclick();
  assert.equal(items.length, 2);
  button.onclick();
  assert.notEqual(frame, items[2]);
});
