import assert from "node:assert/strict";
import { secondStep } from "./challenge.ts";
import { mountPrivacy } from "./privacy.ts";

const nodes = new Map();
function node() {
  return {
    querySelector(name) {
      if (!nodes.has(name)) nodes.set(name, node());
      return nodes.get(name);
    },
    querySelectorAll() {
      return [this.querySelector("check"), this.querySelector("action")];
    },
    isConnected: true,
    append() {},
    focus() {},
    replaceWith() {},
    select() {},
    add(option) {
      this.value = option.value;
    },
  };
}
globalThis.Option = class {
  constructor(name, value) {
    this.value = value;
  }
};
let form;
globalThis.document = { createElement: () => (form = node()) };
const dialog = Object.assign(new EventTarget(), node(), { open: true });
const user = {
  factors: [{ id: "test", factor_type: "totp", status: "verified" }],
};
let attempts = 0;
const client = {
  auth: {
    mfa: {
      async challengeAndVerify({ factorId, code }) {
        assert.equal(factorId, "test");
        assert.equal(code, "123456");
        return { error: ++attempts === 1 };
      },
    },
  },
};
assert.equal(await secondStep(dialog, client, {}), true);
const pending = secondStep(dialog, client, user);
form.querySelector("input").value = "123456";
const event = { preventDefault() {} };
await form.onsubmit(event);
assert.equal(form.querySelector("button").disabled, false);
await form.onsubmit(event);
assert.equal(await pending, true);
const cancel = secondStep(dialog, client, user);
dialog.dispatchEvent(new Event("close"));
assert.equal(await cancel, false);
const ops = [];
mountPrivacy(node(), {
  async rpc(name, { operation }) {
    assert.equal(name, "account_closure");
    ops.push(operation);
    return { data: operation === "request" };
  },
});
const [check, action] = form.querySelectorAll();
const tick = () => new Promise((resolve) => setImmediate(resolve));
check.onclick();
await tick();
globalThis.confirm = () => false;
action.onclick();
await tick();
globalThis.confirm = () => true;
action.onclick();
await tick();
action.onclick();
await tick();
assert.deepEqual(ops, ["status", "request", "cancel"]);
console.log("TOTP success/retry/cancel and closure workflow OK");
