import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { test } from "node:test";
import assert from "node:assert/strict";

const script = readFileSync(new URL("./worker.js", import.meta.url), "utf8");
const scope = "https://example.invalid/OpenSpring/";
const inbox = scope + "#notifications";

function harness(windows = []) {
  const handlers = new Map();
  const shown = [];
  const actions = [];
  const self = {
    addEventListener: (name, fn) => handlers.set(name, fn),
    registration: {
      scope,
      showNotification: async (title, options) => shown.push({ title, ...options }),
    },
    clients: {
      matchAll: async () => windows,
      openWindow: async (url) => actions.push(url),
    },
  };
  runInNewContext(script, { self, URL });
  function dispatch(type, event) {
    let pending;
    handlers.get(type)({ ...event, waitUntil: (promise) => { pending = promise; } });
    return pending;
  }
  const click = (tag = "openspring-inbox") => dispatch("notificationclick", {
    notification: {
      tag,
      data: { url: "https://other.invalid/" },
      close: () => actions.push("closed"),
    },
  });
  return { dispatch, shown, actions, click };
}

test("push never reads user data or untrusted destinations", async () => {
  const { dispatch, shown } = harness();
  await dispatch("push", { data: { json: () => assert.fail("payload parsed") } });
  await dispatch("push", {});
  assert.equal(shown.length, 2);
  assert.deepEqual(shown[0], shown[1]);
  assert.equal(shown[0].tag, "openspring-inbox");
  assert.equal(shown[0].data, undefined);
});

test("click preserves writer and ignores unrelated notifications", async () => {
  const { click, actions } = harness([{ url: scope + "#writer", focus: assert.fail }]);
  await click("other");
  assert.deepEqual(actions, []);
  await click();
  assert.deepEqual(actions, ["closed", inbox]);
});

test("click reuses an open inbox, falling back when closed", async () => {
  let focused = 0;
  const { click, actions } = harness([{
    url: inbox,
    focus: async () => { if (++focused > 1) throw Error("closed"); },
  }]);
  await click();
  assert.deepEqual(actions, ["closed"]);
  await click();
  assert.equal(focused, 2);
  assert.deepEqual(actions, ["closed", "closed", inbox]);
});
