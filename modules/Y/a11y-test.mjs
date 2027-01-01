import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { runInNewContext } from "node:vm";
const html = await readFile("index.html", "utf8");
const notice = {};
let observer, click;
const calls = [];
const document = {
  title: "OpenSpring",
  querySelector(selector) {
    if (selector === ".routeNotice") return notice;
    if (selector === ".skipMain")
      return {
        addEventListener(type, handler) {
          assert.equal(type, "click");
          click = handler;
        },
      };
    assert.equal(selector, "title");
    return {};
  },
  getElementById(id) {
    assert.equal(id, "mainContent");
    return {
      focus() {
        calls.push("focus");
      },
      scrollIntoView() {
        calls.push("scroll");
      },
    };
  },
};
const location = { hash: "#search/test" };
runInNewContext(html.match(/<script>([\s\S]+?)<\/script>/)[1], {
  document,
  location,
  MutationObserver: class {
    constructor(fn) {
      observer = fn;
    }
    observe() {}
  },
  setTimeout,
  clearTimeout,
});
click({
  preventDefault() {
    calls.push("prevent");
  },
});
assert.deepEqual(calls, ["prevent", "focus", "scroll"]);
assert.equal(location.hash, "#search/test");
observer();
document.title = "검색 결과";
observer();
await new Promise((done) => setTimeout(done, 180));
assert.equal(notice.textContent, document.title);
console.log("Y keyboard routing and announcement simulation passed");
