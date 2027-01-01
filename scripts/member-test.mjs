import assert from "node:assert/strict";
// Intercept all Supabase requests in this page. Never send test credentials or posts to production.
export async function memberTest(browser, base) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(9000);
  const title = "봄 실습",
    source = "---\ntitle: 봄 실습\ncategory: [위키]\n---\n# 기록\n단풍과 봄비";
  let recovered = false;
  let adminSession = false;
  let reviewed=false,finished=false;
  const ticket = "b1a77ae8-5dd7-4db4-8183-64ee4f004412";
  let row,
    conflict = true;
  let joined = false;
  const entries = [],
    letters = [];
  const saved = [],
    posts = [];
  await page.route("https://*.supabase.co/**", async (r) => {
    const request = r.request(),
      path = new URL(request.url()).pathname;
    if (path === "/rest/v1/rpc/member_alias")
      return r.fulfill({ json: "member" });
    if (path === "/rest/v1/space_members") {
      if (request.method() === "POST") joined = true;
      return r.fulfill({ json: joined ? [{ space_id: "sample" }] : [] });
    }
    if (path === "/rest/v1/community_spaces")
      return r.fulfill({
        json: [
          {
            kind:
              new URL(request.url()).searchParams.get("kind")?.slice(3) ||
              "cafe",
            id: "sample",
            creator: "other",
            title: "봄 모임",
            description: "모임 소개",
          },
        ],
      });
    if (path === "/rest/v1/rpc/portal_identity")
      return r.fulfill({ json: "회원-test" });
    if (
      path === "/rest/v1/portal_entries" ||
      path === "/rest/v1/portal_letters"
    ) {
      const table = path.endsWith("entries") ? entries : letters;
      if (request.method() === "POST") {
        const row = {
          id: crypto.randomUUID(),
          sender: "회원-test",
          author: "회원-test",
          created_at: new Date().toISOString(),
          ...request.postDataJSON(),
        };
        table.push(row);
        return r.fulfill({ json: row });
      }
      const params = new URL(request.url()).searchParams;
      const rows = table.filter((row) =>
        ["kind", "channel", "id", "entry", "recipient", "sender"].every(
          (k) => !params.has(k) || params.get(k) === "eq." + row[k],
        ),
      );
      return r.fulfill({ json: params.has("id") ? rows[0] : rows });
    }
    if (path === "/rest/v1/personal_items") {
      if (request.method() === "POST") {
        saved.push({ id: crypto.randomUUID(), ...request.postDataJSON() });
        return r.fulfill({ status: 201, body: "" });
      }
      return r.fulfill({
        json: saved.filter(
          (x) =>
            "eq." + x.kind === new URL(request.url()).searchParams.get("kind"),
        ),
      });
    }
    if (path === "/rest/v1/wiki_posts") {
      if (request.method() === "POST") {
        const item = {
          id: crypto.randomUUID(),
          author: "회원-test",
          created_at: new Date().toISOString(),
          closed: false,
          ...request.postDataJSON(),
        };
        posts.push(item);
        return r.fulfill({ json: { id: item.id } });
      }
      const params = new URL(request.url()).searchParams;
      if (params.has("id"))
        return r.fulfill({
          json: posts.find((p) => "eq." + p.id === params.get("id")),
        });
      return r.fulfill({
        json: posts.filter((p) =>
          params.get("parent") === "is.null"
            ? !p.parent
            : "eq." + p.parent === params.get("parent"),
        ),
      });
    }
    if (path === "/rest/v1/wiki_policy")
      return r.fulfill({ json: { notice: "", paused: false } });
    if(path==="/rest/v1/rpc/review_closure"){
      const body=request.postDataJSON();
      assert.ok(adminSession);
      if(body.op==="list")return r.fulfill({json:finished?[]:[{ticket,mine:reviewed,requested_at:"2027-01-01",alias:"회원-신청"}]});
      assert.equal(body.token,ticket);
      if(body.op==="review")reviewed=true;
      else {assert.ok(reviewed);assert.equal(body.confirmation,ticket.slice(-8));finished=true}
      return r.fulfill({json:true});
    }
    if (path === "/rest/v1/rpc/wiki_admin") {
      if (!adminSession)
        return r.fulfill({
          status: 403,
          json: { message: "NATIVE_ADMIN_REQUIRED" },
        });
      const { op, item } = request.postDataJSON();
      return r.fulfill({
        json: {
          policy: {
            notice: op === "notice" ? item : "",
            paused: op === "pause",
          },
          editors: [{ alias: "회원-test", blocked: op === "block" }],
          locked: op === "lock" ? [item] : [],
          events: [],
        },
      });
    }
    if (path === "/rest/v1/wiki_archive") return r.fulfill({ json: [] });
    if (path.startsWith("/storage/v1/object/wiki-media/"))
      return r.fulfill({ json: { Key: path } });
    if (path === "/rest/v1/rpc/wiki_media_usage")
      return r.fulfill({json:{canUpload:true,remainingUploads:10,objects:0,usedBytes:0}});
    if (path === "/rest/v1/rpc/publish_changes") {
      const payload = request.postDataJSON();
      if (payload.expected < row.revision)
        return r.fulfill({status:409,json:{code:"23505",message:"STALE_REVISION"}});
      assert.equal(payload.expected, row.revision);
      assert.equal(payload.source, undefined);
      assert.equal(payload.edits.length, 1);
      const lines = row.source.split("\n");
      for (const edit of payload.edits.reverse())
        lines.splice(edit.start, edit.end - edit.start, ...edit.lines);
      row = { ...row, source: lines.join("\n"), revision: row.revision + 1 };
      return r.fulfill({ status: 204 });
    }
    if (
      path === "/rest/v1/wiki_current" &&
      new URL(request.url()).searchParams.has("title")
    )
      return r.fulfill({ json: row });
    if (path === "/rest/v1/wiki_current")
      return r.fulfill({
        json: row
          ? [row]
          : [
              {
                title: "체험",
                source: "---\ntitle: 체험\n---\n본문",
                revision: 1,
                edited_at: "2027-01-01",
              },
            ],
      });
    if (path === "/rest/v1/rpc/hot_topics") return r.fulfill({ json: [] });
    if (path === "/auth/v1/signup") {
      assert.ok(request.postDataJSON().code_challenge);
      assert.equal(
        new URL(request.url()).searchParams.get("redirect_to"),
        base,
      );
      return r.fulfill({
        json: { id: "new-member", email: "test@example.invalid" },
      });
    }
    if (path === "/auth/v1/recover") {
      assert.equal(
        new URL(request.url()).searchParams.get("redirect_to"),
        base,
      );
      assert.ok(request.postDataJSON().code_challenge);
      return r.fulfill({ json: {} });
    }
    if (path === "/auth/v1/user" && request.method() === "PUT") {
      recovered = request.postDataJSON().password === "test-new-password";
      return r.fulfill({ json: { id: "test", email: "test@example.invalid" } });
    }
    if (path === "/auth/v1/token")
      return r.fulfill({
        json: {
          access_token: "unit-test-token",
          refresh_token: "unit-test-refresh",
          expires_in: 3600,
          token_type: "bearer",
          user: {
            id: "test",
            email: "test@example.invalid",
            email_confirmed_at: "2027-01-01",
          },
        },
      });
    if (path === "/rest/v1/wiki_revisions" && request.method() === "POST") {
      assert.equal(request.headers().authorization, "Bearer unit-test-token");
      if (conflict)
        return r.fulfill({
          status: 409,
          json: { message: "STALE_REVISION", code: "23505" },
        });
      row = {
        ...request.postDataJSON(),
        author: "회원-test",
        edited_at: "2027-01-01",
      };
      return r.fulfill({ status: 201, body: "" });
    }
    if (path === "/rest/v1/wiki_revisions") return r.fulfill({ json: [row] });
    if (path === "/auth/v1/logout") return r.fulfill({ status: 204 });
    return r.abort();
  });
  try {
    await page.goto(base + "#writer");
    await page.fill(
      ".editor>textarea",
      "==# 첫째 #==\n가\n=== 하위 ===\n나\n== 둘째 ==\n다[*a 각주]",
    );
    await page.waitForSelector(".editor article h2.closed");
    assert.equal(await page.locator(".editor article h3").isVisible(), false);
    await page.locator(".editor article h2").first().click();
    await page.waitForSelector(".editor article h3");
    await page.locator(".editor article sup a").click();
    assert.equal(new URL(page.url()).hash, "#writer");
    await page.getByRole("button", { name: "문단 구성", exact: true }).click();
    await page.locator('dialog button[title="아래로 이동"]').first().click();
    assert.match(await page.inputValue(".editor>textarea"), /^== 둘째 ==/);
    await page
      .locator("dialog[open]")
      .getByText("닫기", { exact: true })
      .click();
    await page.getByRole("button", { name: "사이트에 게시" }).click();
    await page.locator("dialog [type=email]").fill("test@example.invalid");
    await page.getByText("비밀번호 찾기", { exact: true }).click();
    await page.getByText("복구 메일 받기", { exact: true }).click();
    await page.getByText(/등록된 주소라면/).waitFor();
    await page.goto(base + "?code=mock-recovery");
    await page.waitForSelector("dialog.member input[type=password]");
    assert.equal(new URL(page.url()).search, "");
    for (const field of await page
      .locator("dialog.member input[type=password]")
      .all())
      await field.fill("test-new-password");
    await page.getByText("변경 후 로그아웃").click();
    await page.locator("dialog.member[open]").waitFor({ state: "hidden" });
    assert.ok(recovered);
    await page.goto(base + "#search/INAZINA/web");
    await page.locator(".outsideResults article a").first().waitFor();
    await page.goto(base + "#writer");
    await page.fill(".editor>textarea", source);
    const publish = page.getByRole("button", { name: "사이트에 게시" });
    await publish.click();
    const dialog = page.locator("dialog.member[open]");
    assert.equal(await dialog.locator(".googleLogin").count(), 0);
    await dialog.getByText("회원가입", { exact: true }).click();
    await dialog.getByText("가입 인증 메일 받기").waitFor();
    await dialog.locator("[type=email]").fill("test@example.invalid");
    assert.equal(
      await dialog.locator("input[type=password]:visible").count(),
      0,
    );
    await dialog.locator("[type=submit]").click();
    await dialog.getByText(/가입할 수 있는 주소라면/).waitFor();
    await page.goto(base + "?code=mock-signup");
    await dialog.getByText("가입 비밀번호 설정", { exact: true }).waitFor();
    const newPasswords = dialog.locator("input[type=password]");
    await newPasswords.first().fill("long-test-password");
    await newPasswords.last().fill("other-test-password");
    await dialog.getByText("가입 완료 후 로그아웃").click();
    await dialog.getByText(/비밀번호가 다릅니다/).waitFor();
    await newPasswords.last().fill("long-test-password");
    await dialog.getByText("가입 완료 후 로그아웃").click();
    await dialog.waitFor({ state: "hidden" });
    await page.goto(base + "#writer");
    await page.fill(".editor>textarea", source);
    await publish.click();
    await dialog.getByRole("button", { name: "비밀번호 보기" }).click();
    assert.equal(
      await dialog.locator("[name=password]").getAttribute("type"),
      "text",
    );
    await dialog.getByRole("button", { name: "비밀번호 숨기기" }).click();
    await dialog.locator("[type=email]").fill("test@example.invalid");
    await dialog.locator("[type=password]:enabled").fill("test-only-password");
    await dialog.locator("[type=submit]").click();
    await dialog.waitFor({ state: "hidden" });
    const chooser = page.waitForEvent("filechooser");
    await page.getByText("＋ 파일 첨부", { exact: true }).click();
    await (
      await chooser
    ).setFiles({
      name: "example.png",
      mimeType: "image/png",
      buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=", "base64"),
    });
    page.once("dialog", (d) => d.accept());
    await page.getByText("첨부 공개 업로드", { exact: true }).click();
    await page.waitForFunction(() =>
      document
        .querySelector(".editor>textarea")
        .value.includes("/storage/v1/object/public/wiki-media/"),
    );
    await page.getByText("첨부 이력", {exact:true}).click();
    await page.locator("dialog[open]").getByText(/현재 초안의 참조/).waitFor();
    page.once("dialog", d=>d.accept());
    await page.getByText("목록에서 삭제", {exact:true}).click();
    await page.getByText(/목록에서 삭제됨/).waitFor();
    await page.keyboard.press("Escape");
    await page.fill(".editor>textarea", source);
    await publish.click();
    await dialog.locator("input").fill("테스트 편집");
    await dialog.getByText("지금 공개하기").click();
    await dialog.getByText(/다른 편집/).waitFor();
    assert.equal(await page.inputValue(".editor>textarea"), source);
    conflict = false;
    await dialog.getByText("지금 공개하기").click();
    await page.waitForSelector("article[data-doc='봄 실습']");
    assert.equal(row.revision, 1);
    assert.equal(row.source, source);
    for (const overlap of [false, true]) {
      await page.goto(base + "#writer/" + encodeURIComponent(title));
      await page.waitForSelector(".editor>textarea");
      const original = await page.inputValue(".editor>textarea");
      await page.fill(
        ".editor>textarea",
        original.replace(
          "단풍과 봄비",
          overlap ? "단풍과 봄비 합의" : "단풍과 봄비 수정",
        ),
      );
      row = {
        ...row,
        revision: row.revision + 1,
        source: overlap
          ? original.replace("단풍과 봄비", "다른 수정")
          : original.replace("# 기록", "# 공동 기록"),
      };
      await publish.click();
      await dialog.locator("input").fill("줄 단위 병합");
      await dialog.getByText("지금 공개하기").click();
      if (overlap) {
        await page
          .getByRole("button", { name: "내 변경", exact: true })
          .click();
        await page
          .getByRole("button", { name: "병합 적용", exact: true })
          .click();
      }
      await page.waitForSelector("article[data-doc='봄 실습']");
      assert.match(row.source, /# 공동 기록/);
      assert.ok(
        row.source.includes(overlap ? "단풍과 봄비 합의" : "단풍과 봄비 수정"),
      );
    }
    await page.click('a[href^="#history/"]');
    await page
      .getByText(/회원-test/)
      .first()
      .waitFor();
    await page.fill("header form input", "단풍과 봄비");
    await page.press("header form input", "Enter");
    await page
      .getByRole("heading", { name: title, exact: true })
      .first()
      .waitFor();
    await page.click(".top [data-account]");
    await page
      .locator(".spacePage")
      .getByText("로그아웃", { exact: true })
      .click();
    await page
      .locator(".top [data-account]")
      .getByText("로그인", { exact: true })
      .waitFor();
    assert.equal(await page.locator(".dock button").count(), 1);
    await page.click(".top #quickOpen");
    await page.waitForSelector("dialog.chooser[open]");
    await page.keyboard.press("Escape");
    await page.click(".top #settings");
    await page.selectOption('dialog [name="theme"]', "dark");
    await page.fill('dialog [name="reading"]', "21");
    await page.click('dialog [name="osSuggest"]');
    await page.keyboard.press("Escape");
    await page.reload();
    await page.waitForSelector(".top #settings");
    assert.deepEqual(
      await page.evaluate(() => [
        document.documentElement.dataset.theme,
        document.documentElement.style.getPropertyValue("--reading"),
        localStorage.osSuggest,
      ]),
      ["dark", "21px", "off"],
    );
    await page.click("#settings");
    await page.getByText("설정 초기화", { exact: true }).click();
    assert.equal(
      await page.evaluate(() => localStorage.getItem("reading")),
      null,
    );
    await page.keyboard.press("Escape");
    adminSession = true;
    await page.goto(base + "#admin");
    await page.getByText("관리자 로그인", { exact: true }).click();
    assert.equal(
      await dialog.getByRole("button", { name: "회원가입" }).count(),
      0,
    );
    assert.equal(
      await dialog.locator("[name=password]").getAttribute("autocomplete"),
      "current-password",
    );
    assert.equal(await dialog.locator(".googleLogin").count(), 0);
    await dialog.locator("[type=email]").fill("test@example.invalid");
    await dialog.locator("[type=password]:enabled").fill("test-only-password");
    await dialog.locator("[type=submit]").click();
    await page.waitForSelector(".adminStatus");
    const tab = (name) =>
      page
        .getByRole("navigation", { name: "관리 메뉴" })
        .getByRole("button", { name })
        .click();
    const confirm = page.locator("dialog.adminConfirm[open]");
    const editing = page.getByRole("switch", { name: /문서 편집 허용/ });
    await editing.click();
    assert.equal(await editing.isChecked(), true);
    await confirm.getByText("취소", { exact: true }).click();
    assert.equal(await editing.isChecked(), true);
    await editing.click();
    await confirm.getByRole("button", { name: "편집 중지" }).click();
    await page.getByText(/^중지됨/).waitFor();
    assert.equal(await editing.isChecked(), false);
    await tab("사이트 공지");
    const save = page.getByRole("button", { name: "공지 게시" });
    assert(await save.isDisabled());
    await page.getByLabel("공지 내용").fill("점검 안내");
    await tab("문서 보호");
    await page.getByLabel("문서 제목 검색").fill("없는 문서");
    await page.getByText(/조건에 맞는 항목이 없습니다/).waitFor();
    await page.getByLabel("문서 제목 검색").fill("봄 실습");
    await page.getByRole("button", { name: "봄 실습 문서 보호" }).click();
    await page.getByRole("button", { name: "봄 실습 보호 해제" }).waitFor();
    await page.getByRole("button", { name: "실행 취소" }).click();
    await page.getByRole("button", { name: "봄 실습 문서 보호" }).waitFor();
    await tab("회원 편집");
    await page.getByRole("button", { name: "회원-test 편집 차단" }).click();
    await confirm.getByRole("button", { name: "편집 차단" }).click();
    await page.getByRole("button", { name: "회원-test 차단 해제" }).waitFor();
    await tab("사이트 공지");
    assert.equal(await page.getByLabel("공지 내용").inputValue(), "점검 안내");
    await save.click();
    await page.getByText("공지를 게시했습니다.").waitFor();
    await page.getByRole("button", { name: "게시 종료" }).waitFor();
    await tab("탈퇴 처리");
    await page.getByText("검토 확인",{exact:true}).click();
    await page.getByText(/검토를 기록했습니다/).waitFor();
    await page.getByText("신청 새로고침").click();
    const finish=page.getByText("최종 삭제",{exact:true});
    page.once("dialog",d=>d.dismiss());
    await finish.click();
    assert.equal(finished,false);
    page.once("dialog",async d=>{
      page.once("dialog",c=>c.accept());
      await d.accept(ticket.slice(-8));
    });
    await finish.click();
    await page.getByText("삭제를 완료했습니다.",{exact:true}).waitFor();
    assert.ok(finished);
    await tab("관리 이력");
    await page.getByText(/아직 기록이 없습니다/).waitFor();
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await page.goto(base);
    await page.waitForSelector(".signedIn .initial");
    if (!process.env.TEST_URL)
      await page.locator(".signedIn").screenshot({ path: "/tmp/mycard.png" });
    await page.click('.myApps a[href="#memo"]');
    await page.getByText("＋ 메모 추가", { exact: true }).click();
    await dialog.locator("input").fill("개인 메모");
    await dialog.locator("textarea").fill("본문");
    await dialog.getByText("저장", { exact: true }).click();
    await page.waitForSelector(".myService .item");
    await page.goto(base + "#ledger");
    await page.getByText("＋ 가계부 추가", { exact: true }).click();
    await dialog.locator("[name=label]").fill("교통비");
    await dialog.locator("[name=amount]").fill("-1250");
    await dialog.getByText("저장", { exact: true }).click();
    await page
      .locator(".myService .item")
      .getByText(/교통비/)
      .waitFor();
    await page.goto(base + "#forms");
    await page.getByText("폼 등록", { exact: true }).click();
    await dialog.locator("input").fill("독서 모임");
    await dialog.locator("textarea").fill("희망 도서");
    await dialog.getByText("공개 등록", { exact: true }).click();
    await page.locator(".serviceHub textarea").fill("책 한 권");
    await page.getByText("비공개 응답 제출").click();
    await page
      .locator(".hubBody")
      .getByText(/책 한 권/)
      .waitFor();
    assert.equal(letters[0].channel, "response");
    await page.goto(base + "#notifications");
    await page.evaluate(() => Object.defineProperty(window, "Notification", {
      configurable:true,
      value:class {
        static permission="granted";
        static async requestPermission(){return this.permission}
      },
    }));
    await page.getByRole("button",{name:"메일 구독",exact:true}).click();
    await page.getByRole("button",{name:"이 화면에서 알림 켜기"}).click();
    await page.getByRole("button",{name:"이 화면 알림 끄기"}).waitFor();
    await page.getByRole("button",{name:"메일 구독 중",exact:true}).click();
    await page.getByRole("button",{name:"이 화면에서 알림 켜기"}).waitFor();
    await page.evaluate(()=>Reflect.deleteProperty(window,"Notification"));
    await page.goto(base + "#mail");
    await page.getByText("메일 파일 열기", { exact: true }).waitFor();
    assert.equal(
      await page.locator(".serviceHub a[href^='mailto:']").count(),
      0,
    );
    await page.locator(".serviceHub input[type=file]").setInputFiles({
      name: "sample.eml",
      mimeType: "message/rfc822",
      buffer: Buffer.from(
        "From: guest@example.invalid\r\nSubject: Sample\r\n\r\nLocal mail body",
      ),
    });
    await page.locator("dialog pre").getByText("Local mail body").waitFor();
    await page.keyboard.press("Escape");
    await page
      .locator(".serviceHub form")
      .getByLabel("받는 회원 필명")
      .fill("회원-test");
    await page.locator(".serviceHub form").getByLabel("제목").fill("연습");
    await page.locator(".serviceHub textarea").fill("메일 내용");
    await page.getByText("메일 보내기", { exact: true }).click();
    await page
      .locator(".hubMessages")
      .getByText(/메일 내용/)
      .waitFor();
    await page.goto(base + "#chat/회원-test");
    await page.locator(".serviceHub textarea").fill("대화 내용");
    await page.getByText("메시지 보내기", { exact: true }).click();
    await page
      .locator(".bubble.mine")
      .getByText(/대화 내용/)
      .waitFor();
    await page.getByText("모든 대화", { exact: true }).click();
    await page.locator(".chatRoom").first().click();
    assert.equal(
      await page.locator(".serviceHub input").inputValue(),
      "회원-test",
    );
    for (const [mode, button] of [
      ["live", "방송 소개 등록"],
      ["shop", "쇼핑 등록"],
    ]) {
      await page.goto(base + "#" + mode);
      await page.getByText(button, { exact: true }).click();
      assert.equal(await dialog.locator("[name=resource]").count(), 0);
      await page.keyboard.press("Escape");
      const id = crypto.randomUUID();
      entries.push({
        id,
        kind: mode,
        author: "회원-test",
        title: "이전 자료",
        created_at: new Date().toISOString(),
        body: "1000원\n소개",
        resource:
          mode === "live"
            ? "https://example.invalid/stream.m3u8"
            : "https://buy.stripe.com/example",
      });
      await page.goto(base + "#" + mode + "/" + id);
      await page.locator(".entryBody").waitFor();
      assert.equal(
        await page
          .locator(".serviceHub video,.serviceHub a[href*='stripe.com']")
          .count(),
        0,
      );
      if (mode === "live")
        assert.ok(await page.getByText("방송 시작 중지됨").isDisabled());
    }
    await page.goto(base + "#market");
    await page.getByText("중고거래 등록", { exact: true }).click();
    await dialog.locator("input").first().fill("키보드");
    await dialog.locator("textarea").first().fill("새것 같은 중고");
    await dialog.locator("[name=price]").fill("45000");
    await dialog.getByText("공개 등록", { exact: true }).click();
    await page.locator(".entryPrice").getByText("45,000원").waitFor();
    assert.equal(
      await page.locator(".entryBody").innerText(),
      "새것 같은 중고",
    );
    await page.goto(base + "#calendar");
    await page.waitForSelector(".monthOS");
    assert.equal(
      await page.$eval(
        ".monthOS",
        (e) => getComputedStyle(e).gridTemplateColumns.split(" ").length,
      ),
      7,
    );
    await page.goto(base + "#support/이용 문의");
    await page.fill(".forum textarea", "공개 문의 본문");
    await page.getByText("공개 등록", { exact: true }).click();
    await page.waitForSelector(".forum .item");
    await page.fill(".forum textarea", "답글 작성");
    await page.getByText("공개 등록", { exact: true }).click();
    await page.getByText("답글 작성", { exact: true }).first().waitFor();
    assert.equal(posts.length, 2);
    await page.goto(base + "#blog/sample");
    await page.getByText("구독하기", { exact: true }).waitFor();
    assert.equal(await page.locator(".forum button:visible").count(), 0);
    await page.goto(base + "#cafe/sample");
    await page.getByText("가입하기", { exact: true }).click();
    await page.locator(".forum").getByText("글쓰기", { exact: true }).waitFor();
    await page.getByText("탈퇴하기", { exact: true }).waitFor();
    for (const kind of ["cafe", "blog"]) {
      await page.goto(base + "#" + kind);
      await page.locator(".roomRow", { hasText: "봄 모임" }).waitFor();
      await page.locator(".postRow").first().waitFor();
      await page.fill(".spaceTools input", "없는 이름");
      await page.getByText(/조건에 맞는/).waitFor();
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
    }
    await page.goto(base + "#account");
    await page.getByText("봄 모임", { exact: true }).waitFor();
    await page.getByText("가입 중", { exact: true }).waitFor();
    assert.equal(await page.innerText("[data-alias]"), "member");
    await page.locator(".accountProtection summary").click();
    await page.getByText("기본 정보 다운로드", { exact: true }).waitFor();
    page.once("dialog", (dialog) => dialog.accept());
    await page.getByRole("button", { name: "다른 세션 로그아웃" }).click();
    await page
      .getByText("다른 세션의 갱신을 중단했습니다.", { exact: true })
      .waitFor();
    assert.equal(await page.innerText("[data-alias]"), "member");
    await page.route("https://api.crossref.org/**", (r) =>
      r.fulfill({
        json: {
          message: {
            items: [{ title: ["Population study"], DOI: "10.0/example" }],
          },
        },
      }),
    );
    await page.route("https://api.worldbank.org/**", (r) =>
      r.fulfill({ json: [{}, [{ date: "2024", value: 123456 }]] }),
    );
    await page.goto(base + "#search/봄");
    await page.waitForSelector(".resultStream > .card + .mixedResult");
    assert.equal(
      await page.evaluate(
        () =>
          document.querySelector(".resultStream .card").clientWidth ===
          document.querySelector(".resultStream").clientWidth,
      ),
      true,
    );
    await page.goto(base + "#search/population");
    await page.getByText(/Population study/).waitFor();
    await page.getByText("123,456", { exact: true }).waitFor();
    adminSession = false;
    await page.goto(base + "#admin");
    await page.getByText(/관리 권한을 확인할 수 없습니다/).waitFor();
    assert.equal(await page.locator(".adminDesk").count(), 0);
    console.log("membership, native admin and settings OK");
  } finally {
    await page.close();
  }
}
