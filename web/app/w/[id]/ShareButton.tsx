"use client";
// 단어 페이지의 공유하기. 앱 공유창 → 웹 공유창 → 복사 순으로 시도하고 끝난 뒤 안내 글을 남긴다.
// 이 페이지는 사용 기록을 보내지 않는다(앱 안 웹뷰에서도 열린다). 사용 기록 코드를 부르지 않는다.
import { useState } from "react";
import { COPIED, shareWithNote, type ShareNote, type TextShareData } from "../../../src/platform/shareNote";
import * as sh from "./share.css";
import * as s from "./word.css";

export function ShareButton({ data }: { data: TextShareData }) {
  const [sharing, setSharing] = useState(false);
  const [note, setNote] = useState<ShareNote>(null);

  const onShare = () => {
    if (sharing) return;
    setSharing(true);
    setNote(null);
    void shareWithNote(data).then((done) => {
      setNote(done.note);
      setSharing(false);
    });
  };

  return (
    <div className={s.share}>
      <button type="button" className={sh.button} disabled={sharing} onClick={onShare}>
        공유하기
      </button>
      <div role="status">
        {note?.kind === "copied" && <p className={sh.note}>{COPIED}</p>}
        {note?.kind === "manual" && (
          <div className={sh.note}>
            <p className={sh.hint}>{note.hint}</p>
            <p className={sh.url}>{note.copyable}</p>
          </div>
        )}
      </div>
    </div>
  );
}
