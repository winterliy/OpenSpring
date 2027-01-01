import { createLocale } from "./index";
import { labels } from "./labels";
import { currencies, preferences, zones } from "./preferences";
import { parseAmount } from "./amount";

export function mount(
  host: HTMLElement,
  ctx: { mode: string; query: string; userId: string | null },
): void | (() => void) {
  if (ctx.mode !== "language") return;
  const prefs = preferences();
  const locale = createLocale(prefs.language);
  const panel = document.createElement("section");
  panel.className = "panel";
  panel.innerHTML = `<h2></h2><p></p>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,14rem),1fr));gap:1rem">
      <label><span></span><select><option lang="ko" value="ko">한국어</option><option lang="en" value="en">English</option></select></label>
      <label><span></span><select></select></label>
      <label><span></span><select></select></label>
      <label><span></span><input type="text" inputmode="decimal" maxlength="30" value="12345.67"></label>
    </div>
    <dl style="display:grid;grid-template-columns:auto 1fr;gap:.6rem;overflow-wrap:anywhere">
      <dt></dt><dd></dd><dt></dt><dd></dd><dt></dt><dd></dd><dt></dt><dd></dd>
    </dl>
    <button type="button"></button> <output role="status"></output>`;
  const [language, zone, currency] = panel.querySelectorAll("select");
  const input = panel.querySelector("input")!;
  const reset = panel.querySelector("button")!;
  const status = panel.querySelector("output")!;
  const captions = panel.querySelectorAll("span, dt");
  const [date, time, number, total] = panel.querySelectorAll("dd");
  for (const el of panel.querySelectorAll<HTMLElement>("input,select")) {
    el.style.cssText =
      "display:block;width:100%;box-sizing:border-box;margin-top:.35rem;padding:.65rem;background:var(--paper);color:inherit;border:1px solid var(--line);border-radius:.5rem";
  }
  for (const value of zones)
    zone.add(new Option(value.replaceAll("_", " "), value));
  for (const value of currencies) currency.add(new Option(value, value));
  language.value = prefs.language;
  zone.value = prefs.zone;
  currency.value = prefs.currency;
  function amounts() {
    const n = parseAmount(input.value);
    input.setAttribute("aria-invalid", String(n === null));
    number.textContent =
      n === null ? labels(locale.language).invalid : locale.number(n);
    total.textContent = n === null ? "—" : locale.currency(n, currency.value);
  }
  function paint(save = false) {
    locale.setLanguage(language.value);
    panel.lang = locale.language;
    const l = labels(locale.language);
    panel.querySelector("h2")!.textContent = l.title;
    panel.querySelector("p")!.textContent = l.description;
    [
      locale.t("settings.language"),
      l.zone,
      l.currency,
      l.amount,
      l.date,
      l.time,
      l.number,
      l.total,
    ].forEach((v, i) => (captions[i].textContent = v));
    reset.textContent = l.reset;
    const now = new Date();
    date.textContent = locale.date(now, zone.value);
    time.textContent = locale.time(now, zone.value);
    amounts();
    if (save)
      status.value = prefs.save(locale.language, zone.value, currency.value)
        ? l.saved
        : l.temporary;
  }
  language.onchange = zone.onchange = currency.onchange = () => paint(true);
  input.oninput = amounts;
  reset.onclick = () => {
    language.value = "ko";
    zone.value = "Asia/Seoul";
    currency.value = "KRW";
    input.value = "12345.67";
    paint(true);
  };
  paint();
  host.append(panel);
  return () => panel.remove();
}
