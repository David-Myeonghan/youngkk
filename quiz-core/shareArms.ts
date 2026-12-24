// 한 판에 걸린 실험 묶음을 글자 하나로 적는 두 가지 꼴.
// - arms 글: "funny-wrong-2=on;share-label-1=quiz". round_complete · share_done · share_open 기록의 arms 칸에 싣는다.
//   기록의 칸은 평평한 글자 · 숫자 · 참거짓만 받고 글자는 200자까지라(telemetry/events.ts) 객체 대신 글자 하나로 쓴다.
//   서버 통계는 ";" 로 감싸 "실험=변형" 을 통째로 찾는다(api/src/db.ts).
// - 공유 주소의 x= 값: "funny-wrong-2.on~share-label-1.quiz". 주소에 그대로 쓰는 글자(. ~)만 써서 인코딩이 없다.
//   앱이 결과 공유 주소에 붙이고, 웹 소개 페이지가 읽어 share_open 의 arms 글로 바꾼다.

export interface ShareArm {
  exp: string;
  variant: string;
}

/** 서버의 실험 이름 꼴(<flag 이름>-<번호>, api/src/flags.ts)과 변형 이름 꼴. 이 밖의 글자가 끼면 구분 글자와 섞일 수 있어 버린다. */
const EXP = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const VARIANT = /^[a-z]+$/;
export const MAX_ARMS_TEXT = 200;

const isArm = (arm: ShareArm): boolean => EXP.test(arm.exp) && VARIANT.test(arm.variant);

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
