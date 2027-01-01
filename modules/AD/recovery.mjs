// Node-only tool. No network, credentials, browser storage or production DB.
import { createHash } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import { gzipSync, gunzipSync } from "node:zlib";

export const limit = 16 * 1024 * 1024;
const format = "os-drill-v1";
const digest = (data) => createHash("sha256").update(data).digest("hex");
const object = (value) =>
  value !== null &&
  typeof value === "object" &&
  Object.getPrototypeOf(value) === Object.prototype;
function check(ok) {
  if (!ok) throw Error("Invalid recovery data");
}

function validate(tables) {
  check(object(tables) && Object.keys(tables).length > 0);
  for (const [name, rows] of Object.entries(tables)) {
    check(
      /^[a-z][a-z0-9_]{0,62}$/.test(name) &&
        !Object.hasOwn(Object.prototype, name),
    );
    check(Array.isArray(rows) && rows.every(object));
  }
}

export function snapshot(tables) {
  validate(tables);
  const raw = Buffer.from(JSON.stringify(tables));
  check(
    raw.length <= limit &&
      isDeepStrictEqual(strictJSON(raw.toString()), tables),
  );
  return JSON.stringify({
    format,
    sha256: digest(raw),
    payload: gzipSync(raw).toString("base64"),
  });
}

export function restore(jsonString) {
  check(
    typeof jsonString === "string" &&
      Buffer.byteLength(jsonString) <= limit * 2,
  );
  const data = strictJSON(jsonString);
  check(
    object(data) && data.format === format && typeof data.payload === "string",
  );
  const compressed = Buffer.from(data.payload, "base64");
  check(compressed.toString("base64") === data.payload);
  const raw = gunzipSync(compressed, { maxOutputLength: limit });
  check(digest(raw) === data.sha256);
  const tables = strictJSON(
    new TextDecoder("utf-8", { fatal: true }).decode(raw),
  );
  validate(tables);
  return tables;
}

export function reconcile(expected, actual) {
  validate(expected);
  if (!object(actual)) throw Error("Invalid restore target");
  const counts = Object.fromEntries(
    [...new Set([...Object.keys(expected), ...Object.keys(actual)])].map(
      (name) => [
        name,
        {
          expected: expected[name]?.length ?? null,
          actual: actual[name]?.length ?? null,
        },
      ],
    ),
  );
  return { ok: isDeepStrictEqual(expected, actual), counts };
}

// Do not copy untrusted labels, exception text, row contents, identifiers or paths.
export function report(event) {
  const type = ["restore_ok", "restore_failed", "mismatch"].includes(
    event?.type,
  )
    ? event.type
    : "unknown";
  return { type, alert: type !== "restore_ok", time: new Date().toISOString() };
}

export function fromExport(data) {
  if (data?.format !== "os-v1") {
    validate(data);
    return data;
  }
  check(
    Object.keys(data).length === 2 &&
      Array.isArray(data.items) &&
      data.items.length <= 5000,
  );
  const keys = new Set();
  return {
    workspace: data.items.map((entry) => {
      check(Array.isArray(entry) && entry.length === 2);
      const [key, value] = entry;
      check(
        typeof key === "string" &&
          /^(draft:|os:meta:)/.test(key) &&
          typeof value === "string" &&
          !keys.has(key),
      );
      keys.add(key);
      if (key.startsWith("os:meta:")) {
        const meta = strictJSON(value);
        check(
          object(meta) &&
            Object.entries(meta).every(
              ([k, v]) =>
                ["status", "due", "tags", "memo", "relation", "more"].includes(
                  k,
                ) && typeof v === "string",
            ),
        );
        const links = strictJSON(meta.more || "[]");
        check(
          Array.isArray(links) && links.every((v) => typeof v === "string"),
        );
      }
      return { key, value };
    }),
  };
}

// Compare decimal values rather than spelling, so 1.20 and 12e-1 remain valid.
function decimal(token) {
  const [mantissa, exponent = "0"] = token.toLowerCase().split("e");
  const [whole, fraction = ""] = mantissa.replace("-", "").split(".");
  const digits = (whole + fraction).replace(/^0+/, "");
  if (!digits) return "0";
  let end = digits.length;
  while (digits[end - 1] === "0") end--;
  return (
    digits.slice(0, end) +
    "e" +
    (Number(exponent) - fraction.length + digits.length - end)
  );
}

function strictJSON(text) {
  try {
    // Native parsing validates syntax. Inspect original keys and decimal tokens
    // before using the parsed object, where duplicates or rounding are invisible.
    const data = JSON.parse(text);
    const stack = [];
    const number = /[-+0-9.eE]+/y;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (c === "{" || c === "[") {
        check(stack.length < 128);
        stack.push(c === "{" ? new Set() : null);
      } else if (c === "}" || c === "]") stack.pop();
      else if (c === '"') {
        const start = i;
        while (text[++i] !== '"') if (text[i] === "\\") i++;
        let after = i + 1;
        while (/\s/.test(text[after])) after++;
        if (text[after] === ":") {
          const keys = stack.at(-1);
          const key = JSON.parse(text.slice(start, i + 1));
          check(!keys.has(key));
          keys.add(key);
        }
      } else if (c === "-" || (c >= "0" && c <= "9")) {
        number.lastIndex = i;
        const token = number.exec(text)[0];
        const value = Number(token);
        check(Number.isFinite(value) && !Object.is(value, -0));
        check(!Number.isInteger(value) || Number.isSafeInteger(value));
        check(decimal(token) === decimal(String(value)));
        i = number.lastIndex - 1;
      }
    }
    return data;
  } catch {
    throw Error("Invalid recovery data");
  }
}

export function parseExport(text) {
  check(typeof text === "string" && Buffer.byteLength(text) <= limit);
  const data = strictJSON(text);
  if (data?.format === "os-v1") check(Buffer.byteLength(text) <= 12000000);
  return fromExport(data);
}
