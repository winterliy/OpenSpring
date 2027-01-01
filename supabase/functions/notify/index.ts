import { createClient } from "npm:@supabase/supabase-js@2.121.0";
import webpush from "npm:web-push@3.6.7";
import { channels, validEndpoint } from "./push.ts";
const db = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  { auth: { persistSession: false, autoRefreshToken: false } },
);
const headers = {
  "Access-Control-Allow-Origin": "https://winterliy.github.io",
  "Access-Control-Allow-Headers":
    "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Cache-Control": "no-store",
};
const reply = (value: unknown, status = 200) =>
  Response.json(value, { status, headers });
async function rpc(name: string, args: Record<string, unknown>) {
  const { data, error } = await db.rpc(name, args);
  if (error) throw Error("rpc");
  return data;
}
async function keys() {
  let value = await rpc("os_push_key", {});
  if (!value)
    value = await rpc("os_push_key", {
      candidate: JSON.stringify(webpush.generateVAPIDKeys()),
    });
  return JSON.parse(value);
}
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers });
  if (req.method !== "POST" || Number(req.headers.get("content-length")) > 4096)
    return reply({}, 400);
  const bearer = req.headers
    .get("authorization")
    ?.match(/^Bearer (\S+)$/i)?.[1];
  if (!bearer) return reply({}, 401);
  try {
    const {
      data: { user },
      error,
    } = await db.auth.getUser(bearer);
    if (error || !user?.email_confirmed_at) return reply({}, 401);
    const actor = user.id;
    const { op, endpoint, channels: selection, msg } = await req.json();
    if (op === "key") return reply({ key: (await keys()).publicKey });
    if (op === "save" || op === "remove") {
      const topics = channels(selection);
      if (!validEndpoint(endpoint) || (op === "save" && !topics.length))
        return reply({}, 400);
      await rpc("os_push", { op, actor, device: endpoint, topics });
    } else if (
      op === "send" &&
      typeof msg === "string" &&
      /^[0-9a-f-]{36}$/i.test(msg)
    ) {
      const targets = await rpc("os_push", { op, actor, msg });
      if (targets.length) {
        const key = await keys();
        await Promise.allSettled(
          targets.map(
            async ({ device, owner }: { device: string; owner: string }) => {
              if (!validEndpoint(device)) return;
              const auth = webpush.getVapidHeaders(
                new URL(device).origin,
                "https://winterliy.github.io/OpenSpring/",
                key.publicKey,
                key.privateKey,
                "aes128gcm",
              );
              const r = await fetch(device, {
                method: "POST",
                redirect: "error",
                headers: { ...auth, TTL: "120" },
                signal: AbortSignal.timeout(5000),
              });
              await r.body?.cancel();
              if ([404, 410].includes(r.status))
                await rpc("os_push", { op: "remove", actor: owner, device });
            },
          ),
        );
      }
    } else return reply({}, 400);
    return reply({ ok: true });
  } catch {
    return reply({ ok: false }, 400);
  }
});
