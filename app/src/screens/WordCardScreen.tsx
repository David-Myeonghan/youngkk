import { useEffect } from "react";
import { View } from "react-native";
import { match } from "ts-pattern";
import { goHome } from "../navigation/actions";
import type { StackScreenProps } from "../navigation/types";
import { useQuizSession } from "../navigation/QuizSession";
import { cardModel } from "../quiz/questionModel";
import { questionFor } from "../quiz/roundFlow";
import { Button } from "../ui/Button";
import { CheckMark, CrossMark } from "../ui/Marks";
import { Screen } from "../ui/Screen";
import { Text } from "../ui/Text";
import { WordContent, useWordShare } from "../ui/WordContent";
import { FONT, RADIUS, SPACE, usePalette } from "../ui/tokens";

export function WordCardScreen({ navigation, route }: StackScreenProps<"WordCard">) {
  const { index } = route.params;
  const session = useQuizSession();
  const palette = usePalette();
  const { progress, words } = session;
  const record = progress?.answers[index];
  const question = progress === null ? null : questionFor(progress, words, index);
  const word = record === undefined ? undefined : words.find((w) => w.id === record.wordId);
  const share = useWordShare(word);

  const broken = progress === null || record === undefined || question === null || word === undefined;
  useEffect(() => {
    if (!broken) return;
    if (progress !== null) session.abandon();
    goHome(navigation);
  }, [broken, progress, session, navigation]);

  if (broken) return null;
  const model = cardModel(question, record, index, progress.wordIds.length);
  const tone = model.right ? { color: palette.correct, soft: palette.correctSoft } : { color: palette.wrong, soft: palette.wrongSoft };

  const next = () =>
    match(model.next)
      .with({ to: "Question" }, ({ index: nextIndex }) => navigation.replace("Question", { index: nextIndex }))
      .with({ to: "Result" }, () => navigation.replace("Result"))
      .exhaustive();

  // 공유 카드는 스크롤 밖, 화면의 맨 바깥 View 에 그린다(Offscreen).
  return (
    <View style={{ flex: 1 }}>
      <Screen
        topBar={{ kind: "round", title: model.position.text, titleLabel: model.position.label, onClose: () => goHome(navigation) }}
        footer={<Button testID="card-next" label={model.next.label} onPress={next} />}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: SPACE.sm, marginBottom: SPACE.xs }}>
          <View
            style={{ width: 32, height: 32, borderRadius: RADIUS.pill, alignItems: "center", justifyContent: "center", backgroundColor: tone.soft }}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          >
            {model.right ? <CheckMark color={tone.color} size={16} weight={3} /> : <CrossMark color={tone.color} size={16} weight={3} />}
          </View>
          <Text testID="card-verdict" style={{ color: tone.color, fontSize: FONT.lg, fontWeight: "800" }}>
            {model.verdict}
          </Text>
        </View>
        <Text>{model.answerLine}</Text>
        {model.pickedLine !== null && <Text style={{ color: palette.muted, fontSize: FONT.sm }}>{model.pickedLine}</Text>}

        <WordContent word={word} examples={word.examples.slice(0, 2)} share={share} />
      </Screen>
      {share.card}
    </View>
  );
}
