import { useEffect, useRef, useState } from "react";
import { View, type HostInstance } from "react-native";
import type { Progress } from "../../../quiz-state/progress";
import { score } from "../../../quiz-core/score";
import { isFinished } from "../../../quiz-state/session";
import { roundStartProps } from "../../../telemetry/props";
import { WEB_ORIGIN } from "../config";
import type { SharePieces } from "../share";
import { captureCard, shareResultCard } from "../native/share";
import { nativeNotify } from "../nativeNotify";
import { loadHistory } from "../history/history";
import { goHome } from "../navigation/actions";
import type { StackScreenProps } from "../navigation/types";
import { useQuizSession } from "../navigation/QuizSession";
import { resultCard } from "../quiz/resultCard";
import { RESULT_ACTIONS, resultModel } from "../quiz/resultModel";
import { reviewEntry } from "../quiz/review";
import { beginReview, beginRound, finish } from "../quiz/roundFlow";
import { ReminderControl } from "../reminder/ReminderControl";
import { useReminder } from "../reminder/useReminder";
import { Bubble } from "../ui/Bubble";
import { Button } from "../ui/Button";
import { ResultBanner } from "../ui/ResultBanner";
import { ResultCard } from "../ui/ResultCard";
import { Screen } from "../ui/Screen";
import { Text } from "../ui/Text";
import { DISPLAY_FONT_SCALE, FONT, RADIUS, SPACE, usePalette } from "../ui/tokens";
import { useUsage } from "../usage/UsageContext";
import { WordRow } from "../ui/WordRow";

export function ResultScreen({ navigation }: StackScreenProps<"Result">) {
  const session = useQuizSession();
  const usage = useUsage();
  const palette = usePalette();
  const { words, store } = session;
  const { trackRound } = usage;
  // 들어올 때의 판을 붙잡아 둔다: 「한 판 더」가 새 판을 세운 뒤 이 화면이 사라지기 전에 새 판으로 다시 그려지지 않게.
  const [progress] = useState(() => (session.progress !== null && isFinished(session.progress) ? session.progress : null));
  const [sharing, setSharing] = useState(false);
  const cardRef = useRef<HostInstance>(null);
  const reminder = useReminder(nativeNotify);

  useEffect(() => {
    if (progress === null) {
      goHome(navigation);
      return;
    }
    // 다시 불려도 finish 는 판마다 처음 한 번만 판 수를 센다. round_complete 도 그 처음 한 번에만 부른다.
    const { firstTime } = finish(store, progress, Date.now());
    if (firstTime) trackRound(progress.startedAt, "round_complete", score(progress.answers));
  }, [progress, store, navigation, trackRound]);

  if (progress === null) return null;
  const model = resultModel(progress, words, WEB_ORIGIN);
  // 이번 판의 답은 고를 때마다 기록에 적혀 있다. 방금 푼 판으로 틀린 단어가 바뀐 것까지 센다.
  const review = reviewEntry(loadHistory(store), words);

  const { share } = model;
  const card = resultCard(model);
  const onShare = (content: SharePieces) => {
    if (sharing) return;
    setSharing(true);
    // 공유도 이 판에 묶인다. 「보내기」 전에 시작한 판의 결과에서 공유하면 보내지 않는다.
    trackRound(progress.startedAt, "share_click");
    // 카드 그림과 글을 함께 넘긴다. 그림을 못 만들면 글만 공유하고, 어느 길이든 끝나면 버튼이 다시 눌린다.
    void shareResultCard(captureCard(cardRef), content).then(({ completed }) => {
      trackRound(progress.startedAt, "share_done", { via: "native", completed });
      setSharing(false);
    });
  };

  // 「한 판 더」 · 「틀린 단어 다시 풀기」: 결과 화면 자리에 새 판의 첫 문제가 온다(뒤로 밀어도 결과로 돌아오지 않는다).
  const replaceRound = (next: Progress) => {
    trackRound(next.startedAt, "round_start", roundStartProps(next, words, false));
    session.setProgress(next);
    navigation.replace("Question", { index: 0 });
  };

  // 버튼은 점수 바로 아래에 둔다. 맨 아래의 광고 자리가 나타나고 사라져도 손가락 밑의 버튼이 움직이지 않게,
  // 그리고 버튼이 광고 바로 옆에 붙지 않게 한다. 월요일 알림 줄도 그 버튼들 밑, 단어 줄 위에 둔다.
  return (
    <View style={{ flex: 1 }}>
      <Screen anchored={<ResultBanner />}>
        <View accessible accessibilityRole="header" accessibilityLabel={`${model.scoreLabel} ${model.copy}`} style={{ gap: SPACE.md }}>
          <Bubble kind="brand">
            <Text
              testID="result-score"
              maxFontSizeMultiplier={DISPLAY_FONT_SCALE}
              style={{ color: palette.onAccent, fontSize: FONT.display, fontWeight: "900", letterSpacing: -1.5, fontVariant: ["tabular-nums"] }}
            >
              {model.score}
            </Text>
          </Bubble>
          <Bubble kind="reply">
            <Text style={{ fontSize: FONT.xl, fontWeight: "800" }}>{model.copy}</Text>
          </Bubble>
        </View>

        <View style={{ marginTop: SPACE.lg, gap: SPACE.sm }}>
          {share !== null && <Button testID="result-share" label={RESULT_ACTIONS.share} onPress={() => onShare(share)} disabled={sharing} />}
          {/* 공유할 수 없는 작은 판에서는 「한 판 더」가 첫 버튼이 된다 */}
          <Button
            testID="result-again"
            kind={share === null ? "primary" : "secondary"}
            label={RESULT_ACTIONS.again}
            onPress={() => replaceRound(beginRound(store, words, Date.now()))}
          />
          <Button testID="result-home" kind="secondary" label={RESULT_ACTIONS.home} onPress={() => goHome(navigation)} />
        </View>

        {review !== null && (
          <View style={{ marginTop: SPACE.sm }}>
            <Button testID="result-review" kind="secondary" label={review.label} onPress={() => replaceRound(beginReview(store, review.wordIds, Date.now()))} />
          </View>
        )}

        {reminder.view.kind !== "hidden" && (
          <View style={{ marginTop: SPACE.sm, borderRadius: RADIUS.md, borderWidth: 1, borderColor: palette.line, backgroundColor: palette.surface }}>
            <ReminderControl id="result" reminder={reminder} />
          </View>
        )}

        <View style={{ marginTop: SPACE.xl, gap: SPACE.sm }}>
          {model.rows.map((row) => (
            <WordRow
              key={row.wordId}
              testID={`result-row-${row.wordId}`}
              word={row.word}
              meaning={row.meaning}
              correct={row.correct}
              onPress={() => navigation.navigate("WordDetail", { wordId: row.wordId })}
            />
          ))}
        </View>
      </Screen>
      {/* 공유 그림. 화면 왼쪽 바깥에 그려 두고 찍기만 한다. 보이지도, 화면 읽기에 읽히지도, 눌리지도 않는다. */}
      {card !== null && (
        <View
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{ position: "absolute", top: 0, right: "100%" }}
        >
          <ResultCard ref={cardRef} card={card} />
        </View>
      )}
    </View>
  );
}
