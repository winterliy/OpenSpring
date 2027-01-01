import { test } from "node:test";
import assert from "node:assert/strict";
import { runnerTest } from "../../scripts/runner-test.mjs";

// Exercise the orchestration and its assertions, without executing user code.
function fixture(sql = "180\n90") {
  const outputs = ["6500", "result\n3", "39", "28", "42", "실행 시간 초과", sql, "검토 중"];
  const routes = [], actions = [], languages = [], waits = [];
  const drafts = new Map();
  let language = "run-js", pending = false;
  function locator(key) {
    return {
      locator,
      first() { return this; },
      last() { return this; },
      nth() { return this; },
      filter() { return this; },
      getByRole: (_, {name}) => locator(name),
      getByText: locator,
      waitFor() { waits.push(key); },
      click() {
        actions.push(key);
        if (key === "▶ 실행") {
          assert.equal(pending, false);
          pending = true;
        }
      },
      selectOption(value) {
        language = value;
        languages.push(value);
      },
      fill(value) {
        if (key === "textarea") drafts.set(language, value);
      },
      inputValue: () => drafts.get(language),
      innerText() {
        assert.equal(pending, true, "one result read per execution");
        pending = false;
        return outputs.shift();
      },
    };
  }
  const page = {
    locator,
    frameLocator: locator,
    evaluate: (_, path) => routes.push(path),
    keyboard: { press: (key) => actions.push(key) },
    waitForSelector: (key) => waits.push(key),
    reload: () => actions.push("reload"),
    inputValue: () => language,
  };
  return { page, actions, routes, languages, waits, outputs };
}

test("runner covers language drafts, watchdog, stored rows, preview and insertion", async () => {
  const f = fixture();
  await runnerTest(f.page);
  assert.deepEqual(f.routes, ["w/실행 코드박스", "writer/코드박스 테스트"]);
  assert.deepEqual(f.languages, ["run-sql", "typescript", "python", "run-js", "rust"]);
  assert.equal(f.outputs.length, 0);
  assert.deepEqual(f.actions.filter(a => ["행 저장","reload","삭제","실행 취소"].includes(a)),
    ["행 저장", "reload", "삭제", "실행 취소"]);
  assert.equal(f.waits.filter(w => w === "새 작업").length, 2);
  assert.ok(f.waits.includes("OpenSpring"));
  assert.equal(f.actions.at(-1), "본문에 삽입");
});

test("missing second SQL row stops the runner before database edits", async () => {
  const f = fixture("180");
  await assert.rejects(runnerTest(f.page), { code: "ERR_ASSERTION", actual: "180" });
  assert.ok(!f.actions.includes("＋ 행 추가"));
});
