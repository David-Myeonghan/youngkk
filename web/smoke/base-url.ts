// 배포한 Worker 를 확인할 주소를 web/wrangler.jsonc 에서 읽어 한 줄로 찍는다. 주소는 그 환경의 커스텀 도메인 하나다.
// 사용: npx tsx smoke/base-url.ts <production | staging>   (web/ 에서)
// 배포 워크플로가 이 출력을 주소 파일로 받아 기다리기 · 확인 목록(smoke/run.ts)에 넘긴다. 도메인을 설정 한 곳에만 적으려고 둔다.
// 0: 찍음. 1: 설정에 그 환경의 커스텀 도메인이 하나가 아님. 2: 환경 이름이 틀림.
import { fileURLToPath } from "node:url";
import { match } from "ts-pattern";
import { unstable_readConfig, type Unstable_Config } from "wrangler";

const TARGETS = ["production", "staging"] as const;
export type Target = (typeof TARGETS)[number];

const CONFIG = fileURLToPath(new URL("../wrangler.jsonc", import.meta.url));

/** routes 가운데 커스텀 도메인 하나의 `https://<pattern>`. 없거나 둘 이상이면 어느 주소를 볼지 정할 수 없어 던진다. */
export function baseUrlOf(routes: Unstable_Config["routes"], target: Target): string {
  const domains = (routes ?? []).flatMap((route) =>
    typeof route === "object" && "custom_domain" in route && route.custom_domain === true ? [route.pattern] : [],
  );
  if (domains.length !== 1)
    throw new Error(`web/wrangler.jsonc 의 ${target} 에 커스텀 도메인(routes 의 custom_domain: true)이 ${domains.length}개예요. 하나여야 확인할 주소를 정할 수 있어요.`);
  return `https://${domains[0]}`;
}

/** 그 환경을 wrangler 설정에서 고르는 env 인자. 실서버는 맨 위 설정이라 env 가 없다. */
export function wranglerEnvOf(target: Target): string | undefined {
  return match(target)
    .with("production", () => undefined)
    .with("staging", () => "staging")
    .exhaustive();
}

/** 설정 파일에서 그 환경의 주소를 읽는다. routes 는 환경으로 이어지지 않는다. */
export function readBaseUrl(target: Target, config: string = CONFIG): string {
  return baseUrlOf(unstable_readConfig({ config, env: wranglerEnvOf(target) }, { hideWarnings: true }).routes, target);
}

const isTarget = (value: string): value is Target => TARGETS.some((t) => t === value);

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  if (args.length !== 1 || !isTarget(args[0])) {
    console.error("사용: smoke/base-url.ts <production | staging>");
    process.exitCode = 2;
  } else {
    try {
      console.log(readBaseUrl(args[0]));
    } catch (error) {
      console.error(error instanceof Error ? error.message : String(error));
      process.exitCode = 1;
    }
  }
}
