import { createHandler, routes } from "../../../../api/src/index";
import { getEnv, getExecutionContext } from "../../../server/env";

// /api/* 는 서버 처리 코드(api/src)가 그대로 답한다. Next 는 길만 이어 준다.
const worker = createHandler(routes);

const handle = async (request: Request): Promise<Response> => {
  const [env, ctx] = await Promise.all([getEnv(), getExecutionContext()]);
  return worker.fetch(request, env, ctx);
};

export const GET = handle;
export const HEAD = handle;
export const POST = handle;
export const PUT = handle;
export const PATCH = handle;
export const DELETE = handle;
export const OPTIONS = handle;
