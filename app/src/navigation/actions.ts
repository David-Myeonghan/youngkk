import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { useCallback, useRef } from "react";
import type { Progress } from "../../../quiz-state/progress";
import { roundStartProps } from "../../../telemetry/props";
import { useUsage } from "../usage/UsageContext";
import { useQuizSession } from "./QuizSession";
import type { RootNavigation } from "./types";

/**
 * 판을 닫거나 끝내고 홈으로: 쌓인 것을 걷고 퀴즈 탭을 고른다.
 * 판은 단어장 탭에서도 시작하므로 맨 아래로만 내리면(popToTop) 단어장이 나올 수 있다.
 */
export const goHome = (navigation: Pick<RootNavigation, "popTo">): void => navigation.popTo("Tabs", { screen: "Home" });

/**
 * 탭 화면에서 판을 여는 버튼들. once 는 두 번 눌러도(또는 두 버튼을 잇달아 눌러도) 화면을 한 번만 떠나게 하고,
 * 이 화면에 다시 오면 풀린다. start 는 판을 만드는 일(make)도 그 한 번 안에서만 해서 판이 둘 생기지 않는다.
 * 새 판을 만들면 round_start 를 한 번 부른다(「보내기」를 고르기 전에 시작한 판이면 아무 일도 없다).
 */
export function useRoundStarter(): { once: (fn: () => void) => void; start: (make: () => Progress) => void } {
  const session = useQuizSession();
  const usage = useUsage();
  const navigation = useNavigation<RootNavigation>();
  const leaving = useRef(false);
  useFocusEffect(
    useCallback(() => {
      leaving.current = false;
    }, []),
  );
  const once = (fn: () => void) => {
    if (leaving.current) return;
    leaving.current = true;
    fn();
  };
  const start = (make: () => Progress) =>
    once(() => {
      const progress = make();
      usage.trackRound(progress.startedAt, "round_start", roundStartProps(progress, session.words, false));
      session.setProgress(progress);
      session.setNotice(null);
      navigation.navigate("Question", { index: 0 });
    });
  return { once, start };
}
