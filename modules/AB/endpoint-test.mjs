import { test } from "node:test";
import assert from "node:assert/strict";
import {
  validEndpoint,
  channels,
} from "../../supabase/functions/notify/push.ts";
test("push endpoint allowlist, channels", () => {
  const valid = "https://fcm.googleapis.com/fcm/send/token";
  assert.ok(validEndpoint(valid));
  for (const address of [
    "http://example.test/",
    valid + "?bad",
    valid + "#hash",
    "https://user@fcm.googleapis.com/fcm/send/token",
    "https://fcm.googleapis.com.example.org/fcm/send/token",
  ])
    assert.ok(!validEndpoint(address));
  assert.deepEqual(channels(["mail", "mail", "signal", "note"]), [
    "mail",
    "note",
  ]);
});
