import { btn, modal, toast } from "./blocks";
import { parse, url } from "./wiki";
import { marked } from "marked";
import clean from "dompurify";
import type { Doc } from "./portal";

export function visual(
  area: HTMLTextAreaElement,
  apply: (s: string, i: number) => void,
) {
  const text = area.value,
    body = parse(text).body;
  const a =
    area.selectionStart === area.selectionEnd
      ? text.length - body.length
      : area.selectionStart;
  const b =
    area.selectionStart === area.selectionEnd ? text.length : area.selectionEnd;
  const d = modal("시각 편집", "wideStudio");
  const canvas = document.createElement("div");
  canvas.className = "visualSheet";
  canvas.contentEditable = "true";
  canvas.setAttribute("role", "textbox");
  canvas.innerHTML = clean.sanitize(
    marked.parse(text.slice(a, b), { async: false }),
    {
      ALLOWED_TAGS: [
        "p",
        "br",
        "strong",
        "b",
        "i",
        "em",
        "ul",
        "li",
        "ol",
        "h1",
        "h2",
        "h3",
        "h4",
        "blockquote",
        "pre",
        "code",
        "a",
      ],
      ALLOWED_ATTR: ["href"],
    },
  );
  canvas.onpaste = (e) => {
    e.preventDefault();
    document.execCommand(
      "insertText",
      false,
      e.clipboardData?.getData("text/plain") || "",
    );
  };
  canvas.ondrop = (e) => e.preventDefault();
  const bar = document.createElement("div");
  bar.className = "sbar";
  for (const [name, cmd, value] of [
    ["굵게", "bold"],
    ["기울임", "italic"],
    ["제목", "formatBlock", "h2"],
    ["본문", "formatBlock", "p"],
    ["목록", "insertUnorderedList"],
    ["인용", "formatBlock", "blockquote"],
    ["실행 취소", "undo"],
  ]) {
    const action = btn(name, () => {
      canvas.focus();
      document.execCommand(cmd, false, value);
    });
    action.onmousedown = (e) => e.preventDefault();
    bar.append(action);
  }
  d.append(
    "선택 영역 또는 본문 전체를 Markdown으로 변환합니다. 위키 전용 문법과 표는 변형될 수 있어 적용 전 원문을 확인하세요.",
    bar,
    canvas,
    btn("변환 결과 확인", async () => {
      const { default: Turndown } = await import("turndown");
      const result = new Turndown({
        headingStyle: "atx",
        codeBlockStyle: "fenced",
      }).turndown(canvas.innerHTML);
      const preview = modal("변환된 Markdown", "side"),
        pre = document.createElement("pre");
      pre.textContent = result;
      preview.append(
        pre,
        btn("원문에 적용", () => {
          if (area.value !== text)
            return toast("원문이 바뀌어 다시 열어야 합니다.");
          apply(text.slice(0, a) + result + text.slice(b), a);
          preview.close();
          d.close();
        }),
      );
    }),
  );
}
export function combine(
  area: HTMLTextAreaElement,
  posts: Doc[],
  apply: (s: string, i: number) => void,
) {
  const d = modal("문서 병합·분리", "side"),
    select = document.createElement("select");
  const parsed = parse(area.value);
  for (const p of posts)
    if (p.Title !== parsed.title) select.add(new Option(p.Title, p.Title));
  d.append(
    "병합은 선택한 문서를 현재 초안에 복사합니다. 원본 문서는 자동 삭제하지 않습니다.",
    select,
    btn("본문 병합", () => {
      const p = posts.find((x) => x.Title === select.value);
      if (!p) return;
      apply(
        area.value + "\n\n## " + p.Title + "\n\n" + p.body,
        area.value.length,
      );
      d.close();
    }),
    document.createElement("hr"),
    "본문에서 선택한 구간을 별도 초안으로 옮기고 원래 자리에 링크를 남깁니다.",
    btn("선택 영역 분리", () => {
      const a = area.selectionStart,
        b = area.selectionEnd,
        s = area.value;
      if (a === b || a < s.length - parse(s).body.length)
        return toast("본문에서 분리할 구간을 선택하세요.");
      const name = prompt("새 문서 제목")?.trim();
      if (
        !name ||
        /[<>#|\[\]\n]/.test(name) ||
        name.length > 100 ||
        posts.some((x) => x.Title === name) ||
        localStorage.getItem("draft:" + name) !== null
      )
        return toast("제목을 확인하세요.");
      try {
        localStorage.setItem(
          "draft:" + name,
          "---\ntitle: " + name + "\n---\n" + s.slice(a, b),
        );
      } catch {
        return toast("저장 공간이 부족합니다.");
      }
      apply(s.slice(0, a) + "[[" + name + "]]" + s.slice(b), a);
      d.close();
      toast("분리 초안을 작업공간에 저장했습니다. 두 문서를 각각 게시하세요.");
    }),
  );
}
export function importNotes() {
  const d = modal("노트 일괄 가져오기", "side"),
    output = document.createElement("output");
  const input = document.createElement("input");
  input.type = "file";
  input.multiple = true;
  input.accept = ".md,.markdown,.ispr,.csv,.txt";
  d.append(
    "Obsidian 폴더 또는 Notion에서 내보낸 Markdown·CSV를 선택하세요. 기존 문서와 이름이 겹치는 초안은 건너뜁니다. CSV는 텍스트로 보관합니다.",
    btn("폴더 선택", () => {
      input.webkitdirectory = true;
      input.click();
    }),
    btn("파일 선택", () => {
      input.webkitdirectory = false;
      input.click();
    }),
    output,
  );
  input.onchange = async () => {
    const files = Array.from(input.files || []).filter((f) =>
      /\.(?:md|markdown|ispr|txt|csv)$/i.test(f.name),
    );
    if (
      !files.length ||
      files.length > 500 ||
      files.reduce((n, f) => n + f.size, 0) > 5000000
    ) {
      output.value = "선택 범위는 1~500개, 합계 5 MB 이하입니다.";
      return;
    }
    let count = 0;
    try {
      for (const f of files) {
        const raw = (await f.text()).replace(/\r\n/g, "\n");
        const name =
          parse(raw).title ||
          (f.webkitRelativePath || f.name)
            .replace(/\.[^.]+$/, "")
            .replace(/ [a-f0-9]{32}$/i, "");
        if (
          !name ||
          name.length > 100 ||
          f.size > 150000 ||
          /[<>#|\[\]\n]/.test(name) ||
          localStorage.getItem("draft:" + name) !== null
        )
          continue;
        localStorage.setItem(
          "draft:" + name,
          parse(raw).title ? raw : "---\ntitle: " + name + "\n---\n" + raw,
        );
        count++;
      }
    } catch {
      toast("저장 공간 또는 파일을 확인하세요.");
    }
    output.value = count + "개 추가 · " + (files.length - count) + "개 제외";
    d.append(btn("초안 보기", () => location.reload()));
  };
}
export function slides(
  area: HTMLTextAreaElement,
  apply: (s: string, i: number) => void,
) {
  const d = modal("프레젠테이션", "side"),
    file = document.createElement("input");
  file.type = "file";
  file.accept = ".pptx";
  d.append(
    "제목과 본문 텍스트를 교환합니다. 이미지·애니메이션·기존 슬라이드 테마는 포함하지 않습니다.",
    btn("PPTX로 내보내기", async () => {
      const { default: Pptx } = await import("pptxgenjs");
      const doc = parse(area.value),
        ppt = new Pptx();
      ppt.layout = "LAYOUT_WIDE";
      for (const section of doc.body
        .split(/^(?=#{1,2} )/gm)
        .filter((x) => x.trim())) {
        const [heading, ...lines] = section.split("\n");
        const parts = lines.join("\n").match(/[\s\S]{1,440}/gu) || [""];
        for (const body of parts) {
          const slide = ppt.addSlide();
          slide.addText(heading.replace(/^#+ /, ""), {
            x: 0.7,
            y: 0.55,
            w: 12,
            h: 1,
            fontSize: 32,
            bold: true,
            color: "1B6948",
            fit: "shrink",
          });
          slide.addText(body.trim(), {
            x: 0.7,
            y: 1.75,
            w: 12,
            h: 5,
            fontSize: 20,
            fit: "shrink",
            valign: "top",
          });
        }
      }
      await ppt.writeFile({ fileName: (doc.title || "OpenSpring") + ".pptx" });
    }),
    "PPTX 텍스트 가져오기",
    file,
  );
  file.onchange = async () => {
    const f = file.files?.[0];
    if (!f || f.size > 12000000) return toast("12 MB 이하 PPTX를 선택하세요.");
    try {
      const { unzipSync, strFromU8 } = await import("fflate");
      let bytes = 0;
      const files = unzipSync(new Uint8Array(await f.arrayBuffer()), {
        filter: (x) => {
          if (!/^ppt\/slides\/slide\d+\.xml$/.test(x.name)) return false;
          bytes += x.originalSize;
          if (bytes > 5000000) throw Error();
          return true;
        },
      });
      const result = Object.keys(files)
        .sort((a, b) => a.localeCompare(b, "en", { numeric: true }))
        .map((key) => {
          const xml = new DOMParser().parseFromString(
            strFromU8(files[key]),
            "application/xml",
          );
          return (
            "## " +
            Array.from(
              xml.getElementsByTagNameNS("*", "t"),
              (n) => n.textContent,
            ).join("\n")
          );
        })
        .join("\n\n");
      if (!result) throw Error();
      apply(area.value + "\n\n" + result, area.value.length);
      d.close();
    } catch {
      toast("슬라이드 텍스트를 읽을 수 없습니다.");
    }
  };
}
export function sketch(add: (text: string) => void) {
  const d = modal("그리기", "wideStudio"),
    c = document.createElement("canvas"),
    color = document.createElement("input");
  color.type = "color";
  color.value = "#287a52";
  c.width = 960;
  c.height = 540;
  c.style.cssText =
    "width:100%;background:white;touch-action:none;border:1px solid #ddd";
  const ctx = c.getContext("2d")!,
    tool = document.createElement("select");
  for (const x of ["펜", "직선", "사각형", "타원"]) tool.add(new Option(x));
  let x = 0,
    y = 0,
    base: ImageData;
  const xy = (e: PointerEvent) => [
    (e.offsetX * c.width) / c.clientWidth,
    (e.offsetY * c.height) / c.clientHeight,
  ];
  c.onpointerdown = (e) => {
    c.setPointerCapture(e.pointerId);
    [x, y] = xy(e);
    base = ctx.getImageData(0, 0, c.width, c.height);
    ctx.strokeStyle = color.value;
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x, y);
  };
  c.onpointermove = (e) => {
    if (!c.hasPointerCapture(e.pointerId)) return;
    const [a, b] = xy(e);
    if (tool.selectedIndex) {
      ctx.putImageData(base, 0, 0);
      ctx.beginPath();
      ctx.moveTo(x, y);
    }
    if (tool.selectedIndex === 2) ctx.rect(x, y, a - x, b - y);
    else if (tool.selectedIndex === 3) {
      ctx.beginPath();
      ctx.ellipse(
        (x + a) / 2,
        (y + b) / 2,
        Math.abs(a - x) / 2,
        Math.abs(b - y) / 2,
        0,
        0,
        Math.PI * 2,
      );
    } else ctx.lineTo(a, b);
    ctx.stroke();
  };
  d.append(
    tool,
    color,
    c,
    btn("되돌리기", () => {
      if (base) ctx.putImageData(base, 0, 0);
    }),
    btn("그림 삽입", () => {
      add("\n![그림](" + c.toDataURL() + ")\n");
      d.close();
    }),
  );
}
