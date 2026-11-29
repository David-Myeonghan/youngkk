import { wordsResponse } from "../../../api/src/words";
import { getEnv } from "../../server/env";

// 단어는 요청마다 DB 에서 읽는다. 빌드 때 미리 만들면 그때의 단어가 굳어 게시가 반영되지 않는다.
// 같은 이름의 정적 파일(public/words.ko-KR.json)이 있으면 Cloudflare 가 그것을 먼저 내줘 이 라우트가 가려진다. 만들지 않는다.
export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  return wordsResponse(request, await getEnv(), "ko-KR");
}
