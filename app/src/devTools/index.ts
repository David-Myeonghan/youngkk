import { isSandboxInstall } from "../../modules/install-source";
import { devToolsEnabled } from "./gate";

/** 이 실행에서 테스트 도구를 보이는지. 앱이 켜질 때 한 번 정한다. */
export const devToolsOn: boolean = devToolsEnabled({ dev: __DEV__, flag: process.env.EXPO_PUBLIC_DEV_TOOLS, sandbox: isSandboxInstall() });
