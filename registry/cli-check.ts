import { checkConfig, formatProblems, loadConfigs } from "./config";

// 원격 설정(config/remote/*.json) 검사. 단어는 저장소에 없고, 넣을 때 관리 API 와 `npm run word` 가 검사한다.
const problems = loadConfigs(process.cwd()).flatMap(checkConfig);
console.log(formatProblems(problems));
process.exit(problems.length ? 1 : 0);
