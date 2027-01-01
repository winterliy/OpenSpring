import repos from "./repositories.json";
import { esc, url } from "./wiki";
import { references, type Doc } from "./portal";
import "./projects.css";
const site = "https://winterliy.github.io/INAZINA/";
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
  main.innerHTML = `<div class="projects"><h1>프로젝트 둘러보기</h1><p>winterliy의 공개 저장소 ${repos.length}개 · 2027년 1월 1일 기준</p><nav><input aria-label="저장소 찾기" placeholder="이름이나 설명으로 찾기"><select aria-label="주 언어"><option value="">모든 언어</option>${options(repos.map((r) => r.lang))}</select><select aria-label="정렬"><option>이름순</option><option>최근 생성순</option></select><a href="#inazina">INAZINA 안내 ↗</a></nav><div class="repoList"></div></div>`;
  const input = main.querySelector("input")!,
    [language, order] = main.querySelectorAll("select");
  function draw() {
    const items = repos
      .map((r) => ({
        ...r,
        desc: posts.find((p) => p.Title === r.title)?.desc || "",
      }))
      .filter(
        (r) =>
          (!language.value || r.lang === language.value) &&
          [r.slug, r.title, r.desc]
            .join(" ")
            .toLowerCase()
            .includes(input.value.toLowerCase()),
      );
    if (order.selectedIndex) items.sort((a, b) => b.date.localeCompare(a.date));
    main.querySelector(".repoList")!.innerHTML =
      items
        .map(
          (r) =>
            `<div class="panel"><small>${esc(r.lang)} · ${r.date}</small><h2><a href="${w(r.title)}">${esc(r.slug)}</a></h2><p>${esc(r.desc)}</p><a href="${hub + r.slug}">GitHub ↗</a></div>`,
        )
        .join("") || "조건에 맞는 저장소가 없습니다.";
  }
  input.oninput = draw;
  order.onchange = language.onchange = draw;
  draw();
}
export function watchlist(main: HTMLElement, posts: Doc[]) {
  const saved = watch();
  main.innerHTML =
    '<section class="studio forum spacePage"><div class="spaceHead"><div><h1>문서 구독</h1><p>이 브라우저에서 마지막으로 읽은 뒤 변경된 문서를 표시합니다.</p></div></div><div id="watched"></div></section>';
  const box = main.querySelector("#watched")!;
  for (const [title, date] of saved) {
    const p = posts.find((doc) => doc.Title === title);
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
  if (saved.has(p.Title)) {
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
  const outgoing = references(p);
  const near = posts
    .filter((d) => d !== p)
    .map((d) => {
      const links = references(d);
      const common = d.cats.filter((c) => p.cats.includes(c));
      const score =
        common.length * 2 +
        Number(outgoing.includes(d.Title)) * 4 +
        Number(links.includes(p.Title)) * 4 +
        new Set(links.filter((t) => outgoing.includes(t))).size;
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
  document.title = "INAZINA 서비스 가이드 · OpenSpring";
  const cmds =
    posts
      .find((p) => p.Title === "INAZINA/명령어")
      ?.body.split("\n")
      .filter((line) => line.includes(" | /"))
      .map((line) => line.split(" | ")) || [];
  const sections = [
    ["시작하기", "서버 연결과 개인 등록"],
    ["지갑과 은행", "계좌·송금·환전·신용"],
    ["거래소", "호가·주문·가상 증권"],
    ["나루", "웹 거래 화면과 광장"],
    ["명령어", "전체 명령과 사용법"],
  ];
  main.innerHTML = `<div class="ina">
 <nav><a href="#projects">← 프로젝트</a><a href="#inazina/commands">명령어 찾기</a><a href="${w("INAZINA (시뮬레이터)")}">위키 본문</a><a href="${site}">공식 사이트 ↗</a></nav>
 <div class="inaHero"><small>OPENSPRING　/　SERVICE GUIDE</small><h1>INAZINA<span>.</span></h1>
 <p>Discord에서 시작하는 가상 경제.<br>국가에 가입하고, 지갑을 열고, 나루에서 시장을 살펴보세요.</p>
 <div><a href="${w("INAZINA/시작하기")}">처음 시작하기 →</a><a href="${site}#invite">공식 초대 안내 ↗</a></div></div>
 <div class="guideGrid">${sections.map(([t, d], i) => '<a href="' + w("INAZINA/" + t) + '"><small>0' + (i + 1) + " ↗</small><b>" + t + "</b>" + d + "</a>").join("")}</div>
 <div class="inaDesk"><h2>명령어 찾기</h2><p>명령 이름을 복사해 Discord에서 사용하세요. [ ]는 필수, ( )는 선택 항목입니다.</p>
 <nav><input aria-label="명령어 검색" placeholder="예: 송금, 주식, /내주문"><select aria-label="명령어 분류"><option value="">전체 분야</option>${options(cmds.map((r) => r[0]))}</select><output></output></nav>
 <div class="cmdList"></div></div>
 <div class="inaSupport"><h2>공식 문서와 도움받기</h2><p>이 페이지는 OpenSpring에서 정리한 이용 안내입니다. 계정 관리와 실제 서비스 문의는 공식 사이트에서 진행하세요.</p>
 <nav>${[
   ["help/", "도움말"],
   ["operations/", "운영규칙"],
   ["terms/", "이용약관"],
   ["privacy/", "개인정보 처리방침"],
   ["notices/", "개정 공지"],
   ["#support", "문의·신고"],
 ]
   .map(([path, label]) => '<a href="' + site + path + '">' + label + " ↗</a>")
   .join("")}</nav>
 <nav><a href="${hub}INAZINA">공개 소스 ↗</a><a href="${w("INAZINA (법인)")}">법인 문서</a></nav></div></div>`;
  const search = main.querySelector("input")!,
    filter = main.querySelector("select")!,
    list = main.querySelector<HTMLElement>(".cmdList")!;
  function draw() {
    const found = cmds.filter(
      (r) =>
        (!filter.value || r[0] === filter.value) &&
        r.join(" ").toLowerCase().includes(search.value.trim().toLowerCase()),
    );
    main.querySelector("output")!.textContent =
      found.length + " / " + cmds.length;
    list.replaceChildren();
    for (const [category, command, help = ""] of found) {
      const row = document.createElement("div");
      row.innerHTML = `<small>${esc(category)}</small><code>${esc(command)}</code><span>${esc(help)}</span><button>복사</button>`;
      const b = row.querySelector("button")!;
      b.onclick = async () => {
        const name = command.split(" ")[0];
        try {
          await navigator.clipboard.writeText(name);
          b.textContent = "복사됨";
        } catch {
          prompt("명령어", name);
        }
      };
      list.append(row);
    }
    if (!found.length)
      list.textContent =
        "일치하는 명령이 없습니다. 다른 단어나 분야를 선택하세요.";
    list.scrollTop = 0;
  }
  search.oninput = draw;
  filter.onchange = draw;
  draw();
  if (location.hash.endsWith("/commands")) {
    search.focus();
    main.querySelector(".inaDesk")!.scrollIntoView();
  }
}
