// Bundled with the application. No translation endpoint or third-party script.
const languages = { ko: "ko-KR", en: "en-US" } as const;
type Language = keyof typeof languages;
type Preferences = Pick<Storage, "getItem" | "setItem">;
const preference = "osLanguage";

const strings = new Map<string, readonly [string, string?]>([
  ["settings.language", ["언어", "Language"]],
  ["settings.title", ["설정", "Settings"]],
  ["settings.reset", ["설정 초기화", "Reset settings"]],
  ["settings.theme", ["화면 테마", "Theme"]],
  ["settings.reading", ["화면과 읽기", "Display and reading"]],
  ["settings.search", ["검색과 기록", "Search and history"]],
  ["search.submit", ["검색", "Search"]],
  ["search.next", ["다음", "Next"]],
  ["search.previous", ["이전", "Previous"]],
  ["search.recent", ["최근 검색", "Recent searches"]],
  ["account.login", ["로그인", "Sign in"]],
  ["account.logout", ["로그아웃", "Sign out"]],
  ["account.profile", ["내 계정", "My account"]],
  ["wiki.edit", ["편집", "Edit"]],
  ["wiki.history", ["문서 역사"]],
]);

function resolveLanguage(raw: string): Language {
  return /^en(?:[-_]|$)/i.test(raw.trim()) ? "en" : "ko";
}

export function createLocale(language = "ko", storage?: Preferences) {
  let current = resolveLanguage(language);
  try {
    const saved = storage?.getItem(preference);
    if (saved === "en" || saved === "ko") current = saved;
  } catch {
    // Private browsing may deny storage access.
  }

  const numbers = new Map<string, Intl.NumberFormat>();
  const dates = new Map<string, Intl.DateTimeFormat>();
  function formatter<T>(cache: Map<string,T>, key: string, build: () => T): T {
    const hit = cache.get(key);
    if (hit !== undefined) return hit;
    const value = build();
    if (cache.size >= 32) cache.delete(cache.keys().next().value!);
    cache.set(key, value);
    return value;
  }

  function temporal(value: Date, zone: string, kind: "date" | "time") {
    const fmt = formatter(dates, kind + ":" + zone, () =>
      new Intl.DateTimeFormat(languages[current], {
        timeZone: zone,
        ...(kind === "date" ? { dateStyle: "medium" } : { timeStyle: "short" }),
      }));
    return fmt.format(value);
  }

  return {
    get language() { return current; },
    setLanguage(raw: string) {
      const next = resolveLanguage(raw);
      if (next === current) return;
      current = next;
      numbers.clear();
      dates.clear();
      try { storage?.setItem(preference, next); } catch { /* session only */ }
    },
    t(key: string) {
      const pair = strings.get(key);
      return pair?.[current === "ko" ? 0 : 1] ?? pair?.[0] ?? key;
    },
    number(value: number) {
      return formatter(numbers, "", () => new Intl.NumberFormat(languages[current])).format(value);
    },
    currency(value: number, code: string) {
      const currency = code.toUpperCase();
      if (!/^[A-Z]{3}$/.test(currency)) throw new RangeError("Invalid currency code");
      return formatter(numbers, currency, () =>
        new Intl.NumberFormat(languages[current], {style: "currency", currency})).format(value);
    },
    date(value: Date, zone = "Asia/Seoul") { return temporal(value, zone, "date"); },
    time(value: Date, zone = "Asia/Seoul") { return temporal(value, zone, "time"); },
  };
}

// Append outside the settings form so its generic input handler cannot write twice.
export function languagePicker(locale: ReturnType<typeof createLocale>, repaint: () => void) {
  const label = document.createElement("label");
  const caption = document.createElement("span");
  const select = document.createElement("select");
  for (const [code, name] of [["ko","한국어"], ["en","English"]]) {
    const option = document.createElement("option");
    option.value = option.lang = code;
    option.textContent = name;
    select.append(option);
  }
  function paint() {
    caption.textContent = locale.t("settings.language");
    label.lang = select.value = locale.language;
  }
  select.onchange = () => {
    locale.setLanguage(select.value);
    paint();
    repaint();
  };
  label.append(caption, select);
  paint();
  return label;
}
