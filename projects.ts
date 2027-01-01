import repos from "./repositories.json";
import { esc, url } from "./wiki";
import { references, type Doc } from "./portal";
import "./projects.css";
import { directory } from "./modules/AI/directory";
import { showPage } from "./modules/AI/pages";
const hub = "https://github.com/winterliy/";
const w = (t: string) => "#w/" + url(t);
const watch = () =>
  new Map<string, string>(JSON.parse(localStorage.springWatch || "[]"));
const save = (m: Map<string, string>) =>
  (localStorage.springWatch = JSON.stringify([...m]));
const options = (keys: string[]) =>
  [...new Set(keys)].map((k) => "<option>" + esc(k) + "</option>").join("");
export function projectMenu(main: HTMLElement, posts: Doc[]) {
  document.title = "winterliy 프로젝트 · OpenSpring";
  main.innerHTML = `<div class="projects"><h1>프로젝트 둘러보기</h1><p>winterliy의 공개 저장소 ${repos.length}개 · 2027년 1월 1일 기준</p><nav aria-label="프로젝트 필터"><input aria-label="저장소 찾기" placeholder="이름이나 설명으로 찾기"><select aria-label="주 언어"><option value="">모든 언어</option>${options(repos.map((r) => r.lang))}</select><select aria-label="정렬"><option>이름순</option><option>최근 생성순</option></select>
 <select aria-label="문서 연결 상태"><option value="">전체 문서 상태</option><option value="linked">문서 있음</option><option value="missing">문서 없음</option></select>
 <a href="#inazina">INAZINA 안내 ↗</a></nav>
 <output class="repoStats" aria-live="polite" aria-atomic="true"></output><div class="repoList"></div></div>`;
  const input = main.querySelector("input")!,
    [language, order, state] = main.querySelectorAll("select");
  const filter = directory(repos, posts);
  const linked = filter("", "").filter((r) => r.available).length;
  const summary = main.querySelector("output")!;
  function draw() {
    const items = filter(input.value, language.value).filter(
      (r) => !state.value || r.available === (state.value === "linked"),
    );
    summary.textContent = `전체 ${repos.length}개 중 문서 있음 ${linked}개 · 문서 없음 ${repos.length - linked}개 · 필터 결과 ${items.length}개`;
    if (order.selectedIndex) items.sort((a, b) => b.date.localeCompare(a.date));
    main.querySelector(".repoList")!.innerHTML =
      items
        .map(
          (r) =>
            `<div class="panel"><small>${esc(r.lang)} · ${r.date}</small><h2><a href="${r.available ? w(r.title) : "#search/" + url(r.title)}">${esc(r.slug)}</a></h2><p>${r.available ? esc(r.desc) : "문서가 목록에 없습니다. 제목으로 검색하세요."}</p><a href="${hub + r.slug}">GitHub ↗</a></div>`,
        )
        .join("") || "조건에 맞는 저장소가 없습니다.";
  }
  input.oninput = draw;
  state.onchange = order.onchange = language.onchange = draw;
  draw();
}
export function watchlist(main: HTMLElement, posts: Doc[]) {
  const saved = watch();
  main.innerHTML =
    '<section class="studio forum spacePage"><div class="spaceHead"><div><h1>문서 구독</h1><p>이 브라우저에서 마지막으로 읽은 뒤 변경된 문서를 표시합니다.</p></div></div><div id="watched"></div></section>';
  const box = main.querySelector("#watched")!;
  const byTitle = new Map(posts.map((doc) => [doc.Title, doc]));
  for (const [title, date] of saved) {
    const p = byTitle.get(title);
    const row = document.createElement("div");
    row.className = "row";
    row.innerHTML = `<a href="${w(title)}">${esc(title)}</a><small>${!p ? "삭제 또는 이동" : date !== p.Date ? "● 변경됨" : "읽음"}</small><button>구독 해제</button>`;
    row.querySelector("button")!.onclick = () => {
      saved.delete(title);
      save(saved);
      watchlist(main, posts);
    };
    box.append(row);
  }
  if (!saved.size)
    box.innerHTML =
      '<p class="spaceEmpty">문서 위쪽의 구독 버튼으로 추가하세요.</p>';
}
export function related(root: HTMLElement, p: Doc, posts: Doc[]) {
  const saved = watch(),
    toggle = document.createElement("button");
  if (saved.has(p.Title) && saved.get(p.Title) !== p.Date) {
    saved.set(p.Title, p.Date);
    save(saved);
  }
  const paint = () =>
    (toggle.textContent = saved.has(p.Title) ? "구독 중" : "구독");
  toggle.onclick = () => {
    if (saved.has(p.Title)) saved.delete(p.Title);
    else saved.set(p.Title, p.Date);
    save(saved);
    paint();
  };
  paint();
  root.parentElement!.querySelector("nav")!.append(toggle);
  const repo = repos.find((r) => r.title === p.Title);
  const intro = document.createElement("nav");
  if (repo)
    intro.innerHTML = `<a href="${hub + repo.slug}">winterliy/${repo.slug} ↗</a><small>${esc(repo.lang)} · 생성 ${repo.date}</small><a href="#projects">전체 저장소</a>`;
  if (p.Title.startsWith("INAZINA"))
    intro.insertAdjacentHTML(
      "afterbegin",
      '<a class="inaJump" href="#inazina">INAZINA 서비스 가이드 →</a>',
    );
  if (intro.children.length) root.before(intro);
  const outgoing = new Set(references(p));
  const near = posts
    .filter((d) => d !== p)
    .map((d) => {
      const links = references(d);
      const common = d.cats.filter((c) => p.cats.includes(c));
      const score =
        common.length * 2 +
        Number(outgoing.has(d.Title)) * 4 +
        Number(links.includes(p.Title)) * 4 +
        new Set(links.filter((t) => outgoing.has(t))).size;
      return { d, score };
    })
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);
  if (near.length)
    root.insertAdjacentHTML(
      "afterend",
      '<div class="near"><b>함께 읽기</b> ' +
        near
          .map(
            ({ d }) =>
              '<a class="chip" href="' +
              w(d.Title) +
              '">' +
              esc(d.Title) +
              "</a>",
          )
          .join("") +
        "</div>",
    );
}
export function inazina(main: HTMLElement, posts: Doc[]) {
  return showPage(main, async () => {
    const page = await import("./modules/AI/guide");
    return () => page.inazina(main, posts);
  });
}
