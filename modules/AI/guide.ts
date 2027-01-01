import { esc, url } from "../../wiki";
import type { Doc } from "../../portal";
const site = "https://winterliy.github.io/INAZINA/";
const hub = "https://github.com/winterliy/";
const w = (t: string) => "#w/" + url(t);
const options = (keys: string[]) =>
  [...new Set(keys)].map((k) => "<option>" + esc(k) + "</option>").join("");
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
 <h2>같은 이름의 다른 대상</h2>
 <p>이 안내는 INAZINA 시뮬레이터를 다룹니다. 공개 저장소에서 확인할 수 있는 정보는 프로젝트와 개발 활동입니다. 법인의 지분이나 개인의 소유 관계는 확인되지 않았습니다.</p>
 <nav><a href="${w("INAZINA (시뮬레이터)")}">시뮬레이터</a><a href="${w("INAZINA (법인)")}">법인</a><a href="${w("winterliy")}">인물 · winterliy</a><a href="${hub}INAZINA">공개 소스 ↗</a></nav></div></div>`;
  const search = main.querySelector("input")!,
    filter = main.querySelector("select")!,
    list = main.querySelector<HTMLElement>(".cmdList")!;
  const keywords = cmds.map((r) => r.join(" ").toLowerCase());
  function draw() {
    const query = search.value.trim().toLowerCase();
    const found = cmds.filter(
      (r, i) =>
        (!filter.value || r[0] === filter.value) && keywords[i].includes(query),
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
