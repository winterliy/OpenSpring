import { dedupe } from "./dedupe.mjs";
import { normalize } from "./crawler.mjs";

// Only publish text explicitly cleared for redistribution. Keep validators private.
export function publishRows(rows, cache = {}, scopes = []) {
  // Never broaden malformed or query-specific permissions into path grants.
  const approved = scopes.filter((scope) => {
    if (typeof scope !== "string" || /[?#\\]/.test(scope)) return false;
    const base = URL.parse(scope);
    return base?.protocol === "https:" && normalize(scope, scope) === scope;
  });
  const candidates = rows.map(({ url, title, summary }) => {
    const meta = cache[url];
    const row = { url, title, summary, digest: meta?.digest };
    if (meta?.body && approved.some((scope) => normalize(url, scope) === url))
      row.body = meta.body.slice(0, 1200);
    return row;
  });
  return dedupe(candidates).map(({ digest, ...row }) => row);
}
