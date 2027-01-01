import { weather, toolsNav } from "./services";
import {
  createElement,
  Menu,
  BookOpen,
  PenLine,
  History,
  Network,
  Star,
  Shuffle,
  Library,
  ChartColumn,
  MessagesSquare,
  Ellipsis,
  Search,
  Moon,
  Settings,
  ArrowUp,
  Bookmark,
  LayoutGrid,
  List,
} from "lucide";
import { esc, url, render, parse } from "./wiki";
import { diffLines } from "diff";
export type Doc = {
  title: string;
  Title: string;
  Date: string;
  Path: string;
  Source: string;
  body: string;
  cats: string[];
  desc: string;
  aliases: string[];
};
const repo = "https://github.com/winterliy/OpenSpring";
const items = [
  ["문서", "#all", BookOpen],
  ["Writer", "#writer", PenLine],
  ["최근 변경", "#recent", History],
  ["분류", "#cats", Library],
  ["관계도", "#map", Network],
  ["즐겨찾기", "#stars", Star],
  ["랜덤", "#random", Shuffle],
  ["시각화", "#w/시각화", ChartColumn],
  ["토론", "#talk", MessagesSquare],
  ["더보기", "#special", Ellipsis],
] as const;
const icon = (i: typeof Menu) => createElement(i).outerHTML;
const link = (p: Doc) =>
  '<a href="#w/' + url(p.Title) + '">' + esc(p.Title) + "</a>";
const panel = (label: string, s: string) =>
  '<div class="panel"><h3>' + label + "</h3>" + s + "</div>";
