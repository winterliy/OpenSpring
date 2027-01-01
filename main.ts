import { clearPanel, servicePanel } from "./service-panels";
import { documentIndex } from "./document-index";
import { trends } from "./topics";
import { workshop } from "./authoring";
import { takeRecovery, administrator, account, currentMember } from "./cloud";
import { names as hubNames } from "./catalog";
import { hub } from "./hub";
import { setupSettings } from "./settings";
import { mountAccount, showAccount, publishing, loadWiki } from "./cloud";
import { codePicker } from "./runner";
import { space, relatedPanel, palette, writerPlus } from "./workspace";
import { library, btn } from "./blocks";
import { about } from "./about";
import { annotations, readingPosition } from "./rich";
import { projectMenu, watchlist, inazina, related } from "./projects";
import { spaces } from "./spaces";
import { accountPage } from "./account";
import { personal } from "./my";
import { community } from "./forum";
import { changes } from "./community";
import { searchSetup } from "./search";
import { reading, editTools, jumpToSection } from "./reading";
import { examples } from "./addons";
import "./features.css";
import { services } from "./services";
import { diffLines } from "diff";
import { shell, portal, remember, revisions, references } from "./portal";

import { attach, present } from "./media";
import "./style.css";
import "./portal.css";
shell();
setupSettings();
import "katex/dist/katex.min.css";
import { parse, render, esc, url } from "./wiki";
const $ = (q: string) => document.querySelector(q) as HTMLElement;
const main = $("main"),
  input = $("input") as HTMLInputElement;
const reset = takeRecovery();
await mountAccount();
const posts = await loadWiki();
if (!posts.length) {
  main.innerHTML =
    "<p>문서 서버에 연결할 수 없습니다. <button>다시 시도</button></p>";
  main.querySelector("button")!.onclick = () => location.reload();
  throw Error("Wiki unavailable");
}
document.body.dataset.postCount = String(posts.length);
$("#quickOpen").onclick = () => palette(posts);
const index = documentIndex(posts, references);
const { lookup } = index;
const stars = new Set<string>(JSON.parse(localStorage.stars || "[]"));
const calm = matchMedia("(prefers-reduced-motion: reduce)");
$("form").onsubmit = (e) => {
  e.preventDefault();
  location.hash = "search/" + url(input.value.trim());
};
input.disabled = false;
$("form button").removeAttribute("disabled");
const search = searchSetup(posts, input);
const chips = (cats: string[]) =>
  cats
    .map((c) => '<a class="chip" href="#cat/' + url(c) + '">' + esc(c) + "</a>")
    .join("");
const cards = (ps: typeof posts) =>
  ps
    .map(
      (p) =>
        '<a class="card" href="#w/' +
        url(p.Title) +
        '"><small>' +
        esc(p.cats.join(" · ")) +
        "</small><h3>" +
        esc(p.Title) +
        "</h3><p>" +
        esc(p.desc) +
        "</p><small>" +
        p.Date.slice(0, 10) +
        "</small></a>",
    )
    .join("") || "<p>표시할 문서가 없습니다.</p>";
