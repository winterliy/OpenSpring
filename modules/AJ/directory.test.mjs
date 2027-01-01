import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";
import { destinations, resolveWorkspace, workspaceURL } from "../../catalog.ts";

// Load the real directory with only its DOM button factory replaced.
const hooks = registerHooks({
  resolve(name, context, next) {
    if (["./catalog", "../../catalog", "./modules/AJ/routes"].includes(name))
      return next(name + ".ts", context);
    if (name === "./blocks") {
      return {
        shortCircuit: true,
        url: "data:text/javascript,export function btn(label,click){return Object.assign(document.createElement('button'),{label,click})}",
      };
    }
    return next(name, context);
  },
});
const { directory } = await import("../../directory.ts");
const { classifyService } = await import("./routes.ts");
hooks.deregister();

test("classifications are limited to recognized navigation keys", () => {
  for (const [kind, paths] of Object.entries({
    external: ["works", "plaza"],
    personal: [
      "calendar",
      "memo",
      "keep",
      "diary",
      "ledger",
      "contacts",
      "trip",
      "shelf",
    ],
    messaging: ["mail", "note", "chat"],
    public: ["series", "forms", "qa", "clip"],
    internal: [
      "constructor",
      "__proto__",
      "toString",
      "account",
      "mail/bad",
      "",
    ],
  }))
    for (const path of paths) assert.equal(classifyService(path), kind, path);
});

test("workspace route is allowlisted and never probes GitHub Pages", async (t) => {
  const network = t.mock.method(globalThis, "fetch", async () => {
    throw new Error("Unexpected fetch");
  });
  for (const value of [
    "",
    undefined,
    "https://example.org",
    "../",
    "work?token=1",
  ])
    assert.equal(resolveWorkspace(value), destinations.works);
  for (const value of ["workspace", "work"])
    assert.equal(resolveWorkspace(value), destinations.works + value + "/");
  const urls = await Promise.all(
    Array.from({ length: 50 }, () => workspaceURL()),
  );
  assert.deepEqual([...new Set(urls)], [destinations.works]);
  assert.equal(network.mock.callCount(), 0);
});

function element(tag) {
  return {
    tag,
    value: "",
    children: [],
    changes: 0,
    setAttribute(key, value) {
      this[key] = value;
    },
    append(...nodes) {
      this.children.push(...nodes);
    },
    after(node) {
      this.guide = node;
    },
    replaceChildren() {
      this.children = [];
      this.changes++;
    },
  };
}
function mount(routes) {
  const list = element("div"),
    title = element("div");
  directory(
    { querySelector: (key) => (key === ".directoryList" ? list : title) },
    routes,
  );
  const [alpha, topics, input] = title.children;
  return {
    list,
    alpha,
    topics,
    links: () =>
      list.children.flatMap((x) => x.children.filter((el) => el.tag === "a")),
    search(value) {
      input.value = value;
      input.oninput();
    },
  };
}

test("directory filters locally, isolates render state, and preserves guide fallback", (t) => {
  globalThis.document = { createElement: element };
  t.after(() => {
    delete globalThis.document;
  });
  const network = t.mock.method(globalThis, "fetch", () => {
    throw Error("network");
  });
  const view = mount([["첫 사용자 기록", "read"]]);
  assert.equal(view.list.guide.href, "#inazina");
  for (const [word, target] of [
    ["웍스", destinations.works],
    ["광장", destinations.plaza],
  ]) {
    view.search(word);
    const links = view.links();
    assert.equal(links.length, 1);
    assert.equal(links[0].href, target);
    assert.equal(links[0].rel, "noopener noreferrer");
    assert.equal(view.list.guide.hidden, false);
    const count = view.list.changes;
    view.search(" " + word.normalize("NFD") + " ");
    assert.equal(view.list.changes, count);
  }
  view.search("첫 사용자");
  assert.equal(view.list.guide.hidden, true);
  assert.equal(view.links()[0].href, "#read");
  const previous = view.links()[0];
  view.search("광장");
  view.search("첫 사용자");
  assert.equal(view.links()[0], previous);
  const next = mount([["다른 사용자 기록", "read"]]);
  next.alpha.click();
  next.search("첫 사용자");
  assert.equal(next.links().length, 0);
  next.search("톡톡");
  next.topics.click();
  assert.equal(next.links()[0].href, "#chat");
  assert.equal(next.links()[0]["data-service-kind"], "messaging");
  next.search("다른 사용자");
  assert.notEqual(next.links()[0], previous);
  assert.equal(network.mock.callCount(), 0);
});