export function shell() {
  const shortcuts = items
    .map(
      ([name, path, i]) =>
        '<a href="' + path + '"><i>' + icon(i) + "</i>" + name + "</a>",
    )
    .join("");
  document.querySelector("header")!.innerHTML =
    '<div class="top"><a aria-label="전체 메뉴" href="#special">' +
    icon(Menu) +
    '</a><a class="brand" href="#"><img class="wordmark" src="./brand/openspring.svg" alt="OpenSpring"></a><a href="#help" class="help">고객센터</a><a aria-label="저장 문서" href="#stars">' +
    icon(Bookmark) +
    '</a><button id="theme" aria-label="테마 전환">' +
    icon(Moon) +
    '</button></div><form><a href="#" class="mark" aria-label="OpenSpring"><img width="31" height="31" alt="" src="./brand/openspring-icon.svg"></a><input disabled aria-label="검색" placeholder="검색어를 입력해 주세요"><button disabled aria-label="검색">' +
    icon(Search) +
    '</button></form><nav class="shortcuts">' +
    shortcuts +
    "</nav>";
  const dock = document.createElement("div");
  dock.className = "dock";
  dock.innerHTML =
    '<button aria-label="맨 위로">' +
    icon(ArrowUp) +
    '</button><button aria-label="글자 크기">' +
    icon(Settings) +
    "</button>";
  dock.children[0].addEventListener("click", () =>
    window.scrollTo({ top: 0, behavior: "smooth" }),
  );
  function size(n: number) {
    document.documentElement.style.setProperty("--reading", n + "px");
    localStorage.reading = String(n);
  }
  size(+localStorage.reading || 16);
  dock.children[1].addEventListener("click", () =>
    size(+localStorage.reading >= 22 ? 16 : +localStorage.reading + 2),
  );
  document.body.append(dock);
}
const special = [
  ["공개 저장소", "projects"],
  ["INAZINA 가이드", "inazina"],
  ["문서 구독", "watch"],
  ["문서 변경 기록", "changes"],
  ["최근 토론", "talk"],
  ["편집 요청", "requests"],
  ["전체 문서", "all"],
  ["분류 목록", "cats"],
  ["작성 필요 문서", "wanted"],
  ["고립된 문서", "orphan"],
  ["분류 없는 문서", "uncat"],
  ["넘겨주기 문서", "redirects"],
  ["끊어진 넘겨주기", "broken"],
  ["이중 넘겨주기", "double"],
  ["역링크 순위", "popularLinks"],
  ["문서 도구", "w/문서 도구"],
  ["긴 문서", "long"],
  ["짧은 문서", "short"],
  ["최근 본 문서", "read"],
  ["최근 변경", "recent"],
  ["문서 관계도", "map"],
  ["즐겨찾기", "stars"],
];
export const read = () => JSON.parse(localStorage.readOS || "[]") as string[];
export function remember(t: string) {
  localStorage.readOS = JSON.stringify(
    [t, ...read().filter((x) => x !== t)].slice(0, 30),
  );
}
export function references(p: Pick<Doc, "body">) {
  const src = p.body.replace(/^```[^]*?^```|`[^`\n]*`|^##[^# ][^\n]*/gm, "");
  return Array.from(
    src.matchAll(
      /\[\[([^|\]#\n]+)|\[include\(([^,)]+)|^#(?:redirect|넘겨주기) +(.+)/gim,
    ),
    (m) => (m[1] || m[2] || m[3]).trim(),
  ).filter((t) => !/^(분류:|파일:|https?:)/.test(t));
}
export function portal(
  main: HTMLElement,
  mode: string,
  posts: Doc[],
  cards: (ps: Doc[]) => string,
) {
  const graph = posts.map((p) => references(p));
  const names = new Set(posts.flatMap((p) => [p.Title, ...p.aliases]));
  const cats = [...new Set(posts.flatMap((p) => p.cats))].sort();
  const categories = cats
    .map(
      (c) =>
        '<a href="#cat/' +
        url(c) +
        '">' +
        esc(c) +
        " <small>" +
        posts.filter((p) => p.cats.includes(c)).length +
        "</small></a>",
    )
    .join("");
  const specialLinks = special
    .map(([label, id]) => '<a href="#' + id + '">' + label + "</a>")
    .join("");
  const history = read().flatMap((t) => posts.filter((p) => p.Title === t));
  const table = (ps: Doc[]) =>
    ps
      .map(
        (p) =>
          '<div class="row">' +
          link(p) +
          "<small>" +
          p.Date.slice(0, 10) +
          "　" +
          p.Source.length +
          "자</small></div>",
      )
      .join("") || "<p>문서가 없습니다.</p>";
  const missing = [...new Set(graph.flat().filter((t) => !names.has(t)))];
  if (mode) {
    let content = "";
    switch (mode) {
      case "special":
        content =
          '<div class="tiles">' +
          specialLinks +
          '</div><nav><a href="' +
          repo +
          '/pulls">편집 요청</a><a href="' +
          repo +
          '/issues">최근 토론</a><a href="' +
          repo +
          '/commits/main">전체 변경 기록</a></nav>';
        break;
      case "cats":
        content = '<div class="tiles">' + categories + "</div>";
        break;
      case "wanted":
        content =
          missing
            .map(
              (t) =>
                '<div class="row"><a href="#writer/' +
                url(t) +
                '">' +
                esc(t) +
                " 작성</a>" +
                posts
                  .filter((_, i) => graph[i].includes(t))
                  .map(link)
                  .join(" · ") +
                "</div>",
            )
            .join("") || "모든 문서 링크가 연결되어 있습니다.";
        break;
      case "broken":
      case "double":
        content = table(
          posts.filter((p) => {
            const key = p.body
              .match(/^#(?:redirect|넘겨주기) +(.+)/i)?.[1]
              .trim();
            if (!key) return false;
            const target = posts.find(
              (d) => d.Title === key || d.aliases.includes(key),
            );
            return mode === "broken"
              ? !target
              : !!target && /^#(?:redirect|넘겨주기) /i.test(target.body);
          }),
        );
        break;
      case "popularLinks":
        content = posts
          .map((p) => ({
            p,
            count: graph.filter((g) =>
              [p.Title, ...p.aliases].some((k) => g.includes(k)),
            ).length,
          }))
          .sort((a, b) => b.count - a.count)
          .map(
            ({ p, count }) =>
              '<div class="row">' + link(p) + count + "건</div>",
          )
          .join("");
        break;
      case "orphan":
        content = table(
          posts.filter(
            (p, i) =>
              !graph.some(
                (r, j) =>
                  i !== j && [p.Title, ...p.aliases].some((t) => r.includes(t)),
              ),
          ),
        );
        break;
      case "uncat":
        content = table(posts.filter((p) => !p.cats.length));
        break;
      case "redirects":
        content = table(
          posts.filter((p) => /^#(?:redirect|넘겨주기) /i.test(p.body)),
        );
        break;
      case "read":
        content =
          table(history) + '<button id="clearRead">기록 지우기</button>';
        break;
      case "long":
      case "short":
        content = table(
          [...posts].sort(
            (a, b) =>
              (a.Source.length - b.Source.length) * (mode === "long" ? -1 : 1),
          ),
        );
        break;
      case "all":
        content = table(
          [...posts].sort((a, b) => a.Title.localeCompare(b.Title, "ko")),
        );
        break;
      default:
        return false;
    }
    main.innerHTML =
      toolsNav +
      panel(special.find((x) => x[1] === mode)?.[0] || "특수 기능", content);
    document.getElementById("clearRead")?.addEventListener("click", () => {
      localStorage.removeItem("readOS");
      portal(main, mode, posts, cards);
    });
    return true;
  }
  const tabs = ["문서스탠드", "분류", "최근 변경", "특수 기능"];
  main.innerHTML =
    '<div class="columnsOS"><div><a class="banner" href="#about" aria-label="OpenSpring 프로젝트와 팀 소개"><div><img class="wordmark" src="./brand/openspring.svg" alt="OpenSpring"><br>nO Springs attached</div><img class="leaf" src="./brand/openspring-icon.svg" alt=""></a><div class="projectNav"><a href="#space">내 작업공간</a><a href="#components">컴포넌트</a><a href="#projects">공개 저장소</a><a href="#inazina">INAZINA 가이드 ↗</a><a href="#watch">문서 구독</a></div><div class="panel stand"><div class="tabs">' +
    tabs.map((t) => "<button>" + t + "</button>").join("") +
    '</div><div class="ticker"><a href="#recent">최근 변경  ﹀</a>　' +
    (posts[0] ? link(posts[0]) : "") +
    '<a href="#all">전체 문서  ›</a></div><div id="listing"></div><div class="pager"><button aria-label="이전">‹</button><span></span><button aria-label="다음">›</button><div><button aria-label="목록 보기">' +
    icon(List) +
    '</button><button aria-label="격자 보기">' +
    icon(LayoutGrid) +
    "</button></div></div></div>" +
    panel(
      "지식 둘러보기",
      '<div class="grid">' + cards(posts.slice(0, 6)) + "</div>",
    ) +
    '</div><div><div class="panel login">오픈스프링에서 새로운 문서를 작성해 보세요<a href="#writer"><img src="./brand/spring-writer-dark.svg" alt="Spring Writer"></a><div><a href="#w/문법 안내">문법 안내</a>　│　<a href="' +
    repo +
    '/pulls">편집 요청</a>　│　<a href="' +
    repo +
    '">GitHub</a></div></div>' +
    '<div class="panel" id="weather"></div><div class="panel">' +
    toolsNav +
    "</div>" +
    panel("최근 변경", table(posts.slice(0, 5))) +
    panel(
      "최근 본 문서",
      history.length
        ? table(history.slice(0, 4))
        : "<small>읽은 문서가 여기에 표시됩니다.</small>",
    ) +
    panel(
      "위키 현황",
      "전체 문서 " +
        posts.length +
        "　분류 " +
        cats.length +
        '　<a href="#wanted">작성 필요 ' +
        missing.length +
        "</a>",
    ) +
    '</div></div><footer>OpenSpring　·　nO Springs attached　·　<a href="' +
    repo +
    '">GitHub</a></footer>';
  weather(main.querySelector("#weather")!);
  let current = 0,
    page = 0,
    list = false;
  const buttons = main.querySelectorAll<HTMLButtonElement>(".tabs button");
  const controls = main.querySelectorAll<HTMLButtonElement>(".pager button");
  function paint() {
    buttons.forEach((b, i) => {
      b.classList.toggle("active", current === i);
      b.onclick = () => {
        current = i;
        page = 0;
        paint();
      };
    });
    const ps = posts.slice(page * 12, page * 12 + 12);
    const entries = [
      ps.map(link).join(""),
      categories,
      table(ps),
      specialLinks,
    ];
    main.querySelector("#listing")!.innerHTML =
      current === 2 || (list && current === 0)
        ? table(ps)
        : '<div class="tiles ' +
          (list ? "vertical" : "") +
          '">' +
          entries[current] +
          "</div>";
    const pages =
      current === 0 || current === 2 ? Math.ceil(posts.length / 12) : 1;
    main.querySelector(".pager span")!.textContent =
      tabs[current] + " " + (page + 1) + " / " + pages;
    controls.forEach((b, i) => {
      b.disabled = i < 2 && pages < 2;
      b.onclick = () => {
        if (i < 2) page = (page + pages + (i ? 1 : -1)) % pages;
        else list = i === 2;
        paint();
      };
    });
  }
  paint();
  return true;
}
export async function revisions(main: HTMLElement, p: Doc, lookup: Function) {
  const host = document.createElement("section");
  main.replaceChildren(host);
  host.innerHTML = "<h1>" + link(p) + " 문서 역사</h1>";
  try {
    const response = await fetch(
      "./revisions/" + p.Path.split("/").map(url).join("/") + ".json",
    );
    const rows: {
      Hash: string;
      Date: string;
      Text: string;
      Author: string;
      Summary: string;
    }[] = await response.json();
    if (!rows.length) throw Error();
    const options = rows
      .map(
        (r, i) =>
          '<option value="' +
          i +
          '">' +
          r.Date.slice(0, 10) +
          " · " +
          r.Hash.slice(0, 7) +
          "</option>",
      )
      .join("");
    host.insertAdjacentHTML(
      "beforeend",
      '<nav><select aria-label="이전 버전">' +
        options +
        '</select> → <select aria-label="이후 버전">' +
        options +
        "</select><button>비교</button></nav><pre></pre>",
    );
    const [a, b] = host.querySelectorAll("select");
    a.selectedIndex = Math.min(1, rows.length - 1);
    const out = host.querySelector("pre")!;
    const compare = () => {
      out.replaceChildren();
      for (const part of diffLines(
        rows[a.selectedIndex].Text,
        rows[b.selectedIndex].Text,
      )) {
        const line = document.createElement("span");
        line.className = part.added ? "added" : part.removed ? "removed" : "";
        line.textContent = part.value;
        out.append(line);
      }
    };
    host.querySelector("button")!.onclick = compare;
    rows.forEach((r, i) => {
      const row = document.createElement("div");
      row.className = "row";
      row.innerHTML =
        '<a href="' +
        repo +
        "/commit/" +
        r.Hash +
        '">' +
        r.Hash.slice(0, 7) +
        "</a>" +
        esc(r.Date.slice(0, 10)) +
        " " +
        esc(r.Author || "") +
        " · " +
        esc(r.Summary || "") +
        " " +
        (r.Text.length - (rows[i + 1]?.Text.length || 0) >= 0 ? "+" : "") +
        (r.Text.length - (rows[i + 1]?.Text.length || 0)) +
        "자" +
        "<button>원문</button>";
      row.querySelector("button")!.onclick = () => (out.textContent = r.Text);
      const view = document.createElement("button");
      view.textContent = "보기";
      view.onclick = () => {
        const dialog = document.createElement("dialog");
        dialog.innerHTML = "<button>닫기</button><article></article>";
        dialog.querySelector("button")!.onclick = () => dialog.close();
        dialog.onclose = () => dialog.remove();
        document.body.append(dialog);
        dialog.showModal();
        render(dialog.querySelector("article")!, parse(r.Text).body, lookup);
      };
      const restore = document.createElement("button");
      restore.textContent = "Writer로 복원";
      restore.onclick = () => {
        const key = "draft:" + p.Title;
        if (
          localStorage[key] !== undefined &&
          !confirm(
            "기존 초안을 이 버전으로 바꿀까요? 게시된 문서에는 영향이 없습니다.",
          )
        )
          return;
        localStorage[key] = r.Text;
        location.hash = "writer/" + url(p.Title);
      };
      row.append(view, restore);
      host.append(row);
    });
    compare();
  } catch {
    host.insertAdjacentHTML(
      "beforeend",
      '<a href="' +
        repo +
        "/commits/main/" +
        p.Path.split("/").map(url).join("/") +
        '">GitHub에서 기록 확인</a>',
    );
  }
}
