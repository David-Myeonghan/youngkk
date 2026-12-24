import { MAX_PROP_STRING } from "./events";

// 한 판에 걸린 실험 묶음을 글자 하나로 적는 두 가지 꼴.
// - arms 글: "funny-wrong-2=on;share-label-1=quiz". round_complete · share_done · share_open 기록의 arms 칸에 싣는다.
//   기록의 칸은 평평한 글자 · 숫자 · 참거짓만 받고 글자는 200자까지라(telemetry/events.ts) 객체 대신 글자 하나로 쓴다.
//   서버 통계는 ";" 로 감싸 "실험=변형" 을 통째로 찾는다(api/src/db.ts).
// - 공유 주소의 x= 값: "funny-wrong-2.on~share-label-1.quiz". 주소에 그대로 쓰는 글자(. ~)만 써서 인코딩이 없다.
//   앱이 결과 공유 주소에 붙이고, 웹 소개 페이지가 읽어 share_open 의 arms 글로 바꾼다.

// interface 가 아니라 type: 사용 기록 속성(Record<string, PropValue>)으로 그대로 넘기려면 인덱스 시그니처에 맞아야 한다.
export type ShareArm = {
  exp: string;
  variant: string;
};

/**
 * 실험 이름 · 변형 이름의 꼴(서버 flag 이름 + -숫자, 변형 이름). 판에 저장할 때(quiz-state/progress.ts)와 여기서 같은 규칙을 쓴다.
 * 구분 글자(= ; . ~)와 「@」가 들어갈 수 없어, 이어 쓴 글이 섞이지 않고 사용 기록 속성에 그대로 실린다.
 */
export const ARM_NAME = /^[a-z0-9][a-z0-9-]{0,63}$/;
export const MAX_ARMS_TEXT = MAX_PROP_STRING;

const isArm = (arm: ShareArm): boolean => ARM_NAME.test(arm.exp) && ARM_NAME.test(arm.variant);

/** 꼴에 맞는 묶음만, 앞에서부터 이어 붙인 글이 max 자를 넘지 않을 때까지 담는다. 담을 것이 없으면 null. */
function join(arms: readonly ShareArm[], pair: string, sep: string, max: number): string | null {
  let out = "";
  for (const arm of arms) {
    if (!isArm(arm)) continue;
    const next = out === "" ? `${arm.exp}${pair}${arm.variant}` : `${out}${sep}${arm.exp}${pair}${arm.variant}`;
    if (next.length > max) break;
    out = next;
  }
  return out === "" ? null : out;
}

/** 기록의 arms 글. 200자를 넘으면 뒤의 실험부터 뺀다. */
export const armsText = (arms: readonly ShareArm[]): string | null => join(arms, "=", ";", MAX_ARMS_TEXT);

/** 공유 주소의 x= 값. arms 글과 같은 묶음을 같은 순서로 담는다(글자 수가 같다). */
export const armsParam = (arms: readonly ShareArm[]): string | null => join(arms, ".", "~", MAX_ARMS_TEXT);

/** 공유 주소의 x= 값을 arms 글로 바꾼다. 꼴이 하나라도 틀리거나 너무 길면 null(그 열림은 세지 않는다). */
export function armsFromParam(x: unknown): string | null {
  if (typeof x !== "string" || x === "" || x.length > MAX_ARMS_TEXT) return null;
  const arms: ShareArm[] = [];
  for (const piece of x.split("~")) {
    const dot = piece.lastIndexOf(".");
    const arm = { exp: piece.slice(0, dot), variant: piece.slice(dot + 1) };
    if (dot <= 0 || !isArm(arm)) return null;
    arms.push(arm);
  }
  return armsText(arms);
}
