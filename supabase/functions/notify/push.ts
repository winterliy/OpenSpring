// Only browser push services; never post to arbitrary subscription URLs.
export function validEndpoint(raw: unknown): raw is string {
  if (typeof raw !== "string" || raw.length > 1800) return false;
  try {
    const u = new URL(raw);
    return (
      u.protocol === "https:" &&
      !u.port &&
      !u.username &&
      !u.password &&
      !u.hash &&
      !u.search &&
      ((u.hostname === "fcm.googleapis.com" &&
        /^\/fcm\/send\/[\w:-]+$/.test(u.pathname)) ||
        (u.hostname === "updates.push.services.mozilla.com" &&
          /^\/wpush\/v[12]\/[\w-]+$/.test(u.pathname)) ||
        (u.hostname === "web.push.apple.com" && /^\/[\w-]+$/.test(u.pathname)))
    );
  } catch {
    return false;
  }
}
export function channels(values: unknown) {
  if (!Array.isArray(values)) return [];
  return [
    ...new Set(values.filter((v) => ["mail", "chat", "note"].includes(v))),
  ];
}
