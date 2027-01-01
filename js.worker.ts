import pythonCore from "skulpt/dist/skulpt.min.js?url";
import pythonLib from "skulpt/dist/skulpt-stdlib.js?url";
import { transform } from "sucrase";
import variant from "@jitl/quickjs-singlefile-cjs-release-sync";
import { newQuickJSWASMModuleFromVariant } from "quickjs-emscripten-core";

self.onmessage = async ({
  data: { source, language, stdin = "", args = [] },
}) => {
  try {
    if (language === "typescript")
      source = transform(source, { transforms: ["typescript"] }).code;
    if (language === "python") {
      const [core, lib] = await Promise.all(
        [pythonCore, pythonLib].map(async (path) => {
          const response = await fetch(path);
          if (!response.ok) throw Error("Python 로드 실패");
          return response.text();
        }),
      );
      source =
        "globalThis.self=globalThis;globalThis.setTimeout=()=>{};\n" +
        core +
        "\n" +
        lib +
        "\n;Sk.configure({inputfun:()=>readline(),output:x=>print(String(x)),read:p=>{if(!Sk.builtinFiles.files[p])throw Error(p);return Sk.builtinFiles.files[p]},__future__:Sk.python3});try{Sk.importMainWithBody('program',false," +
        JSON.stringify(source) +
        ",false)}catch(err){throw Error(String(err))};void 0";
    }
    const module = await newQuickJSWASMModuleFromVariant(variant);
    const vm = module.newContext();
    vm.runtime.setMemoryLimit((language === "python" ? 48 : 16) * 1024 * 1024);
    vm.runtime.setMaxStackSize(512 * 1024);
    const end = Date.now() + 2000;
    vm.runtime.setInterruptHandler(() => Date.now() > end);
    let log = "";
    const print = vm.newFunction("print", (...args) => {
      if (log.length < 16000)
        log +=
          args
            .map((a) => vm.getString(a).slice(0, 2000))
            .join(" ")
            .slice(0, 2000) + (language === "python" ? "" : "\n");
    });
    vm.setProp(vm.global, "print", print);
    print.dispose();
    const setup = vm.evalCode(
      `globalThis.stdin= ${JSON.stringify(stdin)};globalThis.argv=${JSON.stringify(args)};globalThis.readline=(()=>{const lines=stdin.split("\\n");return ()=>lines.shift()??""})();globalThis.console = {log(...values){print(...values.map(x=>typeof x==="object"?JSON.stringify(x):String(x)))}};console.warn=console.error=console.log`,
    );
    vm.unwrapResult(setup).dispose();
    const result = vm.evalCode(source, "wiki.js");
    if (result.error) {
      const error = vm.dump(result.error);
      result.error.dispose();
      throw Error(
        Date.now() > end ? "실행 시간 초과" : String(error?.message || error),
      );
    }
    if (vm.typeof(result.value) !== "undefined")
      log += vm.getString(result.value).slice(0, 2000);
    result.value.dispose();
    vm.dispose();
    self.postMessage({
      text: log.trimEnd().slice(0, 16000) || "실행 완료 · 출력 없음",
    });
  } catch (e) {
    self.postMessage({ error: String(e).slice(0, 2000) });
  }
};
