import { services } from "./services";
import { diffLines } from "diff";
import { shell, portal, remember, revisions, references } from "./portal";

import { attach, present } from "./media";
import "./style.css";
import "./portal.css";
shell();
import "katex/dist/katex.min.css";
import { parse, render, esc, url } from "./wiki";
const $ = (q: string) => document.querySelector(q) as HTMLElement;
const main = $("main"),
  input = $("input") as HTMLInputElement;
const repo = "https://github.com/winterliy/OpenSpring";
const posts = (
  (await (await fetch("./posts.json")).json()) as {
    Title: string;
    Path: string;
    Source: string;
    Date: string;
  }[]
).map((p) => ({ ...p, ...parse(p.Source) }));
const lookup = (t: string) =>
  posts.find((p) => p.Title === t) || posts.find((p) => p.aliases.includes(t));
const stars = new Set<string>(JSON.parse(localStorage.stars || "[]"));
const theme = (v: string) => {
  document.documentElement.dataset.theme = localStorage.theme = v;
};
theme(
  localStorage.theme ||
    (matchMedia("(prefers-color-scheme:dark)").matches ? "dark" : "light"),
);
const calm = matchMedia("(prefers-reduced-motion: reduce)");
$("#theme").onclick = () => {
  const swap = () => theme(localStorage.theme === "dark" ? "light" : "dark");
  if (calm.matches || !document.startViewTransition) swap();
  else document.startViewTransition(swap);
};
$("form").onsubmit = (e) => {
  e.preventDefault();
  location.hash = "search/" + url(input.value.trim());
};
input.disabled = false;
$("form button").removeAttribute("disabled");
$("#suggest").innerHTML = posts
  .map((p) => "<option>" + esc(p.Title) + "</option>")
  .join("");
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
const normalize = (s: string) => s.toLowerCase().replace(/\s/g, "");
const initial = (s: string) =>
  s.replace(
    /[가-힣]/g,
    (c) =>
      "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ"[
        Math.floor((c.charCodeAt(0) - 44032) / 588)
      ],
  );
function route() {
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
  if (services(main, mode)) return;
  if (mode === "history" && lookup(q)) {
    revisions(main, lookup(q)!);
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
      p = lookup(redirect[1].trim());
    }
    if (!p || visited.has(p.Title)) {
      main.innerHTML =
        '<h2>문서가 없거나 순환 연결입니다.</h2><a href="#writer/' +
        url(q) +
        '">Writer 열기</a>';
      return;
    }
    const doc = p,
      t = p.Title;
    remember(t);
    const refs = posts.filter((x) =>
      [t, ...doc.aliases].some((k) => references(x).includes(k)),
    );
    main.innerHTML =
      "<section><small>" +
      esc(q !== t ? q + " → " : "") +
      esc(p.Date.slice(0, 10)) +
      "</small><h1>" +
      esc(t) +
      "</h1>" +
      chips(p.cats) +
      '<nav><button id="show">발표</button><button id="star"></button><a href="#writer/' +
      url(t) +
      '">편집 제안</a><a href="' +
      "#history/" +
      url(t) +
      '">역사</a><a href="' +
      repo +
      "/issues?q=" +
      url(t) +
      '">토론</a><a href="#refs">역링크 ' +
      refs.length +
      '</a></nav><article></article></section><h2 id="refs">이 문서를 가리키는 문서</h2>' +
      cards(refs);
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
    render($("article"), p.body, lookup);
    return;
  }
  if (mode === "search") {
    const key = normalize(q);
    const scope = location.hash.split("/")[2] || "all";
    const filters = [
      ["all", "통합"],
      ["title", "제목"],
      ["body", "본문"],
      ["cat", "분류"],
    ];

    const results = posts
      .map((p) => {
        const titles = [p.Title, ...p.aliases].map(normalize);
        return {
          p,
          score:
            scope === "body"
              ? Number(normalize(p.body).includes(key))
              : scope === "cat"
                ? Number(p.cats.some((c) => normalize(c).includes(key)))
                : titles.includes(key)
                  ? 100
                  : titles.some(
                        (t) => t.includes(key) || initial(t).includes(key),
                      )
                    ? 70
                    : scope !== "title" && normalize(p.Source).includes(key)
                      ? 10
                      : 0,
        };
      })
      .filter((r) => r.score)
      .sort((a, b) => b.score - a.score);
    main.innerHTML =
      '<nav class="scopes">' +
      filters
        .map(
          ([id, name]) =>
            '<a class="' +
            (id === scope ? "active" : "") +
            '" href="#search/' +
            url(q) +
            "/" +
            id +
            '">' +
            name +
            "</a>",
        )
        .join("") +
      '</nav><div class="columnsOS"><div><h3>' +
      esc(q) +
      " · " +
      results.length +
      "건</h3>" +
      cards(results.map((r) => r.p)) +
      '</div><div class="panel"><h3>관련 분류</h3>' +
      chips([...new Set(results.flatMap((r) => r.p.cats))]) +
      '<hr><a href="#writer/' +
      url(q) +
      '">문서 작성하기 ↗</a></div></div>';
    return;
  }
  if (mode === "cat" || mode === "stars" || mode === "recent") {
    main.innerHTML =
      "<h2>" +
      esc(mode === "cat" ? q : mode === "stars" ? "즐겨찾기" : "최근 변경") +
      "</h2>" +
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
  if (!portal(main, mode, posts, cards))
    main.innerHTML = '<a href="#">홈으로 돌아가기</a>';
}
function writer(q: string) {
  main.innerHTML =
    '<h1 class="writerTitle"><img class="wordmark" src="./brand/spring-writer.svg" alt="Spring Writer"></h1><nav><input type=file accept=".ispr"><button id="save">.ispr 다운로드</button><a target="_blank" href="' +
    repo +
    '/upload/main/posts">GitHub 기여 ↗</a><output></output></nav><nav id="tools"></nav><div class="editor"><textarea aria-label="소스"></textarea><article></article></div>';
  const area = $("textarea") as HTMLTextAreaElement,
    preview = $("article"),
    key = "draft:" + q;
  area.value =
    localStorage[key] ??
    lookup(q)?.Source ??
    "---\ntitle: " +
      (q || "새 문서") +
      "\ncategory: [일반]\ndescription: 문서 소개\n---\n# 개요\n";
  let timer: number;
  function update() {
    localStorage[key] = area.value;
    const p = parse(area.value);
    const missing = [...new Set(references(p).filter((t) => !lookup(t)))];
    $("output").textContent = p.title
      ? "자동 저장 · " +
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
      lookup(q)?.Path.split("/").pop() ??
      (parse(area.value).title || "post") + ".ispr";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  const block = (kind: string, s: string) =>
    "\n```" + kind + "\n" + s + "\n```\n";
  for (const [name, s] of Object.entries({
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
    e.ctrlKey ||
    e.altKey ||
    e.metaKey ||
    document.querySelector("dialog[open],.present") ||
    (e.target as HTMLElement).matches("input,textarea,select,[contenteditable]")
  )
    return;
  if (e.key === "/") {
    e.preventDefault();
    input.focus();
    input.select();
  }
  if (e.key === "?") location.hash = "special";
});
window.onhashchange = route;
route();
