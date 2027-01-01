import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import vm from "node:vm";
const source = readFileSync("suggest.ts", "utf8")
  .replace(/^import .*$/gm, "")
  .replaceAll("export ", "");
const el = () => ({
  classList: { add() {}, remove() {} },
  append() {},
  replaceChildren() {},
  setAttribute() {},
  removeAttribute() {},
  querySelectorAll() {
    return [];
  },
  addEventListener(name, handler, options) {
    this[name] = handler;
    if (options?.signal) this.signal = options.signal;
  },
  remove() {
    this.removed = true;
  },
});
const box = el(),
  input = { ...el(), form: el(), value: "" };
let renders = 0;
const ctx = vm.createContext({
  AbortController,
  window: el(),
  document: { activeElement: input, createElement: () => box },
  localStorage: {},
  esc: (s) => s,
  X: 1,
  Clock: 2,
  Search: 3,
  ArrowUpLeft: 4,
  createElement() {
    renders++;
    return { outerHTML: "<svg/>" };
  },
});
vm.runInContext(stripTypeScriptTypes(source), ctx);
let history = ["첫째", "둘째"];
ctx.suggestBox(
  input,
  () => history.map((text) => ({ text, past: true })),
  (text) => {
    history = history.filter((t) => text && t !== text);
  },
);
input.focus();
input.input({});
assert.equal(renders, 2);
input.keydown({ key: "ArrowDown", preventDefault() {} });
assert.equal(input.value, "첫째");
input.keydown({ key: "Delete", shiftKey: true, preventDefault() {} });
assert.deepEqual(history, ["둘째"]);
assert.equal(input.value, "");
input.keydown({ key: "ArrowDown", preventDefault() {} });
box.click({
  target: {
    closest: (s) => (s === "[data-do]" ? { dataset: { do: "clear" } } : null),
  },
});
assert.deepEqual(history, []);
assert.equal(input.value, "");
assert.equal(box.hidden, true);
console.log("suggestion icon reuse, individual and full deletion OK");
const oldSignal = input.signal;
let queries = [];
ctx.suggestBox(
  input,
  (q) => {
    queries.push(q);
    return q ? [{ text: q + " 검색", past: false }] : [];
  },
  () => {},
);
assert.equal(oldSignal.aborted, true);
assert.equal(box.removed, true);
input.compositionstart();
input.value = "ㅎ";
input.input({ isComposing: true });
input.keydown({ key: "ArrowDown" });
input.value = "한";
input.compositionend();
input.input({ isComposing: false });
input.input({});
assert.deepEqual(queries, ["한"]);
for (const modifier of [
  { keyCode: 229 },
  { shiftKey: true },
  { metaKey: true },
  { ctrlKey: true },
  { altKey: true },
  { isComposing: true },
])
  input.keydown({ key: "ArrowDown", ...modifier });
assert.equal(input.value, "한");
input.keydown({ key: "ArrowDown", preventDefault() {} });
assert.equal(input.value, "한 검색");
input.keydown({ key: "Escape", preventDefault() {} });
assert.equal(input.value, "한");
input.value = "";
input.keydown({ key: "ArrowUp" });
ctx.localStorage.osSuggest = "off";
input.keydown({ key: "ArrowDown" });
assert.deepEqual(queries, ["한", ""]);
console.log(
  "remount, Korean IME, duplicate events, modified keys and empty suggestions OK",
);
ctx.localStorage.osSuggest = "on";
input.compositionstart();
input.value = "문";
input.compositionend();
input.keydown({ key: "ArrowDown", preventDefault() {} });
assert.equal(input.value, "문 검색");
input.value = "문";
input.input({});
input.keydown({ key: "ArrowDown", preventDefault() {} });
assert.equal(input.value, "문 검색");
console.log("IME selection and suffix deletion OK");
