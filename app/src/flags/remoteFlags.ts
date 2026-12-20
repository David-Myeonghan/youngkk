// 서버의 기능 스위치(GET /api/flags)를 받아 기기에 보관한다. 판을 만들 때는 보관한 값만 읽는다 —
// 받기를 기다리느라 화면을 막지 않고, 받은 값은 다음 판부터 쓴다(하던 판의 보기가 중간에 바뀌지 않게).
// 받기가 실패하면 보관한 값, 보관한 값도 없으면 모두 A(지금처럼 웃긴 오답 켬)다.
import type { KeyValue } from "../../../quiz-state/progress";
import { deadline } from "../../../telemetry/timeout";

export const FLAGS_KEY = "yk.flags.v1";
export const FLAGS_TIMEOUT_MS = 5_000;

export type FlagValue = { state: "all_a" } | { state: "split"; experiment: string } | { state: "all_b" };
export type Flags = Record<string, FlagValue>;

const EXPERIMENT = /^[a-z0-9][a-z0-9-]{0,63}$/;

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** 한 flag 의 값. 모르는 상태 · 틀린 실험 이름은 null(그 flag 만 버리고 다른 flag 는 쓴다). 모르는 칸은 무시한다. */
function toFlag(raw: unknown): FlagValue | null {
  if (!isRecord(raw)) return null;
  if (raw.state === "all_a" || raw.state === "all_b") return { state: raw.state };
  if (raw.state === "split" && typeof raw.experiment === "string" && EXPERIMENT.test(raw.experiment)) return { state: "split", experiment: raw.experiment };
  return null;
}

/** `{ version: 1, flags }` 를 읽는다. version 이 1 이 아니거나 flags 가 객체가 아니면 null(보관한 값을 그대로 둔다). */
export function parseFlags(body: unknown): Flags | null {
  if (!isRecord(body) || body.version !== 1 || !isRecord(body.flags)) return null;
  const flags: Flags = {};
  for (const [name, raw] of Object.entries(body.flags)) {
    const flag = toFlag(raw);
    if (flag !== null) flags[name] = flag;
  }
  return flags;
}

export function loadFlags(store: KeyValue): Flags {
  try {
    const text = store.get(FLAGS_KEY);
    if (text === null) return {};
    return parseFlags({ version: 1, flags: JSON.parse(text) }) ?? {};
  } catch {
    return {};
  }
}

export type FlagsRefresh = "saved" | "rejected" | "failed";

/** 받아서 쓸 만하면 보관한다. 받기 · 읽기 전체에 시간 제한을 둔다. */
export async function refreshFlags(deps: { fetchFn: typeof fetch; url: string; store: KeyValue; timeoutMs?: number }): Promise<FlagsRefresh> {
  const limit = deadline(deps.timeoutMs ?? FLAGS_TIMEOUT_MS);
  let text: string | null;
  try {
    text = await limit.race(
      (async () => {
        try {
          const res = await deps.fetchFn(deps.url, { signal: limit.signal });
          return res.ok ? await res.text() : null;
        } catch {
          return null;
        }
      })(),
    );
  } finally {
    limit.clear();
  }
  if (text === null) return "failed";
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return "rejected";
  }
  const flags = parseFlags(body);
  if (flags === null) return "rejected";
  try {
    deps.store.set(FLAGS_KEY, JSON.stringify(flags));
  } catch {
    return "failed";
  }
  return "saved";
}

export const flagsUrlFor = (origin: string): string => `${origin}/api/flags`;
