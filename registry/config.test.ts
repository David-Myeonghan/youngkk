import { test, expect } from "vitest";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { checkConfig, formatProblems, loadConfigs, type LoadedConfig } from "./config";
import { writeBuild } from "./write-build";
import { DEFAULT_CONFIG, type RemoteConfig } from "../quiz-core/config";

const good = (o: Partial<RemoteConfig> = {}): RemoteConfig => ({
  version: 1,
  features: { report: true, ask: false, ads: false },
  experiments: [{ id: "funny-wrong", enabled: false, variants: [{ name: "on", weight: 1 }, { name: "off", weight: 1 }] }],
  api: "/api", ...o,
});
const cfg = (data: unknown, fileName = "ko-KR.json"): LoadedConfig => ({ path: `config/remote/${fileName}`, fileName, data });
const messages = (data: unknown, fileName?: string) => checkConfig(cfg(data, fileName)).map(p => p.message).join("\n");

function repo(files: Record<string, string>) {
  const root = mkdtempSync(join(tmpdir(), "yk-cfg-"));
  for (const [p, c] of Object.entries(files)) { mkdirSync(join(root, p, ".."), { recursive: true }); writeFileSync(join(root, p), c); }
  return root;
}

test("올바른 설정은 문제 없음", () => { expect(checkConfig(cfg(good()))).toEqual([]); });
test("DEFAULT_CONFIG 는 모양이 맞고, 진짜 version 을 넣으면 스키마를 통과한다", () => {
  expect(checkConfig(cfg({ ...DEFAULT_CONFIG, version: 1 }))).toEqual([]);
});
test("version 0 인 DEFAULT_CONFIG 그대로는 스키마가 거부한다", () => {
  expect(DEFAULT_CONFIG.version).toBe(0);
  expect(checkConfig(cfg(DEFAULT_CONFIG)).length).toBeGreaterThan(0);
});
test("실제 config/remote/ 의 모든 파일이 통과한다", () => {
  const all = loadConfigs(process.cwd());
  expect(all.length).toBeGreaterThan(0);
  expect(all.flatMap(checkConfig)).toEqual([]);
});
test("스키마에 안 맞으면 형식 문제", () => {
  const ps = checkConfig(cfg({ ...good(), version: 0 }));
  expect(ps.length).toBeGreaterThan(0);
  expect(ps.every(p => p.file === "config/remote/ko-KR.json" && p.rule === "형식")).toBe(true);
  expect(ps[0].message).toContain("/version");
});
test("모르는 키는 거절", () => { expect(checkConfig(cfg({ ...good(), feature: {} })).length).toBeGreaterThan(0); });
test("features 칸이 빠지면 거절", () => {
  expect(checkConfig(cfg({ ...good(), features: { report: true, ask: false } })).length).toBeGreaterThan(0);
});
test("api 는 / 로 시작하는 경로만", () => {
  for (const ok of ["/api", "/api/v2"]) expect(checkConfig(cfg(good({ api: ok }))), ok).toEqual([]);
  for (const bad of ["https://example.com/api", "//x", "//evil.com", "/\\evil.com", "/\t/evil.com", "/api\\x", "https://", "http://example.com", "", "api", "/" + "a".repeat(200)]) expect(checkConfig(cfg(good({ api: bad }))).length, bad).toBeGreaterThan(0);
});
test("JSON 아니면 형식 문제", () => {
  const ps = checkConfig({ ...cfg(undefined), parseError: "boom" });
  expect(ps.map(p => p.message).join()).toContain("JSON 아님");
});
test("데이터에 __parseError 키가 있어도 JSON 문제로 오인하지 않는다", () => {
  const m = messages({ ...good(), __parseError: "x" });
  expect(m).not.toContain("JSON 아님");
  expect(m).toContain("__parseError");
});
test("loadConfigs 는 깨진 JSON 을 parseError 로 싣는다", () => {
  const root = repo({ "config/remote/ko-KR.json": "{ nope" });
  const [c] = loadConfigs(root);
  expect(c.parseError).toBeDefined();
  expect(checkConfig(c)[0].message).toContain("JSON 아님");
});
test("가중치 합이 0 이면 실패(꺼진 실험도)", () => {
  const e = { id: "x", enabled: false, variants: [{ name: "a", weight: 0 }, { name: "b", weight: 0 }] };
  expect(messages(good({ experiments: [e] }))).toContain("가중치 합이 0");
});
test("실험 id 중복", () => {
  const e = { id: "x", enabled: true, variants: [{ name: "a", weight: 1 }] };
  expect(messages(good({ experiments: [e, e] }))).toContain("실험 id 중복");
});
test("한 실험 안 변형 이름 중복", () => {
  const e = { id: "x", enabled: true, variants: [{ name: "a", weight: 1 }, { name: "a", weight: 1 }] };
  expect(messages(good({ experiments: [e] }))).toContain("변형 이름 중복");
});
test("파일 이름이 로케일 모양이 아니면 실패", () => {
  expect(messages(good(), "korean.json")).toContain("로케일");
});

test("검사 결과 글: 문제가 없으면 통과 한 줄, 있으면 문제마다 규칙 · 파일 · 까닭", () => {
  expect(formatProblems([])).toBe("✅ 설정 검사 통과");
  const out = formatProblems(checkConfig(cfg({ ...good(), version: 0 })));
  expect(out.split("\n")[0]).toBe("❌ 설정 검사 실패");
  expect(out).toContain("[형식] config/remote/ko-KR.json");
  expect(out).toContain("/version");
});

test("묶으면 config 파일을 쓰고 단어 파일은 만들지 않는다", () => {
  const root = repo({ "config/remote/ko-KR.json": JSON.stringify(good()) });
  const out = join(root, "dist");
  writeBuild(root, out);
  expect(JSON.parse(readFileSync(join(out, "config.ko-KR.json"), "utf8")).version).toBe(1);
  expect(existsSync(join(out, "words.ko-KR.json"))).toBe(false);
});
test("config/remote 가 없어도 묶기는 성공", () => {
  const root = repo({});
  expect(() => writeBuild(root, join(root, "dist"))).not.toThrow();
});
test("스키마에 안 맞는 설정이면 묶기가 던진다", () => {
  const root = repo({ "config/remote/ko-KR.json": JSON.stringify({ ...good(), version: 0 }) });
  expect(() => writeBuild(root, join(root, "dist"))).toThrow();
});

const funnyWrong = (...names: string[]) => ({
  experiments: [{ id: "funny-wrong", enabled: true, variants: names.map(name => ({ name, weight: 1 })) }],
});
test("funny-wrong 변형 이름은 on · off 두 개여야 한다", () => {
  expect(checkConfig(cfg(good(funnyWrong("off", "on"))))).toEqual([]);
  for (const names of [["a", "b"], ["on"], ["on", "off", "split"]]) {
    const ps = checkConfig(cfg(good(funnyWrong(...names))));
    expect(ps.length, names.join()).toBe(1);
    expect(ps[0]).toMatchObject({ file: "config/remote/ko-KR.json", rule: "실험" });
    expect(ps[0].message).toContain("funny-wrong");
    expect(ps[0].message).toContain("on");
  }
});
test("다른 실험의 변형 이름은 막지 않는다", () => {
  const other = { experiments: [{ id: "cta-copy", enabled: true, variants: [{ name: "a", weight: 1 }, { name: "b", weight: 1 }] }] };
  expect(checkConfig(cfg(good(other)))).toEqual([]);
});
