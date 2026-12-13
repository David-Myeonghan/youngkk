// 단어 관리 API(api/src/admin.ts)를 부르는 얇은 클라이언트. fetch 를 받아 쓰므로 node 와 workerd 시험에서 같이 돈다.
// 오류 글에는 경로만 적는다. 서버 주소와 토큰은 화면 · 로그에 남지 않게 어디에도 넣지 않는다.
import { isRecord, isString } from "../../quiz-state/guards";
import { parseWord, type RuleProblem, type Word, type WordStatus } from "../../registry/word-rules";

export interface AdminClient {
  list(locale: string, status: WordStatus | "all"): Promise<Word[]>;
  put(word: Word): Promise<{ created: boolean }>;
  setStatus(locale: string, ids: string[], status: WordStatus): Promise<{ changed: number; missing: string[] }>;
}

const WORDS_PATH = "/api/admin/words";
const STATUS_PATH = "/api/admin/words/status";

const isProblem =(value: unknown): value is RuleProblem =>
  isRecord(value) && isString(value.rule) && isString(value.message);

/** 서버가 2xx 가 아닌 답을 준 것. code · problems · duplicateOf 는 서버가 본문에 적은 것만 담는다. */
export class AdminApiError extends Error {
  readonly status: number;
  readonly code: string | undefined;
  readonly problems: RuleProblem[];
  readonly duplicateOf: string | undefined;

  constructor(request: string, status: number, body: unknown) {
    const code = isRecord(body) && isString(body.code) ? body.code : undefined;
    const problems = isRecord(body) && Array.isArray(body.problems) ? body.problems.filter(isProblem) : [];
    const duplicateOf = code === "DUPLICATE" && isRecord(body) && isString(body.id) ? body.id : undefined;
    const variantOf = code === "VARIANT_CONFLICT" && isRecord(body) && isString(body.id) ? body.id : undefined;
    super([`${request} → ${status}${code === undefined ? "" : ` ${code}`}`, ...explain(status, problems, duplicateOf, variantOf)].join("\n  "));
    this.name = "AdminApiError";
    this.status = status;
    this.code = code;
    this.problems = problems;
    this.duplicateOf = duplicateOf;
  }
}

/** 사람이 읽을 까닭. 401 은 토큰이 틀린 것밖에 없어 그렇게 적는다. */
function explain(status: number, problems: RuleProblem[], duplicateOf: string | undefined, variantOf: string | undefined): string[] {
  if (status === 401) return ["토큰이 없거나 틀렸어요(YK_ADMIN_TOKEN 또는 토큰 파일)."];
  if (duplicateOf !== undefined) return [`같은 말이 이미 있어요: ${duplicateOf}`];
  if (variantOf !== undefined) return [`변형이 다른 단어와 겹쳐요: ${variantOf}(퀴즈 정답이 둘이 돼요)`];
  return problems.map((p) => `[${p.rule}] ${p.message}`);
}

/** 2xx 인데 약속한 모양이 아닌 답. 서버와 이 도구가 어긋난 것이라 그대로 멈춘다. */
const unexpected = (request: string, what: string) => new Error(`${request}: 응답 모양이 달라요(${what})`);

export function createAdminClient(opts: { base: string; token: string; fetch: typeof fetch }): AdminClient {
  const call = async (method: string, path: string, body?: unknown): Promise<{ status: number; body: unknown }> => {
    const request = `${method} ${path.split("?")[0]}`;
    const headers: Record<string, string> = { Authorization: `Bearer ${opts.token}`, Accept: "application/json" };
    if (body !== undefined) headers["Content-Type"] = "application/json";
    let res: Response;
    try {
      res = await opts.fetch(new URL(path, opts.base), { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    } catch (error) {
      // 원래 오류 글에는 서버 주소가 들어 있을 수 있어, 글에는 연결 오류의 종류(code)만 옮긴다. 원래 오류는 cause 로만 단다.
      const kind = error instanceof Error && isRecord(error.cause) && isString(error.cause.code) ? ` (${error.cause.code})` : "";
      throw new Error(`${request}: 서버에 연결하지 못했어요${kind}`, { cause: error });
    }
    const text = await res.text();
    let parsed: unknown;
    try {
      parsed = text === "" ? undefined : JSON.parse(text);
    } catch {
      parsed = undefined;
    }
    if (!res.ok) throw new AdminApiError(request, res.status, parsed);
    return { status: res.status, body: parsed };
  };

  return {
    async list(locale, status) {
      const res = await call("GET", `${WORDS_PATH}?${new URLSearchParams({ locale, status })}`);
      if (!isRecord(res.body) || !Array.isArray(res.body.words)) throw unexpected(`GET ${WORDS_PATH}`, "words 목록 없음");
      // 서버는 표의 줄을 온전한 Word 로 바꿔 준다(api/src/admin.ts 의 toWord). 넣을 때와 같은 판정으로 하나씩 확인한다.
      return res.body.words.map((data, i) => {
        const parsed = parseWord(data);
        if (!parsed.ok) throw unexpected(`GET ${WORDS_PATH}`, `${i + 1}번째 단어: ${parsed.problems.map((p) => p.message).join(", ")}`);
        return parsed.word;
      });
    },
    async put(word) {
      const res = await call("PUT", WORDS_PATH, { word });
      if (res.status === 201) return { created: true };
      if (res.status === 200) return { created: false };
      throw unexpected(`PUT ${WORDS_PATH}`, `상태 ${res.status}`);
    },
    async setStatus(locale, ids, status) {
      const res = await call("POST", STATUS_PATH, { locale, ids, status });
      const body = res.body;
      if (!isRecord(body) || typeof body.changed !== "number" || !Array.isArray(body.missing) || !body.missing.every(isString)) {
        throw unexpected(`POST ${STATUS_PATH}`, "changed · missing 없음");
      }
      return { changed: body.changed, missing: body.missing };
    },
  };
}
