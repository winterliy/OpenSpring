import { destinations, personalNames, publishingKinds } from "../../catalog";

export type ServiceKind =
  "personal" | "public" | "messaging" | "external" | "internal";

// Navigation metadata only. Each service must enforce its own access rules.
export function classifyService(path: string): ServiceKind {
  if (Object.hasOwn(destinations, path)) return "external";
  if (path === "mail" || path === "note" || path === "chat") return "messaging";
  if (
    Object.hasOwn(personalNames, path) ||
    path === "memo" ||
    path === "calendar" ||
    path === "keep"
  )
    return "personal";
  if (publishingKinds.includes(path)) return "public";
  return "internal";
}
