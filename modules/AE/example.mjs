import * as installed from "./sdk.mjs";

// Stable 1.x releases only. Build metadata does not change compatibility.
const stableV1 = /^1\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/;

function unsupported() {
  throw Object.assign(new Error("UNSUPPORTED_VERSION"), { code: "UNSUPPORTED_VERSION" });
}

export function createCompatibleClient(options, sdk = installed) {
  if (typeof sdk?.version !== "string" || !stableV1.test(sdk.version) ||
      typeof sdk.createClient !== "function") unsupported();
  const wiki = sdk.createClient(options);
  if (typeof wiki?.list !== "function" || typeof wiki.get !== "function") unsupported();
  return wiki;
}

export async function firstDocument(baseUrl, publicKey, fetch = globalThis.fetch) {
  const wiki = createCompatibleClient({ baseUrl, publicKey, fetch });
  const [first] = await wiki.list({ limit: 1 });
  return first ? wiki.get(first.title) : null;
}
