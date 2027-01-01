import assert from "node:assert/strict";
import { profileSnapshot, securityPanel } from "./protection.ts";

const member = {
  email: "test@example.invalid",
  email_confirmed_at: "2027-01-01",
  created_at: "2026-12-01",
  last_sign_in_at: "2027-01-02",
  user_metadata: { secret: "hidden" },
  identities: ["hidden"],
};
assert.deepEqual(Object.keys(profileSnapshot(member)), [
  "email",
  "emailConfirmedAt",
  "createdAt",
  "lastSignInAt",
]);
const nodes = new Map();
const panel = {
  isConnected: true,
  querySelector(key) {
    if (!nodes.has(key)) nodes.set(key, {});
    return nodes.get(key);
  },
};
globalThis.document = { createElement: () => panel };
const page = { querySelector: () => ({ append() {} }) };
const calls = [];
const client = {
  auth: {
    async signOut({ scope }) {
      calls.push(scope);
      return { error: calls.length === 1 };
    },
  },
};
securityPanel(page, member, client, () => {});
const button = panel.querySelector("[data-others]");
globalThis.confirm = () => false;
await button.onclick();
assert.equal(calls.length, 0);
globalThis.confirm = () => true;
await button.onclick();
assert.equal(button.disabled, false);
await Promise.all([button.onclick(), button.onclick()]);
assert.equal(button.disabled, true);
assert.deepEqual(calls, ["others", "others"]);
console.log(
  "Account export allowlist and session revoke cancel, retry, dedup OK",
);