function route() {
  clearPanel();
  try {
    renderPage();
    trends();
  } finally {
    showAccount();
  }
}
function renderPage() {
  const [mode, q = ""] = location.hash
    .slice(1)
    .split("/")
    .map((x) => {
      try {
        return decodeURIComponent(x);
      } catch {
        return x;
      }
    });
  document.body.dataset.mode = mode || "home";
  document.querySelector<HTMLLinkElement>('link[rel="icon"]')!.href =
    mode === "writer"
      ? "./brand/spring-writer-icon.svg"
      : "./brand/openspring-icon.svg";

  window.scrollTo(0, 0);
  input.value = mode === "search" ? q : "";
  document.title = (q ? q + " · " : "") + "OpenSpring";
  if (mode === "login") {
    document.title = "로그인 · OpenSpring";
    main.replaceChildren();
    requestAnimationFrame(() => {
      if (location.hash !== "#login") return;
      account();
      document.querySelector("dialog.signin[open]")?.addEventListener(
        "close",
        () => {
          if (location.hash === "#login")
            location.replace(currentMember() ? "#account" : "#");
        },
        { once: true },
      );
    });
    return;
  }
  if (mode === "admin") return administrator(main, posts);
  if (mode === "space") {
    document.title = "내 작업공간 · OpenSpring";
    return space(main, posts);
  }
  if (mode === "components") {
    document.title = "컴포넌트 · OpenSpring";
    main.innerHTML =
      '<div class="studio desk"><div class="sbar"><h1>컴포넌트 라이브러리</h1><a href="#space">내 작업공간</a></div><p>블록을 고르고 설정을 바꾼 뒤 Writer에 넣으세요. 입력값은 전송되지 않습니다.</p></div>';
    return library($(".desk"));
  }
  if (mode === "about") return about(main, q, posts.length);
  if (mode === "projects") return projectMenu(main, posts);
  if (mode === "inazina") return inazina(main, posts);
  if (mode === "watch") return watchlist(main, posts);
  if (mode === "member" && q) {
    const body = document.createElement("section");
    main.replaceChildren(body);
    void import("./members").then((m) => m.publicProfile(body, q));
    return;
  }
  if (mode === "account") return accountPage(main);
  if (mode === "cafe" || mode === "blog") return spaces(main, mode, q);
  const extra = () =>
    servicePanel(main, { mode, query: q, userId: currentMember()?.id ?? null });
  if (mode === "notifications" || mode === "language") {
    const h = document.createElement("h1");
    h.textContent = mode === "notifications" ? "알림센터" : "언어 및 지역";
    main.replaceChildren(h);
    return extra();
  }
  if (personal(main, mode)) return extra();
  if (Object.hasOwn(hubNames, mode)) {
    const pending = hub(main, mode, q);
    void extra();
    return pending;
  }
  if (services(main, mode)) return;
  if (["talk", "thread", "requests", "support"].includes(mode)) {
    community(main, mode, q);
    return;
  }
  if (mode === "changes") {
    changes(main);
    return;
  }
  if (mode === "history" && lookup(q)) {
    revisions(main, lookup(q)!, lookup);
    return;
  }
  if (mode === "random") {
    location.replace(
      "#w/" + url(posts[Math.floor(Math.random() * posts.length)].Title),
    );
    return;
  }
  if (mode === "map") {
    main.innerHTML =
      "<section><h1>문서 관계도</h1><article></article></section>";
    const nodes = posts.slice(0, 60);
    const rows = nodes.map(
      (p, i) =>
        "n" + i + '["' + p.Title.replace(/[^\p{L}\p{N} ]/gu, " ") + '"]',
    );
    for (const [i, p] of nodes.entries()) {
      const targets = new Set(
        Array.from(p.body.matchAll(/\[\[([^\]|]+)|\[include\(([^)]+)/g), (m) =>
          nodes.findIndex((x) => x === lookup(m[1] || m[2])),
        ),
      );
      for (const j of targets) if (j >= 0) rows.push("n" + i + " --> n" + j);
    }
    render(
      $("article"),
      "```mermaid\nflowchart TD\n" + rows.join("\n") + "\n```",
      lookup,
    );
    main.insertAdjacentHTML("beforeend", cards(nodes));
    return;
  }
  if (mode === "writer") {
    document.title = q ? q + " · Spring Writer" : "Spring Writer";
    writer(q);
    return;
  }
  if (mode === "w") {
    let p = lookup(q);
    const visited = new Set<string>();
    while (p) {
      const redirect = p.body.match(/^#(?:redirect|넘겨주기)\s+(.+)/i);
      if (!redirect || visited.has(p.Title)) break;
      visited.add(p.Title);
      p = lookup(
        redirect[1]
          .trim()
          .replace(/^\[\[(.+)\]\]$/, "$1")
          .split(/[|#]/)[0],
      );
    }
    if (!p || visited.has(p.Title)) {
      main.innerHTML =
        '<div class="studio spaceEmpty lost"><h1>문서가 없거나 순환 연결입니다.</h1><p>' +
        esc(q) +
        '</p><a class="primary" href="#writer/' +
        url(q) +
        '">Writer 열기</a></div>';
      return;
    }
    const doc = p,
      t = p.Title;
    remember(t);
    const refs = index.backlinks(doc);
    main.innerHTML =
      "<section><small>" +
      (visited.size
        ? '<a href="#writer/' + url(q) + '">넘겨주기 편집</a> · '
        : "") +
      esc(q !== t ? q + " → " : "") +
      esc(p.Date.slice(0, 10)) +
      "</small><h1>" +
      esc(t) +
      "</h1>" +
      chips(p.cats) +
      '<nav><button id="show">발표</button><button id="star"></button><a href="#writer/' +
      url(t) +
      '">편집</a><a href="' +
      "#history/" +
      url(t) +
      '">역사</a><a href="' +
      "#talk/" +
      url(t) +
      '">토론</a><a href="#refs">역링크 ' +
      refs.length +
      '</a></nav><article></article></section><h2 id="refs">이 문서를 가리키는 문서</h2>' +
      "";
    if (visited.size) {
      const historyLink = document.createElement("a");
      historyLink.href = "#history/" + url(q);
      historyLink.textContent = "이동 전 이력";
      $("main section nav").append(historyLink);
    }
    $("#show").onclick = () => present($("article"));
    const star = $("#star"),
      paint = () => (star.textContent = stars.has(t) ? "★ 저장됨" : "☆ 저장");
    paint();
    star.onclick = () => {
      if (stars.has(t)) stars.delete(t);
      else stars.add(t);
      localStorage.stars = JSON.stringify([...stars]);
      paint();
      if (stars.has(t) && !calm.matches)
        star.animate(
          [
            { transform: "scale(1)" },
            { transform: "scale(1.12)" },
            { transform: "scale(1)" },
          ],
          300,
        );
    };
    const article = $("article");
    article.dataset.doc = t;
    article.dataset.modified = p.Date.slice(0, 10);
    const done = render(article, p.body, lookup);
    reading(article, doc, posts, refs, cards);
    related(article, doc, posts);
    relatedPanel(star.parentElement!, doc, posts);
    annotations(article, doc);
    readingPosition(article);
    const anchor = location.hash.split("/")[2];
    if (anchor)
      done.then(() =>
        article.querySelector("#section" + Number(anchor))?.scrollIntoView(),
      );
    return;
  }
  if (mode === "search") {
    search(main, q);
    return;
  }
  if (mode === "cat" || mode === "stars" || mode === "recent") {
    main.innerHTML =
      '<div class="listHead"><h1>' +
      esc(mode === "cat" ? q : mode === "stars" ? "즐겨찾기" : "최근 변경") +
      "</h1>" +
      (mode === "recent"
        ? '<nav><a href="#changes">유형별 변경 기록과 기여자</a></nav>'
        : "") +
      "</div>" +
      cards(
        posts.filter((p) =>
          mode === "cat"
            ? p.cats.includes(q)
            : mode === "stars"
              ? stars.has(p.Title)
              : true,
        ),
      );
    return;
  }
  if (!portal(main, mode, posts, cards, index))
    main.innerHTML =
      '<div class="studio spaceEmpty lost"><h1>찾는 화면이 없습니다.</h1><p>주소가 바뀌었거나 잘못 입력되었습니다.</p><a class="primary" href="#">홈으로 돌아가기</a></div>';
}
function writer(q: string) {
  main.innerHTML =
    '<h1 class="writerTitle"><img class="wordmark" src="./brand/spring-writer.svg" alt="Spring Writer"></h1><nav><input type=file accept=".ispr"><button id="save">.ispr 다운로드</button><output></output></nav><nav id="tools"></nav><div class="editor"><textarea aria-label="소스"></textarea><article></article></div>';
  const area = $("textarea") as HTMLTextAreaElement,
    preview = $("article"),
    key = "draft:" + q;
  if (localStorage.getItem(key) === null)
    localStorage.removeItem("base:" + key);
  area.value =
    localStorage[key] ??
    lookup(q)?.Source ??
    "---\ntitle: " +
      (q || "새 문서") +
      "\ncategory: [일반]\ndescription: 문서 소개\n---\n# 개요\n";
  let timer: number;
  function update() {
    let saved = true;
    try {
      localStorage[key] = area.value;
    } catch {
      saved = false;
    }
    const p = parse(area.value);
    const missing = [...new Set(references(p).filter((t) => !lookup(t)))];
    $("main > nav output").textContent = p.title
      ? (saved ? "자동 저장 · " : "저장 공간 부족 · 파일을 내려받으세요 · ") +
        area.value.length +
        "자" +
        (missing.length ? " · 없는 문서 " + missing.join(", ") : "")
      : "제목을 입력하세요";
    clearTimeout(timer);
    timer = window.setTimeout(() => render(preview, p.body, lookup), 220);
  }
  const compare = document.createElement("button");
  compare.textContent = "변경 비교";
  compare.onclick = () => {
    const d = document.createElement("dialog");
    const pre = document.createElement("pre");
    for (const part of diffLines(lookup(q)?.Source || "", area.value)) {
      const span = document.createElement("span");
      span.className = part.added ? "added" : part.removed ? "removed" : "";
      span.textContent = part.value;
      pre.append(span);
    }
    const close = document.createElement("button");
    close.textContent = "닫기";
    close.onclick = () => d.close();
    d.onclose = () => d.remove();
    d.append(close, pre);
    document.body.append(d);
    d.showModal();
  };
  $("#tools").append(compare);
  area.oninput = update;
  update();
  const file = $("[type=file]") as HTMLInputElement;
  file.onchange = async () => {
    if (file.files?.[0] && confirm("현재 초안을 교체할까요?")) {
      area.value = await file.files[0].text();
      update();
    }
  };
  $("#save").onclick = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([area.value]));
    a.download =
      lookup(q)?.Path.split("/").pop() ||
      (parse(area.value).title || "post") + ".ispr";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  const block = (kind: string, s: string) =>
    "\n```" + kind + "\n" + s + "\n```\n";
  editTools(area, update);
  $("#tools").append(btn("코드박스", () => codePicker(area, update)));
  jumpToSection(area, location.hash.split("/")[2] || "");
  for (const [name, s] of Object.entries({
    ...Object.fromEntries(
      Object.entries(examples).map(([label, [kind, body]]) => [
        label,
        block(kind, body),
      ]),
    ),
    강조상자: "\n<aside>핵심 내용을 입력하세요.</aside>\n",
    두단: '\n<div class="columns"><div>왼쪽 내용</div><div>오른쪽 내용</div></div>\n',
    슬라이드: "\n# 새 슬라이드\n본문\n",
    굵게: "**강조**",
    링크: "[[OpenSpring]]",
    각주: "[* 설명]",
    표: "\n||이름||값||\n",
    접기: "\n{{{#!folding 제목\n내용\n}}}\n",
    Mermaid: block("mermaid", "flowchart LR\n A --> B"),
    차트: block("chart", '{"type":"bar","labels":["A","B"],"values":[3,7]}'),
    그래프: block(
      "graph",
      '{"type":"line","labels":["A","B","C"],"values":[3,7,4]}',
    ),
    수식: block("math", "E=mc^2"),
  })) {
    const b = document.createElement("button");
    b.textContent = name;
    b.onclick = () => {
      area.setRangeText(s, area.selectionStart, area.selectionEnd, "end");
      area.focus();
      update();
    };
    $("#tools").append(b);
  }
  attach($("#tools"), area, update);
  const show = document.createElement("button");
  show.textContent = "발표 미리보기";
  show.onclick = () => present(preview);
  $("#tools").append(show);
  publishing(area, q, key, lookup(q));
  writerPlus(area, update, posts, $("#tools"), key);
  workshop(area, update, posts, key, $("#tools"));
  arrangeTools($("#tools"));
}
/** 버튼이 많아 쓰임새별로 세 줄로 묶는다. 목록에 없는 버튼은 모두 삽입 도구다 */
function arrangeTools(tools: HTMLElement) {
  const groups: [string, string[]][] = [
    [
      "초안",
      [
        "새 초안",
        "선택 부분 분리",
        "템플릿",
        "초안 기록",
        "클라우드 초안",
        "초안 내보내기",
        "내 작업공간",
      ],
    ],
    [
      "검토",
      ["문단 구성", "목차 이동", "변경 비교", "게시 전 검사", "발표 미리보기"],
    ],
    ["삽입", []],
  ];
  const buttons = Array.from(tools.querySelectorAll("button"));
  buttons
    .find((b) => b.textContent.endsWith("컴포넌트"))
    ?.classList.add("primary");
  tools.replaceChildren(
    ...Array.from(tools.childNodes).filter((n) => !buttons.includes(n as any)),
    ...groups.map(([label, names]) => {
      const row = document.createElement("div"),
        name = document.createElement("span"),
        known = groups.flatMap((g) => g[1]);
      row.className = "toolGroup";
      row.setAttribute("role", "group");
      row.setAttribute("aria-label", label);
      name.textContent = label;
      row.append(
        name,
        ...buttons.filter((b) =>
          names.length
            ? names.includes(b.textContent)
            : !known.includes(b.textContent),
        ),
      );
      return row;
    }),
  );
}
document.addEventListener("click", (e) => {
  const a = (e.target as Element).closest("a");
  if (a && /^#(note\d+|section\d+|refs)$/.test(a.hash)) {
    e.preventDefault();
    document.getElementById(a.hash.slice(1))?.scrollIntoView();
  }
});
document.addEventListener("keydown", (e) => {
  if (
    (e.metaKey || e.ctrlKey) &&
    e.key.toLowerCase() === "k" &&
    !document.querySelector("dialog[open]")
  ) {
    e.preventDefault();
    palette(posts);
    return;
  }

  if (
    e.ctrlKey ||
    e.altKey ||
    e.metaKey ||
    document.querySelector("dialog[open],.present") ||
    (e.target as HTMLElement).matches("input,textarea,select,[contenteditable]")
  )
    return;
  if (e.key === "/") {
    e.preventDefault();
    if (["special", "about"].includes(document.body.dataset.mode!)) {
      location.hash = "search/";
      return;
    }
    input.focus();
    input.select();
  }
  if (e.key === "?") location.hash = "special";
});
window.onhashchange = route;
route();
void reset?.();
