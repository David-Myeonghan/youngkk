import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { checkConfig, loadConfigs } from "./config";

// 설정(config/remote/<로케일>.json)만 묶는다. 단어는 서버가 DB 에서 /words.<로케일>.json 으로 준다.
// 같은 이름의 정적 파일이 있으면 Cloudflare 가 그 파일을 먼저 내줘 라우트가 가려지므로 단어 파일은 만들지 않는다.
export function writeBuild(root: string, outDir: string): string[] {
  const cs = loadConfigs(root);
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
