import { btn, modal, toast } from "./blocks";
type Files = { html: string; css: string; js: string; react: boolean };
async function run(host: HTMLElement, files: Files) {
  try {
    const frame = document.createElement("iframe");
    frame.title = "웹 예제 실행 결과";
    frame.sandbox.add("allow-scripts");
    frame.referrerPolicy = "no-referrer";
    frame.style.cssText =
      "width:100%;height:350px;background:white;border:1px solid #bbb";
    let js = files.js;
    if (files.react) {
      const [r, d, c, s, { transform }] = await Promise.all([
        import("./node_modules/react/cjs/react.production.js?raw"),
        import("./node_modules/react-dom/cjs/react-dom.production.js?raw"),
        import("./node_modules/react-dom/cjs/react-dom-client.production.js?raw"),
        import("./node_modules/scheduler/cjs/scheduler.production.js?raw"),
        import("sucrase"),
      ]);
      const bundle = [
        ["react", r.default],
        ["scheduler", s.default],
        ["react-dom", d.default],
        ["client", c.default],
      ]
        .map(
          ([id, code]) =>
            "modules['" +
            id +
            "']={};(function(exports,require){" +
            code +
            "\n})(modules['" +
            id +
            "'],name=>modules[name]);",
        )
        .join("\n");
      js =
        "const modules={};" +
        bundle +
        "const React=modules.react, ReactDOM=modules.client;\n" +
        transform(js, { transforms: ["jsx"], jsxRuntime: "classic" }).code;
    }
    frame.srcdoc =
      "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline';img-src data:;base-uri 'none';form-action 'none'\"><style>" +
      files.css +
      "</style>" +
      files.html +
      "<script>window.onerror=m=>document.body.innerText=String(m);<\/script><script>" +
      js.replace(/<\/script/gi, "<\\/script") +
      "</script>";
    host.replaceChildren(frame);
  } catch {
    toast("예제를 준비하지 못했습니다. 문법을 확인하세요.");
  }
}
export function view(host: HTMLElement, text: string) {
  const files = JSON.parse(text);
  if (!["html", "css", "js"].every((k) => typeof files[k] === "string"))
    throw Error();
  const pre = document.createElement("pre"),
    out = document.createElement("div");
  pre.textContent = [files.html, files.css, files.js].join("\n");
  host.append(
    pre,
    btn("웹 예제 실행", () => {
      if (
        confirm(
          "이 문서의 코드를 격리된 화면에서 실행합니다. 신뢰하는 예제만 실행하세요.",
        )
      )
        void run(out, files);
    }),
    btn("중지", () => out.replaceChildren()),
    out,
  );
}
export function playground(insert: (text: string) => void) {
  const d = modal("웹 플레이그라운드", "wideStudio");
  const react = document.createElement("input");
  react.type = "checkbox";
  const out = document.createElement("div");
  const [html, css, js] = ["index.html", "style.css", "app.js / JSX"].map(
    (name, i) => {
      const area = document.createElement("textarea");
      area.rows = 4;
      area.style.width = "100%";
      area.value = [
        '<main id="root">OpenSpring</main>',
        "main {color:seagreen;font-size:30px}",
        "document.getElementById('root').textContent += '!'",
      ][i];
      area.setAttribute("aria-label", name);
      d.append(name, area);
      return area;
    },
  );
  const files = () => ({
    html: html.value,
    css: css.value,
    js: js.value,
    react: react.checked,
  });
  d.append(
    react,
    "React · JSX",
    btn("React 예시", () => {
      react.checked = true;
      js.value =
        'ReactDOM.createRoot(document.getElementById("root")).render(<h2>OpenSpring</h2>)';
    }),
    btn("실행", () => run(out, files())),
    btn("실행 중지", () => out.replaceChildren()),
    btn("본문에 예제 삽입", () => {
      insert(
        "\n\x60\x60\x60web-example\n" +
          JSON.stringify(files()).replaceAll("\x60", "\\u0060") +
          "\n\x60\x60\x60\n",
      );
      d.close();
    }),
    out,
  );
}
