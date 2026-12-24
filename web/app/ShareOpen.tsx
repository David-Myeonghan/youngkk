"use client";
// 결과 공유 링크(?x=<실험 묶음>)로 소개 페이지를 열면 share_open 한 건을 보낸다. 보낼 것이 없으면 아무 일도 안 한다.
// 그리는 것은 없다. 링크 미리보기를 만드는 봇은 대개 스크립트를 돌리지 않아 세지 않는다.
import { useEffect, useRef } from "react";
import { newRoundId } from "@yk/quiz-state/ids";
import { sendShareOpen } from "../src/platform/shareOpen";

export function ShareOpen() {
  const sent = useRef(false);
  useEffect(() => {
    if (sent.current) return;
    sent.current = true;
    sendShareOpen({ search: window.location.search, fetchFn: fetch.bind(window), newId: () => newRoundId(), now: Date.now });
  }, []);
  return null;
}
