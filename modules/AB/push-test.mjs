import test from "node:test";
import assert from "node:assert/strict";
import { pushControls } from "./push.mjs";

function fixture() {
  const sub = {
    endpoint: "mock",
    toJSON: () => ({ endpoint: "mock" }),
    unsubscribe: async () => true,
  };
  const manager = {
    subscribe: async () => sub,
    getSubscription: async () => null,
  };
  const options = {
    applicationServerKey: "mock",
    registration: { pushManager: manager },
    save: async () => {},
    remove: async () => {},
  };
  return { options, manager, sub };
}

test("remounted panels cannot change the same manager concurrently", async () => {
  const { options } = fixture();
  let release;
  const wait = new Promise(resolve => { release = resolve; });
  const active = pushControls({ ...options, save: () => wait }).enable();
  const other = pushControls(options);
  await assert.rejects(other.disable(), /처리 중/);
  release();
  await active;
  await other.disable();
});

test("partial rollback retains both errors and allows retry", async () => {
  const { options, sub } = fixture();
  sub.unsubscribe = async () => false;
  const flow = pushControls({ ...options, save: async () => false });
  await assert.rejects(flow.enable(), err =>
    err instanceof AggregateError && err.errors.length === 2);
  await pushControls(options).enable();
});

test("existing subscription survives rejected registration and server removal", async () => {
  const { options, manager, sub } = fixture();
  manager.getSubscription = async () => sub;
  let removed = 0;
  sub.unsubscribe = async () => { removed++; return true; };
  const flow = pushControls({ ...options, save: async () => false, remove: async () => false });
  await assert.rejects(flow.enable(), /등록 실패/);
  await assert.rejects(flow.disable(), /철회 실패/);
  assert.equal(removed, 0);
  await pushControls(options).disable();
  assert.equal(removed, 1);
});

test("permission denial skips save and releases lock", async () => {
  const { options, manager } = fixture();
  const denied = new Error("denied");
  manager.subscribe = async () => { throw denied; };
  options.save = () => assert.fail("must not save");
  const flow = pushControls(options);
  await assert.rejects(flow.enable(), denied);
  await flow.disable();
});
