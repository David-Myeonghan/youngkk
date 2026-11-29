import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { loadWords } from "./load";
import { checkFormat } from "./checks";
import { checkConfig, loadConfigs } from "./config";

// 단어는 서버가 DB 에서 /words.<로케일>.json 으로 준다. 같은 이름의 정적 파일이 있으면 Cloudflare 가 그 파일을 먼저 내줘
// 라우트가 가려지므로 단어 파일은 쓰지 않는다. 단어 파일의 형식은 여전히 본다(PR 검사의 「묶기」가 이 함수로 본다).
export function writeBuild(root: string, outDir: string, opts: { withConfigs?: boolean } = {}): string[] {
  const bad = loadWords(root).flatMap(checkFormat);
  if (bad.length) throw new Error(`형식 틀린 파일 ${bad.length}건: ${bad.map(b => `${b.file} ${b.message}`).join("; ")}`);
  const cs = opts.withConfigs === false ? [] : loadConfigs(root);
  const badConfig = cs.flatMap(checkConfig);
  if (badConfig.length) throw new Error(`설정 파일 ${badConfig.length}건 틀림: ${badConfig.map(b => `${b.file} ${b.message}`).join("; ")}`);
  mkdirSync(outDir, { recursive: true });
  const written: string[] = [];
  for (const c of cs) {
    const f = join(outDir, `config.${c.fileName}`);
    writeFileSync(f, JSON.stringify(c.data));
    written.push(f);
  }
  writeFileSync(join(outDir, "index.html"), "<!doctype html><meta charset=utf-8><title>영크크</title><p>준비 중</p>");
  written.push(join(outDir, "index.html"));
  return written;
}
