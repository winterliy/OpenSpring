import { modal, btn } from "./blocks";
const root = document.documentElement;
const os = matchMedia("(prefers-color-scheme:dark)");
function apply() {
  root.dataset.theme = localStorage.theme || (os.matches ? "dark" : "light");
  root.style.setProperty(
    "--reading",
    (Number(localStorage.reading) || 16) + "px",
  );
  root.style.setProperty("--leading", localStorage.osLeading || "1.8");
}
export function setupSettings() {
  apply();
  os.addEventListener("change", apply);
  document.querySelector<HTMLButtonElement>("#settings")!.onclick =
    openSettings;
}
export function openSettings() {
  const d = modal("설정", "preferences");
  const form = document.createElement("div");
  form.innerHTML = `<h3>화면과 읽기</h3>
 <label>화면 테마<select name="theme"><option value="">기기 설정</option><option value="light">라이트</option><option value="dark">다크</option></select></label>
 <label>본문 글자 크기 <b></b><input name="reading" type="range" min="14" max="26" step="1"></label>
 <label>줄 간격<select name="osLeading"><option value="1.5">좁게</option><option value="1.8">기본</option><option value="2.1">넓게</option></select></label>
 <p class="typeSample">오픈스프링은 함께 만드는 위키입니다.<br>이 크기와 간격으로 본문을 표시합니다.</p>
 <h3>검색과 기록</h3>
 <label><span>통합검색 시 외부 자료도 검색<small>Crossref · 위키백과 · 세계은행 · Open Library</small></span><input name="osExternal" type="checkbox" role="switch"></label>
<label>검색 자동완성<input name="osSuggest" type="checkbox" role="switch"></label>
 <label>최근 검색어 저장<input name="osSaveQueries" type="checkbox" role="switch"></label>
 <label>최근 본 문서 저장<input name="osSaveRead" type="checkbox" role="switch"></label>
 <small>이 브라우저에 바로 저장됩니다. 저장을 꺼도 이전 기록은 유지됩니다.</small>`;
  d.append(form);
  const controls = form.querySelectorAll<HTMLInputElement | HTMLSelectElement>(
    "[name]",
  );
  function paint() {
    for (const el of controls) {
      if (el instanceof HTMLInputElement && el.type === "checkbox")
        el.checked = localStorage[el.name] !== "off";
      else
        el.value =
          localStorage[el.name] ||
          ({ reading: "16", osLeading: "1.8" } as Record<string, string>)[
            el.name
          ] ||
          "";
    }
    form.querySelector("b")!.textContent = (localStorage.reading || 16) + "px";
  }
  form.oninput = (e) => {
    const el = e.target as HTMLInputElement;
    if (el.type === "checkbox")
      localStorage[el.name] = el.checked ? "on" : "off";
    else if (el.value) localStorage[el.name] = el.value;
    else localStorage.removeItem(el.name);
    apply();
    paint();
  };
  const bar = document.createElement("div");
  bar.className = "sbar";
  const message = document.createElement("small");
  message.setAttribute("role", "status");
  bar.append(
    btn("검색·열람 기록 삭제", () => {
      if (
        confirm("이 브라우저의 최근 검색어와 최근 본 문서 기록을 삭제할까요?")
      ) {
        localStorage.removeItem("osQueries");
        localStorage.removeItem("readOS");
        location.reload();
      }
    }),
    btn("설정 초기화", () => {
      controls.forEach((el) => localStorage.removeItem(el.name));
      apply();
      paint();
      message.textContent = "기본 설정으로 복원했습니다.";
    }),
  );
  d.append(bar, message);
  paint();
}
