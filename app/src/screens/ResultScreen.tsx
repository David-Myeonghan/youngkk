import { useEffect, useState } from "react";
import { View } from "react-native";
import { isFinished } from "../../../quiz-state/session";
import { WEB_ORIGIN } from "../config";
import { shareResult } from "../native/share";
import type { StackScreenProps } from "../navigation/types";
import { useQuizSession } from "../navigation/QuizSession";
import { RESULT_ACTIONS, resultModel } from "../quiz/resultModel";
import { beginRound, finish } from "../quiz/roundFlow";
import { Bubble } from "../ui/Bubble";
import { Button } from "../ui/Button";
import { Screen } from "../ui/Screen";
import { Text } from "../ui/Text";
import { DISPLAY_FONT_SCALE, FONT, RADIUS, SPACE, usePalette } from "../ui/tokens";

export function ResultScreen({ navigation }: StackScreenProps<"Result">) {
  const session = useQuizSession();
  const palette = usePalette();
  const { words, store } = session;
  // 들어올 때의 판을 붙잡아 둔다: 「한 판 더」가 새 판을 세운 뒤 이 화면이 사라지기 전에 새 판으로 다시 그려지지 않게.
  const [progress] = useState(() => (session.progress !== null && isFinished(session.progress) ? session.progress : null));
  const [sharing, setSharing] = useState(false);

  useEffect(() => {
    if (progress === null) {
      navigation.popToTop();
      return;
    }
    // 다시 불려도 finish 는 판마다 처음 한 번만 판 수를 센다. 처음인지(firstTime)는 아직 쓰는 곳이 없다.
    finish(store, progress);
  }, [progress, store, navigation]);

  if (progress === null) return null;
  const model = resultModel(progress, words, WEB_ORIGIN);

  const onShare = () => {
    if (sharing) return;
    setSharing(true);
    void shareResult(model.share).then(() => setSharing(false));
  };

  const again = () => {
    session.setProgress(beginRound(store, words, Date.now()));
    navigation.replace("Question", { index: 0 });
  };

  return (
    <Screen
      footer={
        <>
          <Button testID="result-share" label={RESULT_ACTIONS.share} onPress={onShare} disabled={sharing} />
          <Button testID="result-again" kind="secondary" label={RESULT_ACTIONS.again} onPress={again} />
          <Button testID="result-home" kind="secondary" label={RESULT_ACTIONS.home} onPress={() => navigation.popToTop()} />
        </>
      }
    >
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

      <View style={{ marginTop: SPACE.xl, gap: SPACE.sm }}>
        {model.rows.map((row) => (
          <View
            key={row.wordId}
            accessible
            accessibilityLabel={row.label}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: SPACE.md,
              paddingVertical: SPACE.sm,
              paddingHorizontal: SPACE.md,
              borderRadius: RADIUS.md,
              backgroundColor: palette.surface,
              borderWidth: 1,
              borderColor: palette.line,
            }}
          >
            <View style={{ flex: 1 }}>
              <Text style={{ fontWeight: "800" }}>{row.word}</Text>
              <Text style={{ color: palette.muted, fontSize: FONT.sm }}>{row.meaning}</Text>
            </View>
            <Text style={{ color: row.correct ? palette.correct : palette.wrong, fontSize: FONT.sm, fontWeight: "800" }}>
              {row.correct ? "✓" : "✕"} {row.mark}
            </Text>
          </View>
        ))}
      </View>
    </Screen>
  );
}
