// Input is the text inside include(...). Only top-level commas separate fields.
export function parseInclude(input: string): {
  name: string;
  args: Map<string, string>;
} {
  const args = new Map<string, string>();
  const closing: string[] = [];
  let name: string | undefined;
  let field = "";
  let equals = -1;

  function finish() {
    if (name === undefined) name = field.trim();
    else {
      const key = (equals < 0 ? field : field.slice(0, equals)).trim();
      // Preserve the existing key-only shorthand and explicit empty values.
      if (key) args.set(key, equals < 0 ? key : field.slice(equals + 1).trim());
    }
    field = "";
    equals = -1;
  }

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (ch === "\\" && i + 1 < input.length) {
      const next = input[++i];
      field += !closing.length && [",", "=", "\\"].includes(next)
        ? next
        : ch + next;
      continue;
    }
    if (ch === "[") closing.push("]");
    else if (ch === "(") closing.push(")");
    else if (ch === "{") closing.push("}");
    else if (ch === closing.at(-1)) closing.pop();
    else if (!closing.length) {
      if (ch === ",") {
        finish();
        continue;
      }
      if (ch === "=" && equals < 0) equals = field.length;
    }
    field += ch;
  }
  finish();
  return { name: name ?? "", args };
}
