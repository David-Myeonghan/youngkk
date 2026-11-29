// 공유하기 버튼 한 번: 앱의 공유창 → 웹 공유창 → 복사 순으로 시도하고(@yk/bridge/share), 끝난 뒤 화면에 남길 말을 정한다.
// 퀴즈 결과 화면과 단어 페이지가 같이 쓴다. 사용 기록은 여기서 보내지 않는다(단어 페이지는 아무 기록도 보내지 않는다).
import { share, type ShareData, type ShareResult } from "@yk/bridge/share";
import { match } from "ts-pattern";
import { getBridge } from "./bridge";
import { shareEnvFrom } from "./shareEnv";

export const COPIED = "복사했어요";
export const MANUAL_HINT = "주소를 길게 눌러 복사해 주세요";
export const MANUAL_TEXT_HINT = "글을 길게 눌러 복사해 주세요";

/** 글이 꼭 있는 공유 내용. 손으로 복사할 때 주소가 없으면 글을 보인다. */
export type TextShareData = ShareData & { text: string };

export type ShareNote = { kind: "copied" } | { kind: "manual"; hint: string; copyable: string } | null;

function manualNote(data: TextShareData): ShareNote {
  return data.url
    ? { kind: "manual", hint: MANUAL_HINT, copyable: data.url }
    : { kind: "manual", hint: MANUAL_TEXT_HINT, copyable: data.text };
}

export const noteFor = (result: ShareResult, data: TextShareData): ShareNote =>
  match(result.via)
    .with("clipboard", () => ({ kind: "copied" }) as const)
    .with("none", () => manualNote(data))
    .with("native", "web-share", () => null)
    .exhaustive();

/** 브라우저에서만 부른다(window · navigator 를 쓴다). */
export async function shareWithNote(data: TextShareData): Promise<{ note: ShareNote; result: ShareResult }> {
  try {
    const result = await share(getBridge(), data, shareEnvFrom(navigator));
    return { note: noteFor(result, data), result };
  } catch {
    return { note: manualNote(data), result: { via: "none", completed: false } };
  }
}
