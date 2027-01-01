import "./scripts/document-index-test.mjs";
import "./scripts/merge-test.mjs";
import "./scripts/relevance-test.mjs";
import { memberTest } from "./scripts/member-test.mjs";
import { runnerTest } from "./scripts/runner-test.mjs";
import { studioTest } from "./scripts/studio-test.mjs";
import { chromium } from "playwright";
import { preview } from "vite";
import assert from "node:assert/strict";
const server = await preview({
  preview: { host: "127.0.0.1", port: 0, strictPort: false },
});
const previewURL = "http://127.0.0.1:" + server.httpServer.address().port + "/";
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage();
  // Core flows must also work on a static host without repository access.
  const repoRequests = [];
  await page.route(
    /^https?:\/\/(?:[a-z0-9-]+\.)*(?:github\.com|githubusercontent\.com)\//i,
    (r) => {
      repoRequests.push(new URL(r.request().url()).host);
      return r.abort();
    },
  );
  await page.route("https://winterliy.github.io/INAZINA/**", (r) => {
    repoRequests.push("INAZINA");
    return r.abort();
  });
  page.setDefaultTimeout(15000);
  page.on("pageerror", console.error);
  await page.route("**/rpc/hot_topics", (r) =>
    r.fulfill({ json: [{ topic: "문법" }, { topic: "OpenSpring" }] }),
  );
  await page.goto(process.env.TEST_URL ?? previewURL);
  await page.waitForSelector("body[data-post-count]");
  assert.ok(
    Number(await page.locator("body").getAttribute("data-post-count")) > 0,
  );
  assert.equal(
    await page.evaluate(() =>
      performance
        .getEntriesByType("resource")
        .some((e) => /posts\.json|changes\.json|\/revisions\//.test(e.name)),
    ),
    false,
  );
  assert.deepEqual(repoRequests, []);
  await page.focus("a.banner");
  await page.keyboard.press("Enter");
  await page.waitForSelector(".aboutHero");
  for (const section of ["team", "join"]) {
    await page.click(`.about > nav a[href="#about/${section}"]`);
    await page.waitForFunction(
      (id) => document.activeElement?.closest("#" + id) !== null,
      section,
    );
  }
  await page.setViewportSize({ width: 390, height: 850 });
  assert.ok(await page.evaluate(() => document.body.scrollWidth <= innerWidth));
  await page.click('.about footer a[href="#"]');
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.fill("form input", "ㅅㄱㅎ");
  await page.press("form input", "Enter");
  await page.waitForSelector(".scopes");
  assert.equal(await page.locator(".card h3").first().innerText(), "시각화");
  await page.click(".card");
  await page.waitForSelector("canvas");
  await page.waitForSelector("article svg");
  assert.equal(await page.locator("canvas").count(), 2);
  await page.click('[href="#writer"]');
  await page.fill(
    "textarea",
    "---\ntitle: Test\n---\n= Sample =\n[[OpenSpring]] [* note]\n<script>alert(1)</script>\n",
  );
  await page.waitForSelector("article .wiki");
  assert.equal(await page.locator("article script").count(), 0);
  await page.click('[href="#recent"]');
  await page.getByRole("heading", { name: "문법 안내" }).click();
  await page.waitForSelector(".katex");
  await page.waitForSelector("td");
  await page.click('[href="#map"]');
  await page.waitForSelector("article svg");
  await page.click('[href="#writer"]');
  await page.fill(
    "textarea",
    "---\ntitle: Media\n---\n# 첫 화면\n# 다음 화면\n",
  );
  await page.evaluate(async () => {
    const c = document.createElement("canvas"),
      ctx = c.getContext("2d");
    ctx.fillStyle = "green";
    ctx.fillRect(0, 0, 300, 150);
    const stream = c.captureStream(20);
    const rec = new MediaRecorder(stream, {
      mimeType: "video/webm;codecs=vp8",
    });
    const clip = new Promise(
      (resolve) => (rec.ondataavailable = (e) => resolve(e.data)),
    );
    rec.start();
    await new Promise((resolve) => (rec.onstart = resolve));
    for (let i = 0; i < 10; i++) {
      ctx.fillStyle = i % 2 ? "green" : "blue";
      ctx.fillRect(0, 0, 300, 150);
      stream.getVideoTracks()[0].requestFrame();
      await new Promise((r) => setTimeout(r, 40));
    }
    rec.stop();
    const dt = new DataTransfer();
    if (!(await clip).size) throw Error("Empty test recording");
    stream.getTracks().forEach((t) => t.stop());
    dt.items.add(new File([await clip], "test.webm", { type: "video/webm" }));
    const blob = await new Promise((r) => c.toBlob(r));
    for (let i = 0; i < 2; i++)
      dt.items.add(new File([blob], i + ".png", { type: "image/png" }));
    document
      .querySelector("textarea")
      .dispatchEvent(new DragEvent("drop", { dataTransfer: dt }));
  });
  await page.waitForSelector(".gallery img");
  await page.locator("video").evaluate(async (v) => {
    v.muted = true;
    await v.play();
    v.pause();
  });
  await page.locator(".gallery img").first().click();
  await page.waitForSelector("dialog img");
  await page.keyboard.press("Escape");
  await page.getByText("발표 미리보기", { exact: true }).click();
  await page.keyboard.press("ArrowRight");
  await page.waitForSelector(".present nav");
  await page.keyboard.press("Escape");
  assert.equal(await page.locator(".present").count(), 0);
  await page.locator(".brand").click();
  await page.waitForSelector(".stand");
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    if (!process.env.TEST_URL)
      await page.screenshot({ path: "/tmp/check" + width + ".png" });
  }
  await page.click(".tabs button:nth-child(2)");
  await page.waitForSelector('#listing [href^="#cat/"]');
  await page.click('[href="#special"]');
  await page.click('main [href="#wanted"]');
  await page.waitForSelector(".panel h3");
  await page.click('[href="#recent"]');
  await page.getByRole("heading", { name: "표 만들기", exact: true }).click();
  await page.waitForSelector('td[colspan="2"]');
  await page.click('[href="#recent"]');
  await page.getByRole("heading", { name: "문법 안내", exact: true }).click();
  await page.click('[href^="#history/"]');
  await page.waitForSelector("select");
  await page.waitForSelector(".added");
  await page.click('[href="#writer"]');
  await page.getByText("변경 비교", { exact: true }).click();
  await page.waitForSelector("dialog .added");
  await page.keyboard.press("Escape");
  await page.click(".top .help");
  await page.waitForSelector(".service .row");
  const links = await page
    .locator(".service .row")
    .evaluateAll((as) => as.map((a) => a.href));
  assert.equal(links.length, 4);
  for (const href of links) assert(new URL(href).hash.startsWith("#support/"));
  assert.equal(
    await page
      .locator('[href="#calc"],[href="#units"],[href="#clock"]')
      .count(),
    0,
  );
  await page.route("https://api.open-meteo.com/**", (r) =>
    r.fulfill({
      json: {
        current: {
          temperature_2m: 17,
          weather_code: 0,
          relative_humidity_2m: 60,
          apparent_temperature: 16,
          time: "2027-01-01T12:00",
        },
        daily: {
          temperature_2m_min: [1, 2, 3],
          temperature_2m_max: [4, 5, 6],
          time: ["2027-01-01", "2027-01-02", "2027-01-03"],
          precipitation_probability_max: [0, 10, 20],
        },
      },
    }),
  );
  await page.click('.utilities [href="#weather"]');
  await page.selectOption('[aria-label="날씨 지역"]', "제주");
  await page.waitForSelector(".weatherNow strong");
  await page.waitForFunction(
    () => document.querySelector(".weatherNow strong")?.textContent === "17°",
  );
  assert.equal(await page.locator(".days div").count(), 3);
  const openHash = async (h) => {
    await page.evaluate((h) => (location.hash = h), h);
  };
  await openHash("");
  await page.waitForSelector("#weather + .trendBox .trendNow a");
  await page.getByRole("button", { name: "인기 검색어 펼치기" }).click();
  assert.equal(await page.locator("#trendList li").count(), 2);
  await page.locator("#trendList a").first().click();
  await page.waitForSelector(".resultStream");
  const beforeSkip = page.url();
  await page.locator(".skipMain").focus();
  await page.keyboard.press("Enter");
  assert.equal(
    await page.evaluate(
      () => document.activeElement === document.querySelector("main"),
    ),
    true,
  );
  assert.equal(page.url(), beforeSkip);
  await page.evaluate(() => (localStorage.osExternal = "off"));
  await openHash("search/OpenSpring에서는/title");
  await page.locator('.resultStream a.card[href="#w/OpenSpring"]').waitFor();
  await page.getByText("역링크순", { exact: true }).click();
  await page
    .locator(".resultStream a.card small")
    .filter({ hasText: /역링크 [0-9]+개/ })
    .first()
    .waitFor();
  await openHash("search/12*7");
  await page.getByText("84", { exact: true }).first().waitFor();
  await openHash("search/3km m");
  await page.getByText("3000 m", { exact: true }).first().waitFor();
  await openHash("search/뉴욕 시간");
  await page.waitForSelector('.instant [aria-label="도시"]');
  await openHash("search/제주 날씨");
  await page.waitForSelector(".instant .weatherNow");
  let requests = 0;
  const webIndex = "**/web-index.json";
  await page.route(webIndex, (route) =>
    ++requests === 1
      ? route.fulfill({ status: 503 })
      : route.fulfill({
          json: [
            {
              title: "서울 자료",
              url: "https://example.org/",
              summary: "서울",
            },
          ],
        }),
  );
  await openHash("search/서울/web");
  await page.getByRole("button", { name: "OpenSpring 웹 다시 시도" }).click();
  await page
    .locator(".outsideResults a")
    .filter({ hasText: "서울 자료" })
    .first()
    .waitFor();
  assert.equal(requests, 2);
  await page.unroute(webIndex);
  await page.locator(".searchPages a").getByText("다음").click();
  await page.locator(".searchPages a").getByText("이전").waitFor();
  assert.match(page.url(), /web\/score\/2$/);
  await openHash(
    "search/" + encodeURIComponent("https://youtu.be/abcdefghijk") + "/youtube",
  );
  await page.locator(".ytResults article").first().waitFor();
  await page.evaluate(() => localStorage.removeItem("osExternal"));
  await openHash("search/서울특별시/web");
  await page
    .locator('.outsideResults a[href^="https://ko.wikipedia.org/wiki/"]')
    .first()
    .waitFor();
  await openHash("search/github.com/web");
  await page
    .locator('.outsideResults a[href="https://github.com/"]')
    .first()
    .waitFor();
  await openHash("search/JavaScript/web");
  await page
    .locator('.outsideResults a[href^="https://developer.mozilla.org/"]')
    .first()
    .waitFor();
  await openHash("w/문서 도구");
  await page.waitForSelector(".plot canvas");
  await page.waitForSelector(".qr canvas");
  await page.click(".quiz button:nth-of-type(2)");
  assert.match(await page.innerText(".quiz output"), /정답/);
  await page.fill(".dataset input", "퀴즈");
  assert.equal(await page.locator(".dataset tbody tr").count(), 1);
  assert.equal(await page.locator(".addon").count(), 13);
  await page.click(".sectionTools a:nth-child(2)");
  await page.waitForSelector("textarea");
  assert.match(
    await page
      .locator("textarea")
      .evaluate((a) => a.value.slice(a.selectionStart, a.selectionEnd)),
    /도구 사용법/,
  );
  await openHash("search/분류:법인");
  await page.waitForSelector(".scopes");
  await page.waitForSelector(".card h3");
  assert.equal(
    await page.locator(".card h3").first().innerText(),
    "INAZINA (법인)",
  );
  await openHash("w/winterliy");
  await page.waitForSelector("#star");
  assert.equal(
    await page.locator("main h1").first().innerText(),
    "Winter Lanuarii Lee",
  );
  await page.getByRole("button", { name: "원문", exact: true }).click();
  await page.waitForSelector("dialog a[download]");
  await page.keyboard.press("Escape");
  await openHash("changes");
  await page.waitForSelector("section .panel");
  await page.selectOption('[aria-label="유형"]', "생성");
  assert.match(
    await page.locator("section .panel").first().innerText(),
    /생성/,
  );
  await openHash("requests");
  await page.waitForSelector(".forum");
  await page.click(".forum .sbar button");
  await page.waitForSelector(".forum textarea");
  await openHash("support/오류 신고");
  await page.waitForFunction(() =>
    document.querySelector(".forum textarea")?.value.includes("발생 위치"),
  );
  await openHash("qr");
  await page.waitForFunction(() =>
    document
      .querySelector(".myService a[download]")
      ?.href.startsWith("data:image/png"),
  );
  await openHash("search/INAZINA -법인/title");
  await page.waitForSelector(".card");
  assert.match(
    await page.locator(".card h3").first().innerText(),
    /시뮬레이터/,
  );
  await openHash("search/tlrkrghk");
  await page.waitForSelector(".card");
  assert.equal(await page.locator(".card h3").first().innerText(), "시각화");
  // 검색 자동완성
  await page.evaluate(() => localStorage.removeItem("osQueries"));
  await openHash("special");
  const finder = page.getByLabel("서비스 찾기");
  for (const [term, key, name] of [
    ["톡톡", "chat", "도란"],
    ["지식iN", "qa", "궁금해"],
    ["엑스퍼트", "expert", "길잡이"],
    ["시리즈", "series", "상영관"],
    ["클립", "clip", "찰나"],
    ["Keep", "keep", "갈피"],
    ["지식백과", "encyclopedia", "지식숲"],
    ["웍스", "works", "INAZINA Workspace"],
  ]) {
    for (const word of [term, name]) {
      await finder.fill(word);
      assert.ok(
        (
          await page
            .locator(
              key === "works"
                ? '.directoryList a[href^="https://winterliy.github.io/INAZINA/"]'
                : '.directoryList a[href="#' + key + '"]',
            )
            .innerText()
        ).includes(name),
      );
    }
  }
  assert.deepEqual(repoRequests, []);
  await finder.fill("");
  for (const [key, name] of Object.entries({
    cafe: "카페",
    blog: "블로그",
    mail: "메일",
    places: "지도",
    shop: "쇼핑",
    live: "라이브",
    calendar: "캘린더",
  })) {
    assert.equal(
      await page.locator('.directoryList a[href="#' + key + '"]').innerText(),
      name,
    );
  }
  await page.click(".directory button:nth-of-type(2)");
  await page.getByText("문서 탐색", { exact: false }).first().waitFor();
  await page.click(".top .brand");
  await page.waitForSelector(".panel.login");
  await page.fill("form input", "문법");
  await page.waitForSelector(".suggest li");
  assert.equal(
    await page.locator(".suggest li b").first().innerText(),
    " 안내",
  );
  await page.press("form input", "ArrowDown");
  assert.equal(await page.inputValue("form input"), "문법 안내");
  await page.press("form input", "Escape");
  assert.equal(await page.inputValue("form input"), "문법");
  assert.equal(await page.locator(".suggest li").count(), 0);
  await page.click("form input");
  await page.click(".suggest li em");
  assert.equal(await page.inputValue("form input"), "문법 안내");
  await page.click(".suggest li span");
  await page.waitForSelector(".scopes");
  assert.equal(await page.locator("form.open").count(), 0);
  await page.fill("form input", "");
  await page.getByText("최근 검색어", { exact: true }).waitFor();
  await page.click(".suggest li em");
  assert.equal(await page.evaluate(() => localStorage.osQueries), "[]");
  await page.getByText("자동완성 끄기", { exact: true }).click();
  assert.equal(await page.locator(".suggest li").count(), 0);
  await page.getByText("자동완성 켜기", { exact: true }).click();
  await page.waitForSelector(".suggest li");
  await page.getByText("닫기", { exact: true }).click();
  assert.equal(await page.locator("form.open").count(), 0);
  await openHash("projects");
  await page.waitForSelector(".repoList");
  const repoLinks = await page
    .locator(".repoList h2 a")
    .evaluateAll((as) => as.map((a) => a.hash));
  assert.equal(new Set(repoLinks).size, 20);
  assert.ok(repoLinks.filter(link=>link.startsWith("#w/")).length >= 19);
  await page.selectOption('[aria-label="주 언어"]', "Kotlin");
  assert.equal(await page.locator(".repoList h2 a").count(), 7);
  for (const hash of repoLinks) {
    if (hash === "#search/winterliy.github.io") continue;
    await openHash(hash.slice(1));
    const t = decodeURIComponent(hash.slice(3));
    await page.waitForFunction(
      (title) =>
        document.querySelector("main section h1")?.textContent === title,
      t,
    );
    assert.ok(
      await page
        .locator('main nav a[href^="https://github.com/winterliy/"]')
        .count(),
    );
  }
  await openHash("inazina");
  await page.waitForSelector(".cmdList>div");
  assert.equal(await page.locator(".cmdList>div").count(), 39);
  await page.fill('[aria-label="명령어 검색"]', "/송금");
  assert.equal(await page.locator(".cmdList>div").count(), 1);
  await page.click(".guideGrid a:first-child");
  await page.waitForSelector(".inaJump");
  await page.getByRole("button", { name: "구독", exact: true }).click();
  await openHash("watch");
  await page.waitForSelector("#watched .row");
  assert.match(await page.innerText("#watched"), /시작하기/);
  await page.click("#watched button");
  assert.equal(await page.locator("#watched .row").count(), 0);
  await openHash("search/Kotlin/repos");
  await page.waitForSelector(".card");
  assert.equal(await page.locator(".card").count(), 8);
  await openHash("search/언어:Kotlin/repos");
  await page.waitForFunction(
    () => document.querySelectorAll(".card").length === 7,
  );
  await openHash("w/인터랙티브 문서 만들기");
  await page.waitForSelector(".dataset tbody");
  assert.equal(await page.locator(".dataset tbody svg").count(), 4);
  assert.equal(await page.locator(".dataset tbody .bad").count(), 1);
  assert.match(await page.innerText(".dataset tfoot"), /합계 21/);
  await page.selectOption('[aria-label="필터 열"]', "팀");
  await page.selectOption('[aria-label="필터 값"]', "문서");
  assert.equal(await page.locator(".dataset tbody tr").count(), 2);
  assert.match(await page.innerText(".dataset tfoot"), /합계 14/);
  await page.selectOption('[aria-label="그룹 열"]', "상태");
  assert.equal(await page.locator(".groupRow").count(), 2);
  await page.getByRole("button", { name: "다음 →", exact: true }).click();
  assert.match(await page.innerText(".pages output"), /2 \/ 3/);
  await page.locator(".checklist input").first().check();
  assert.match(await page.innerText(".checklist output"), /25%/);
  await page
    .locator("article > p")
    .first()
    .evaluate((p) => {
      const r = document.createRange();
      r.selectNodeContents(p);
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(r);
      p.dispatchEvent(
        new MouseEvent("mouseup", {
          bubbles: true,
          clientX: 100,
          clientY: 100,
        }),
      );
    });
  await page.click(".selectionAction");
  await page.fill(".commentDialog textarea:first-of-type", "검토 예시");
  await page.getByText("이 기기에 저장", { exact: true }).click();
  await page.waitForSelector(".sentenceNote");
  await page.reload();
  await page.waitForSelector(".sentenceNote");
  assert.equal(
    await page.locator(".checklist input").first().isChecked(),
    true,
  );
  await page.click(".sentenceNote");
  await page.click(".myNotes button");
  assert.equal(await page.locator(".sentenceNote").count(), 0);
  assert.equal(await page.locator("article iframe").count(), 0);
  await page.route("https://www.google.com/maps**", (r) =>
    r.fulfill({ body: "map" }),
  );
  await page.getByText("문서 안에서 열기", { exact: true }).click();
  await page.waitForSelector("article iframe");
  await openHash("history/문법 안내");
  await page.waitForSelector("section .row");
  await page.getByText("Writer로 복원", { exact: true }).last().click();
  await page.waitForSelector("textarea");
  assert.match(await page.inputValue("textarea"), /title: 문법 안내/);
  await studioTest(page);
  await runnerTest(page);
  await memberTest(browser, process.env.TEST_URL ?? previewURL);
  console.log("OK");
} finally {
  await browser.close();
  server.httpServer.close();
}
