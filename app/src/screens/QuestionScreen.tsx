import { useEffect, useState } from "react";
import { AccessibilityInfo, View } from "react-native";
import { isNew } from "../../../quiz-core/round";
import { roundDay } from "../../../quiz-state/session";
import { answeredProps } from "../../../telemetry/props";
import { answerHaptic } from "../native/haptics";
import { goHome } from "../navigation/actions";
import type { StackScreenProps } from "../navigation/types";
import { useQuizSession } from "../navigation/QuizSession";
import { REVEAL_MS, position, questionModel } from "../quiz/questionModel";
import { pick, questionFor } from "../quiz/roundFlow";
import { Bubble } from "../ui/Bubble";
import { ChoiceButton } from "../ui/ChoiceButton";
import { Screen } from "../ui/Screen";
import { Segments } from "../ui/Segments";
import { Text } from "../ui/Text";
import { DISPLAY_FONT_SCALE, FONT, RADIUS, SPACE, usePalette } from "../ui/tokens";
import { useUsage } from "../usage/UsageContext";

export function QuestionScreen({ navigation, route }: StackScreenProps<"Question">) {
  const { index } = route.params;
  const session = useQuizSession();
  const usage = useUsage();
  const palette = usePalette();
  const { progress, words } = session;
  const question = progress === null ? null : questionFor(progress, words, index);
  const word = question === null ? undefined : words.find((w) => w.id === question.wordId);
  // 이미 답한 번호로 다시 그려지면(답한 직후 progress 가 바뀐다) 고른 답을 그대로 보인다.
  const [picked, setPicked] = useState<number | null>(() => progress?.answers[index]?.choice ?? null);

  const broken = progress === null || question === null || word === undefined;
  useEffect(() => {
    if (!broken) return;
    if (progress !== null) session.abandon();
    goHome(navigation);
  }, [broken, progress, session, navigation]);

  useEffect(() => {
    if (picked === null) return undefined;
    const timer = setTimeout(() => navigation.replace("WordCard", { index }), REVEAL_MS);
    return () => clearTimeout(timer);
  }, [picked, index, navigation]);

  if (broken) return null;
  const total = progress.wordIds.length;
  const model = questionModel(question, picked);
  const where = position(index, total);

  const choose = (choice: number) => {
    if (picked !== null) return;
    setPicked(choice);
    const result = pick(session.store, progress, words, index, choice, Date.now());
    // 이미 답한 번호면 pick 이 판을 그대로 돌려준다. 그때는 한 번 더 세지 않는다.
    if (result.progress !== progress) {
      usage.trackRound(progress.startedAt, "question_answered", answeredProps({ progress, index, question, word, correct: result.correct }));
    }
    session.setProgress(result.progress);
    answerHaptic(result.correct);
    const announcement = questionModel(question, choice).announcement;
    if (announcement !== null) AccessibilityInfo.announceForAccessibility(announcement);
  };

  return (
    <Screen topBar={{ kind: "round", title: where.text, titleLabel: where.label, onClose: () => goHome(navigation) }}>
      <Segments index={index} total={total} />
      <View style={{ flexDirection: "row", alignItems: "center", gap: SPACE.sm, marginBottom: SPACE.md }}>
        {isNew(word, roundDay(progress)) && (
          <View style={{ paddingHorizontal: SPACE.sm, minHeight: 24, justifyContent: "center", borderRadius: RADIUS.pill, backgroundColor: palette.accentSoft }}>
            <Text style={{ fontSize: FONT.xs, fontWeight: "800", letterSpacing: 0.5 }}>NEW</Text>
          </View>
        )}
        <Text accessibilityRole="header" style={{ flex: 1, color: palette.muted, fontWeight: "600" }}>
          {model.ask}
        </Text>
      </View>
      <Bubble kind="said">
        <Text
          testID="question-prompt"
          maxFontSizeMultiplier={question.kind === "meaning" ? DISPLAY_FONT_SCALE : undefined}
          style={
            question.kind === "meaning"
              ? { fontSize: FONT.display * 0.8, fontWeight: "900", letterSpacing: -1 }
              : { fontSize: FONT.prompt, fontWeight: "800", letterSpacing: -0.3 }
          }
        >
          {question.prompt}
        </Text>
      </Bubble>
      <View style={{ flex: 1, minHeight: SPACE.xl }} />
      <View style={{ gap: SPACE.sm }} accessibilityLabel="보기">
        {model.choices.map((choice, i) => (
          <ChoiceButton
            key={i}
            testID={`choice-${i}`}
            text={choice.text}
            label={choice.label}
            state={choice.state}
            kind={question.kind}
            locked={model.locked}
            onPress={() => choose(i)}
          />
        ))}
      </View>
    </Screen>
  );
}
