type Language = "ko" | "en";

export const zones = [
  "Asia/Seoul", "UTC", "Asia/Tokyo", "Asia/Shanghai", "Asia/Singapore",
  "Asia/Kolkata", "Asia/Dubai", "Australia/Sydney", "Pacific/Auckland",
  "Europe/London", "Europe/Paris", "Europe/Berlin", "Africa/Cairo",
  "America/New_York", "America/Chicago", "America/Denver",
  "America/Los_Angeles", "America/Sao_Paulo", "Pacific/Honolulu",
];
export const currencies = [
  "KRW", "USD", "JPY", "CNY", "EUR", "GBP", "CAD", "AUD", "NZD",
  "SGD", "INR", "AED", "EGP", "BRL",
];

export function preferences() {
  const persisted = new Map<string, string | null>();
  function read(key: string, choices: string[]) {
    try {
      const value = localStorage.getItem(key);
      persisted.set(key, value);
      if (value && choices.includes(value)) return value;
    } catch {
      // Storage can be disabled even when localStorage exists.
    }
    return choices[0];
  }

  const state = {
    language: read("osLanguage", ["ko", "en"]) as Language,
    zone: read("osZone", zones),
    currency: read("osCurrency", currencies),
    save(language: Language, zone: string, currency: string): boolean {
      if ((language !== "ko" && language !== "en") ||
          !zones.includes(zone) || !currencies.includes(currency)) return false;
      Object.assign(state, { language, zone, currency });
      const entries = { osLanguage: language, osZone: zone, osCurrency: currency };
      try {
        for (const [key, value] of Object.entries(entries)) {
          if (persisted.get(key) === value) continue;
          localStorage.setItem(key, value);
          persisted.set(key, value);
        }
        return true;
      } catch {
        // Keep the current selection usable and retry unsaved fields on next save.
        return false;
      }
    },
  };
  return state;
}
