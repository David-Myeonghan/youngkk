import { useEffect } from "react";
import { View } from "react-native";
import { match } from "ts-pattern";
import type { StackScreenProps } from "../navigation/types";
import { useQuizSession } from "../navigation/QuizSession";
import { CARD_COPY, cardModel } from "../quiz/questionModel";
import { questionFor } from "../quiz/roundFlow";
import { Button } from "../ui/Button";
import { Screen } from "../ui/Screen";
import { Text } from "../ui/Text";
import { DISPLAY_FONT_SCALE, FONT, RADIUS, SPACE, usePalette } from "../ui/tokens";

export function WordCardScreen({ navigation, route }: StackScreenProps<"WordCard">) {
  const { index } = route.params;
  const session = useQuizSession();
  const palette = usePalette();
  const { progress, words } = session;
  const record = progress?.answers[index];
  const question = progress === null ? null : questionFor(progress, words, index);
  const word = record === undefined ? undefined : words.find((w) => w.id === record.wordId);

  const broken = progress === null || record === undefined || question === null || word === undefined;
  useEffect(() => {
    if (!broken) return;
    if (progress !== null) session.abandon();
    navigation.popToTop();
  }, [broken, progress, session, navigation]);

  if (broken) return null;
  const model = cardModel(question, record, index, progress.wordIds.length);
  const tone = model.right ? { color: palette.correct, soft: palette.correctSoft } : { color: palette.wrong, soft: palette.wrongSoft };

  const next = () =>
    match(model.next)
      .with({ to: "Question" }, ({ index: nextIndex }) => navigation.replace("Question", { index: nextIndex }))
      .with({ to: "Result" }, () => navigation.replace("Result"))
      .exhaustive();

  return (
    <Screen
      topBar={{ title: model.position.text, titleLabel: model.position.label, onClose: () => navigation.popToTop() }}
      footer={<Button testID="card-next" label={model.next.label} onPress={next} />}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: SPACE.sm, marginBottom: SPACE.xs }}>
        <View
          style={{ width: 32, height: 32, borderRadius: RADIUS.pill, alignItems: "center", justifyContent: "center", backgroundColor: tone.soft }}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <Text maxFontSizeMultiplier={1} style={{ color: tone.color, fontSize: 18, fontWeight: "900" }}>
            {model.right ? "✓" : "✕"}
          </Text>
        </View>
        <Text testID="card-verdict" style={{ color: tone.color, fontSize: FONT.lg, fontWeight: "800" }}>
          {model.verdict}
        </Text>
      </View>
      <Text>{model.answerLine}</Text>
      {model.pickedLine !== null && <Text style={{ color: palette.muted, fontSize: FONT.sm }}>{model.pickedLine}</Text>}

      <Text
        accessibilityRole="header"
        maxFontSizeMultiplier={DISPLAY_FONT_SCALE}
        style={{ marginTop: SPACE.xl, marginBottom: SPACE.sm, fontSize: FONT.display, fontWeight: "900", letterSpacing: -1.5 }}
      >
        {word.word}
      </Text>
      <Text style={{ fontSize: FONT.xl, fontWeight: "700", letterSpacing: -0.3 }}>{word.meaning}</Text>

      {word.examples.length > 0 && (
        <View style={{ marginTop: SPACE.xl }}>
          <Text accessibilityRole="header" style={{ marginBottom: SPACE.sm, color: palette.muted, fontSize: FONT.sm, fontWeight: "700" }}>
            {CARD_COPY.examples}
          </Text>
          <View style={{ gap: SPACE.sm }}>
            {word.examples.slice(0, 2).map((text, i) => (
              <View
                key={i}
                style={{
                  alignSelf: "flex-start",
                  maxWidth: "100%",
                  paddingVertical: SPACE.sm,
                  paddingHorizontal: SPACE.md,
                  borderRadius: RADIUS.md,
                  borderBottomLeftRadius: RADIUS.tail,
                  backgroundColor: palette.sunken,
                }}
              >
                <Text>{text}</Text>
              </View>
            ))}
          </View>
        </View>
      )}

      {word.origin !== undefined && (
        <View style={{ marginTop: SPACE.xl }}>
          <Text accessibilityRole="header" style={{ marginBottom: SPACE.sm, color: palette.muted, fontSize: FONT.sm, fontWeight: "700" }}>
            {CARD_COPY.origin}
          </Text>
          <Text>{word.origin}</Text>
        </View>
      )}
    </Screen>
  );
}
