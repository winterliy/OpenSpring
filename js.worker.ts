import pythonCore from "skulpt/dist/skulpt.min.js?url";
import pythonLib from "skulpt/dist/skulpt-stdlib.js?url";
import { transform } from "sucrase";
import variant from "@jitl/quickjs-singlefile-cjs-release-sync";
import { newQuickJSWASMModuleFromVariant } from "quickjs-emscripten-core";

let cachedSource = "";
let py: Promise<string[]> | undefined;
let engine: ReturnType<typeof newQuickJSWASMModuleFromVariant> | undefined;
self.onmessage = async ({
  data: { source, language, stdin = "", args = [] },
}) => {
  try {
    if (source !== undefined) {
      if (language === "typescript")
        source = transform(source, { transforms: ["typescript"] }).code;
      cachedSource = source;
    }
    source = cachedSource;
    if (language === "python") {
      const [core, lib] = await (py ??= Promise.all(
        [pythonCore, pythonLib].map(async (path) => {
          const response = await fetch(path);
          if (!response.ok) throw Error("Python 로드 실패");
          return response.text();
        }),
      ));
      source =
        "globalThis.self=globalThis;globalThis.setTimeout=()=>{};\n" +
        core +
        "\n" +
        lib +
        "\n;Sk.configure({sysargv:['program.py',...argv],inputfun:()=>readline(),output:x=>print(String(x)),read:p=>{if(!Sk.builtinFiles.files[p])throw Error(p);return Sk.builtinFiles.files[p]},__future__:Sk.python3});try{Sk.importMainWithBody('program',false," +
        JSON.stringify(source) +
        ",false)}catch(err){throw Error(String(err))};void 0";
    }
    const module = await (engine ??= newQuickJSWASMModuleFromVariant(variant));
    const vm = module.newContext();
    try {
      vm.runtime.setMemoryLimit(
        (language === "python" ? 48 : 16) * 1024 * 1024,
      );
      vm.runtime.setMaxStackSize(512 * 1024);
      const end = Date.now() + 2000;
      let log = "";
      let overflow = false;
      vm.runtime.setInterruptHandler(() => overflow || Date.now() > end);
      const append = (text: string) => {
        if (log.length + text.length > 16000) overflow = true;
        if (!overflow) log += text;
      };
      const print = vm.newFunction("print", (...args) => {
        for (let i = 0; !overflow && i < args.length; i++) {
          if (i) append(" ");
          append(vm.getString(args[i]));
        }
        if (language !== "python") append("\n");
      });
      vm.setProp(vm.global, "print", print);
      print.dispose();
      const setup = vm.evalCode(
        `globalThis.stdin= ${JSON.stringify(stdin)};globalThis.argv=${JSON.stringify(args)};globalThis.readline=(()=>{const lines=stdin.split("\\n");return ()=>lines.shift()??""})();globalThis.console = {log(...values){print(...values.map(x=>typeof x==="object"?JSON.stringify(x):String(x)))}};console.warn=console.error=console.log`,
      );
      vm.unwrapResult(setup).dispose();
      const result = vm.evalCode(source, "wiki.js");
      if (overflow) {
        (result.error ?? result.value).dispose();
        throw Error("출력 한도 16,000자를 초과했습니다.");
      }
      if (result.error) {
        const error = vm.dump(result.error);
        result.error.dispose();
        throw Error(
          Date.now() > end ? "실행 시간 초과" : String(error?.message || error),
        );
      }
      if (vm.typeof(result.value) !== "undefined")
        append(vm.getString(result.value));
      result.value.dispose();
      if (overflow) throw Error("출력 한도 16,000자를 초과했습니다.");
      self.postMessage({ text: log.trimEnd() });
    } finally {
      vm.dispose();
    }
  } catch (e) {
    self.postMessage({ error: String(e).slice(0, 2000) });
  }
};
