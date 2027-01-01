import { createLibrary, serialTitle, type Book } from "./library";

// Attach before form submission. Existing publications keep their original title.
export function episodeFields(form: HTMLFormElement, title: HTMLInputElement) {
  const fields = document.createElement("fieldset");
  fields.innerHTML = '<legend>연재 정보 (선택)</legend><label>작품명<input maxlength="80"></label><label>회차<input type="number" min="1" step="1"></label>';
  const [series, number] = fields.querySelectorAll("input");
  form.prepend(fields);
  return () => {
    if (!series.value.trim() && !number.value) return title.value.trim();
    return serialTitle(series.value, number.valueAsNumber, title.value);
  };
}

// One local record per immutable Open Library key or portal_entries.id.
export function readingControls(book: Book, owner: string, article?: HTMLElement) {
  const panel = document.createElement("details");
  panel.className = "bookCard";
  panel.innerHTML = `<summary>이 기기 독서 기록</summary>
    <div class="memberFields">
      <label>읽은 비율 (%)<input type="number" min="0" max="100" required></label>
      <button type="button">진도 저장</button>
      <button type="button">이어서 읽기</button>
      <label>별점<select><option>5</option><option>4</option><option>3</option><option>2</option><option>1</option></select></label>
      <label>나만의 리뷰<textarea maxlength="2000" rows="3"></textarea></label>
      <button type="button">리뷰 저장</button>
      <output role="status"></output>
    </div>`;
  const [save, resume, review] = panel.querySelectorAll("button");
  const percent = panel.querySelector("input")!;
  const rating = panel.querySelector("select")!;
  const note = panel.querySelector("textarea")!;
  const message = panel.querySelector("output")!;
  resume.hidden = true;
  panel.ontoggle = () => {
    if (!panel.open || panel.dataset.loaded) return;
    try {
      const lib = createLibrary(localStorage,owner);
      const old = lib.books().find(row => row.id === book.id);
      let at = old?.percent ?? 0;
      const sync = () => {
        percent.value = String(at);
        resume.hidden = !article || !at;
        resume.textContent = at + "% 위치부터 이어서 읽기";
      };
      sync();
      note.value = old?.review ?? "";
      rating.value = String(old?.rating ?? 5);
      resume.onclick = () => {
        if (!article) return;
        const start = article.getBoundingClientRect().top + window.scrollY;
        window.scrollTo({top:start + Math.max(0,article.scrollHeight-window.innerHeight)*at/100});
      };
      function store(action:()=>void) {
        try {
          lib.saveBook(book);
          action();
          message.value = "이 기기에 저장했습니다.";
        } catch {
          message.value = "입력값과 기기 저장 공간을 확인하세요.";
        }
      }
      save.onclick = () => {
        if (!percent.reportValidity()) return;
        store(() => {
          lib.record(book.id,percent.valueAsNumber);
          at = percent.valueAsNumber;
          sync();
        });
      };
      review.onclick = () => {
        if (!note.value.trim()) {
          message.value = "리뷰를 입력하세요.";
          return;
        }
        store(() => lib.review(book.id,Number(rating.value),note.value));
      };
      panel.dataset.loaded = "true";
    } catch {
      message.value = "이 기기에서 기록을 읽을 수 없습니다.";
      save.disabled = review.disabled = true;
    }
  };
  return panel;
}
