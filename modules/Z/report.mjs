import { summarize } from "./perf.mjs";

// Use only an already supplied test page. Never create a browser or send reports.
export async function measure(page, flow, run, emit = console.log) {
  const browser = page.context?.().browser()?.browserType().name();
  if (!browser) return run(() => page.reload());
  const start = performance.now();
  const total = summarize([]);
  let since = Infinity;
  let incomplete = false;
  try {
    since = await page.evaluate(() => performance.now());
  } catch {
    // A navigation can interrupt timing setup. Still run the actual checks.
    incomplete = true;
  }
  const collect = async () => {
    try {
      const entries = await page.evaluate((mark) =>
        performance.getEntriesByType("resource")
          .filter(e => e.startTime >= mark)
          .map(({name, transferSize, encodedBodySize}) => ({name, transferSize, encodedBodySize})), since);
      const part = summarize(entries);
      for (const key in total) total[key] += part[key];
    } catch {
      incomplete = true;
    }
  };
  const reload = async () => {
    await collect();
    since = Infinity;
    await page.reload();
    since = 0;
  };
  let status = "failed";
  try {
    const value = await run(reload);
    status = "passed";
    return value;
  } finally {
    await collect();
    emit("OS-QA " + JSON.stringify({browser, flow, status, incomplete,
      elapsedMs: Math.round(performance.now() - start), ...total}));
  }
}
