export type Case = {
  stdin: string;
  args: string;
  expected: string;
  compare?: boolean;
};
export type Piece = { name: string; text: string };
export type Project = {
  language: string;
  source: string;
  cases: Case[];
  files: Piece[];
  runtime: string;
};
export const blank = (): Case => ({ stdin: "", args: "", expected: "" });
export const local = (lang: string) =>
  ["run-js", "typescript", "python", "run-sql"].includes(lang);
export function runtime(language: string) {
  if (language === "run-sql") return "SQL.js 1.17.0";
  if (!local(language)) return "";
  return (
    "QuickJS 0.32.0" +
    (language === "python"
      ? " + Skulpt 1.2.0"
      : language === "typescript"
        ? " + Sucrase 3.35.1"
        : "")
  );
}
export function validate(p: Project) {
  if (
    !p ||
    !local(p.language) ||
    p.runtime !== runtime(p.language) ||
    typeof p.source !== "string" ||
    !Array.isArray(p.files) ||
    p.files.length > 8 ||
    !Array.isArray(p.cases) ||
    !p.cases.length ||
    p.cases.length > 10
  )
    throw Error("실행 환경 또는 프로젝트 형식이 다릅니다.");
  const seen = new Set();
  for (const file of p.files) {
    if (
      typeof file?.text !== "string" ||
      typeof file.name !== "string" ||
      !file.name ||
      file.name.length > 128 ||
      /[\\/\x00-\x1f]/.test(file.name) ||
      (file.name.endsWith(".cjs") &&
        !["run-js", "typescript"].includes(p.language)) ||
      seen.has(file.name)
    )
      throw Error("파일 이름을 확인하세요.");
    seen.add(file.name);
  }
  for (const c of p.cases)
    if (
      !c ||
      [c.stdin, c.args, c.expected].some(
        (x) => typeof x !== "string" || x.length > 8000,
      ) ||
      (c.compare !== undefined && typeof c.compare !== "boolean")
    )
      throw Error("테스트 입력을 확인하세요.");
  if (combine(p.files, p.source).length > 50000)
    throw Error("합친 코드는 5만 자까지 지원합니다.");
  return {
    ...p,
    cases: p.cases.map((c) => ({
      ...c,
      stdin: c.stdin.replace(/\r\n?/g, "\n"),
      args: c.args.replace(/\r\n?/g, "\n"),
      expected: c.expected.replace(/\r\n?/g, "\n"),
    })),
  };
}
// Ordered scripts share globals. No URL or package resolution.
export function combine(files: Piece[], source: string) {
  const modules = files.filter((f) => f.name.endsWith(".cjs"));
  const prefix = modules.length
    ? [
        `const require=(()=>{
    const cache=new Map();
    const factories=new Map([${modules.map((f) => '["./"+' + JSON.stringify(f.name) + ",function(module,exports,require){\n" + f.text + "\n}]").join(",")}]);
    return function load(name){
      if(!factories.has(name)) throw Error("등록되지 않은 로컬 모듈 "+name);
      if(cache.has(name))return cache.get(name).exports;
      const module={exports:{}};
      cache.set(name,module);
      try{factories.get(name)(module,module.exports,load);return module.exports}
      catch(e){cache.delete(name);throw e}
    };
  })();`,
      ]
    : [];
  return [
    ...prefix,
    ...files.filter((f) => !f.name.endsWith(".cjs")).map((f) => f.text),
    source,
  ].join("\n");
}
export function group(cases: Case[]) {
  const jobs = new Map<string, number[]>();
  cases.forEach(({ stdin, args }, i) => {
    const k = JSON.stringify([stdin, args]);
    if (!jobs.has(k)) jobs.set(k, []);
    jobs.get(k)!.push(i);
  });
  return [...jobs.values()];
}
export const equalOutput = (a: string, b: string) =>
  a.replace(/\r\n?/g, "\n").trimEnd() === b.replace(/\r\n?/g, "\n").trimEnd();
