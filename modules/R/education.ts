export function lesson(body: string) {
  const quiz: { title: string; options: string[]; answer: number }[] = [];
  const lines = body.split(/\r?\n/).filter((line, index) => {
    if (!line.trimStart().startsWith("시험|")) return true;
    const [, title, key, ...options] = line.split("|").map((s) => s.trim());
    if (
      !title ||
      !/^[1-9]\d*$/.test(key) ||
      !options[Number(key) - 1] ||
      options.length < 2 ||
      options.length > 30 ||
      options.some((o) => !o) ||
      new Set(options.map((o) => o.normalize("NFC"))).size !== options.length
    )
      throw Error(
        index +
          1 +
          "행의 질문, 정답 번호와 중복 없는 보기 2~30개를 확인하세요.",
      );
    quiz.push({ title, options, answer: Number(key) - 1 });
    return false;
  });
  return { body: lines.join("\n"), quiz };
}
export function assess(
  quiz: ReturnType<typeof lesson>["quiz"],
  choices: number[],
  read: boolean,
) {
  const results = quiz.map((q, i) => {
    const choice = choices[i];
    const selected = Number.isInteger(choice) ? q.options[choice] : undefined;
    return {
      title: q.title,
      selected,
      expected: q.options[q.answer],
      correct: choice === q.answer,
    };
  });
  const score = results.filter((r) => r.correct).length;
  return { results, score, passed: read && score === quiz.length };
}

export function completionText(
  title: string,
  total: number,
  completedAt: number | null,
) {
  const when =
    completedAt !== null && Number.isFinite(new Date(completedAt).getTime())
      ? new Date(completedAt).toLocaleString("ko-KR")
      : "이전 기록 · 날짜 없음";
  return [
    "OpenSpring 자가학습 수료 기록",
    title.replace(/[\r\n]+/g, " ").trim() || "교육 자료",
    "수료일 " + when,
    total ? "읽기 완료 · " + total + "문항 모두 정답" : "읽기 완료",
    "이 기기에 보관된 개인 학습 기록입니다. 공식 증명 효력은 없습니다.",
  ].join("\n");
}

function printRecord(text: string) {
  const record = document.createElement("article");
  record.textContent = text;
  record.className = "osLearningPrint";
  const css = document.createElement("style");
  css.textContent =
    "@media print {body > :not(.osLearningPrint) {display:none!important} .osLearningPrint{white-space:pre-wrap;overflow-wrap:anywhere;line-height:2;color:black;background:white;padding:1cm}}";
  document.head.append(css);
  document.body.append(record);
  try {
    window.print();
  } finally {
    record.remove();
    css.remove();
  }
}

export function learn(host: HTMLElement, source: string, storageKey: string) {
  const { body, quiz } = lesson(source);
  const form = document.createElement("form"),
    read = document.createElement("input"),
    label = document.createElement("label"),
    progress = document.createElement("progress"),
    out = document.createElement("output");
  form.className = "memberFields";
  read.type = "checkbox";
  label.append(read, " 학습 자료를 읽었습니다.");
  progress.max = quiz.length + 1;
  progress.setAttribute("aria-label", "학습 진도");
  form.append(label, progress);
  const inputs = quiz.map((q, i) => {
    const field = document.createElement("fieldset"),
      legend = document.createElement("legend");
    legend.textContent = q.title;
    field.append(legend);
    form.append(field);
    return q.options.map((option, j) => {
      const input = document.createElement("input"),
        caption = document.createElement("label");
      input.type = "radio";
      input.name = "quiz" + i;
      input.value = String(j);
      input.required = true;
      caption.append(input, option);
      field.append(caption);
      return input;
    });
  });
  const submit = document.createElement("button");
  submit.textContent = quiz.length ? "시험 채점" : "수료 확인";
  submit.className = "cloudPrimary";
  const hint = document.createElement("small");
  hint.textContent =
    "기기별 자가학습 기록입니다. 읽기 확인 후 전 문항에 정답을 선택하면 수료됩니다.";
  const feedback = document.createElement("ol");
  const print = document.createElement("button");
  print.type = "button";
  print.textContent = "수료 기록 인쇄";
  let completedAt: number | null = null;
  print.onclick = () => {
    if (passed)
      printRecord(
        completionText(
          host.querySelector("h1")?.textContent || "",
          quiz.length,
          completedAt,
        ),
      );
  };
  out.setAttribute("aria-live", "polite");
  form.append(submit, out, feedback, print, hint);
  host.append(form);
  let passed = false;
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || "null");
    read.checked = saved?.read === true;
    inputs.forEach((row, i) => {
      const choice = saved?.choices?.[i];
      if (Number.isInteger(choice) && row[choice]) row[choice].checked = true;
    });
    passed =
      read.checked &&
      saved?.passed === true &&
      inputs.every((row, i) => row[quiz[i].answer].checked);
    if (passed && Number.isSafeInteger(saved?.completedAt))
      completedAt = saved.completedAt;
  } catch {}
  function update(save: boolean) {
    print.hidden = !passed;
    const count = inputs.filter((row) => row.some((x) => x.checked)).length;
    progress.value = passed ? progress.max : Number(read.checked) + count;
    out.value = passed
      ? "수료 완료"
      : "진도 " + progress.value + " / " + progress.max;
    if (save)
      try {
        localStorage.setItem(
          storageKey,
          JSON.stringify({
            read: read.checked,
            passed,
            completedAt,
            choices: inputs.map((row) => row.findIndex((x) => x.checked)),
          }),
        );
      } catch {
        out.value += " · 저장 실패";
      }
  }
  form.onchange = () => {
    passed = false;
    completedAt = null;
    feedback.replaceChildren();
    update(true);
  };
  form.onsubmit = (e) => {
    e.preventDefault();
    if (!read.checked) {
      out.value = "먼저 읽기 확인을 해주세요.";
      return;
    }
    const report = assess(
      quiz,
      inputs.map((row) => row.findIndex((x) => x.checked)),
      read.checked,
    );
    const { score } = report;
    feedback.replaceChildren(
      ...report.results.map((result) => {
        const item = document.createElement("li");
        item.textContent =
          result.title +
          " · " +
          (result.correct
            ? "정답"
            : "선택 " +
              (result.selected ?? "없음") +
              " · 정답 " +
              result.expected);
        return item;
      }),
    );
    passed = report.passed;
    completedAt = passed ? (completedAt ?? Date.now()) : null;
    update(true);
    if (quiz.length)
      out.value +=
        " · " +
        score +
        "/" +
        quiz.length +
        "점" +
        (passed ? "" : " · 다시 도전하세요.");
  };
  update(false);
  return body;
}
