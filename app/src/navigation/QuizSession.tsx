import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import type { Word } from "../../../quiz-core/types";
import { clearProgress, type KeyValue, type Progress } from "../../../quiz-state/progress";
import { NOTICE } from "../quiz/homeModel";

/**
 * 이번 실행의 퀴즈 상태. 단어 목록은 켤 때 정해져 끝날 때까지 바뀌지 않는다(뒤에서 받은 단어는 다음 실행부터).
 * progress 는 저장소에 적힌 것과 같은 판을 화면들이 함께 보도록 메모리에 든 사본이다. 적기는 roundFlow 가 한다.
 */
export interface QuizSession {
  store: KeyValue;
  words: Word[];
  progress: Progress | null;
  setProgress(progress: Progress | null): void;
  notice: string | null;
  setNotice(notice: string | null): void;
  /** 판의 단어로 문제를 만들 수 없을 때: 판을 버리고 홈에 이유를 남긴다. 홈으로 가는 것은 부르는 화면이 한다. */
  abandon(): void;
}

const Context = createContext<QuizSession | null>(null);

export function QuizSessionProvider(props: { store: KeyValue; words: Word[]; progress: Progress | null; notice: string | null; children: ReactNode }) {
  const { store, words, children } = props;
  const [progress, setProgress] = useState(props.progress);
  const [notice, setNotice] = useState(props.notice);
  const value = useMemo<QuizSession>(
    () => ({
      store,
      words,
      progress,
      setProgress,
      notice,
      setNotice,
      abandon: () => {
        clearProgress(store);
        setProgress(null);
        setNotice(NOTICE.wordsChanged);
      },
    }),
    [store, words, progress, notice],
  );
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useQuizSession(): QuizSession {
  const session = useContext(Context);
  if (session === null) throw new Error("QuizSessionProvider 밖에서 useQuizSession 을 불렀어요.");
  return session;
}
