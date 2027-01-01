import { chromium } from "playwright";
import { createServer } from "vite";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("../../", import.meta.url));
const server = await createServer({
  root,
  configFile: false,
  server: { host: "127.0.0.1", port: 0, watch: null },
  optimizeDeps: { noDiscovery: true },
  plugins: [
    {
      name: "offline-community",
      enforce: "pre",
      resolveId(id) {
        if (id === "./cloud") return "\0mock-cloud";
      },
      load(id) {
        if (id === "\0mock-cloud")
          return 'export const client=window.stub,account=()=>{},currentMember=()=>({id:"viewer"})';
      },
    },
  ],
});
let browser;
try {
  await server.listen();
  const base = server.resolvedUrls.local[0];
  browser = await chromium.launch({ headless: true });
  const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
  p.setDefaultTimeout(5000);
  await p.route("**/*", (route) => {
    const u = route.request().url();
    if (!u.startsWith(base)) return route.abort();
    if (u === base + "fixture")
      return route.fulfill({ contentType: "text/html", body: "<main></main>" });
    return route.continue();
  });
  await p.goto(base + "fixture");
  await p.evaluate(async () => {
    window.calls = [];
    window.stub = {
      rpc(name, { op } = {}) {
        calls.push(op || name);
        const data =
          op === "state"
            ? { owner: window.own, member: false }
            : op === "follow"
              ? { reciprocal: true }
              : op === "roster"
                ? [{ alias: "테스터", grade: "pending" }]
                : op === "queue"
                  ? []
                  : "viewer";
        return Promise.resolve({ data });
      },
      from(table) {
        calls.push(table);
        const data = table === "community_spaces" ? [window.room] : [];
        const query = {
          select() {
            return query;
          },
          eq() {
            return query;
          },
          order() {
            return query;
          },
          limit() {
            return query;
          },
          is() {
            return query;
          },
          insert() {
            return query;
          },
          delete() {
            return query;
          },
          then(ok) {
            return Promise.resolve({ data }).then(ok);
          },
        };
        return query;
      },
    };
    const { spaces } = await import("/spaces.ts");
    window.draw = async (kind, own = false, enhanced = false, id = "test") => {
      window.calls = [];
      window.own = own;
      window.room = {
        id: "test",
        kind,
        title: "공간",
        creator: "another",
        description: "",
        space_members: [],
        ...(enhanced ? { approval: kind === "cafe", skin: "plain" } : {}),
      };
      await spaces(document.querySelector("main"), kind, id);
    };
  });
  const calls = () => p.evaluate(() => window.calls);
  const click = (text) => p.getByText(text, { exact: true }).click();
  await p.evaluate(() => draw("cafe"));
  assert.equal((await calls()).length, 3);
  await click("가입하기");
  await p.getByText("탈퇴하기").waitFor();
  assert.deepEqual((await calls()).slice(3), ["space_members", "wiki_posts"]);
  await p.evaluate(() => draw("blog"));
  await click("구독하기");
  await p.getByText("구독 취소").waitFor();
  assert.deepEqual((await calls()).slice(3), ["space_members"]);
  await p.evaluate(() => draw("blog", false, true));
  await click("구독하기");
  await p.getByText("서로 이웃").waitFor();
  assert.deepEqual((await calls()).slice(3), ["follow"]);
  await click("구독 취소");
  await click("실행 취소");
  await p.getByText("서로 이웃").waitFor();
  await p.evaluate(() => draw("cafe", false, true));
  await click("가입 신청");
  await p.getByText("신청 취소").waitFor();
  assert.equal(await p.locator(".forum button:visible").count(), 0);
  await click("신청 취소");
  await p.getByText("가입 신청").waitFor();
  await p.evaluate(() => draw("cafe", true, true));
  await click("가입 심사 및 운영진");
  await click("승인");
  assert.ok((await calls()).includes("accept"));
  await p.evaluate(() => draw("blog", true, true));
  await click("스킨 및 예약 발행");
  await p.selectOption(".spaceManager select", "forest");
  await click("스킨 적용");
  await p.waitForSelector("[data-skin=forest]");
  const tomorrow = new Date(Date.now() + 86400000);
  const local = new Date(
    tomorrow.getTime() - 60000 * tomorrow.getTimezoneOffset(),
  )
    .toISOString()
    .slice(0, 16);
  await p.fill(".spaceManager input[type=datetime-local]", local);
  await p.fill(".spaceManager input:not([type])", "글");
  await p.fill(".spaceManager textarea", "내용");
  await click("발행 예약");
  assert.ok((await calls()).includes("schedule"));
  await p.evaluate(() => draw("blog", false, true, ""));
  assert.ok((await calls()).includes("space_feed_preview"));
  console.log(
    "P legacy and enhanced controls OK. Signed detail 4 → 3, join 5 → 2, subscribe 5 → 1 calls.",
  );
} finally {
  await browser?.close();
  await server.close();
}
