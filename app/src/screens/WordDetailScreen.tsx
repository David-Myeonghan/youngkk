import { useEffect } from "react";
import { View } from "react-native";
import type { StackScreenProps } from "../navigation/types";
import { useQuizSession } from "../navigation/QuizSession";
import { Screen } from "../ui/Screen";
import { WordContent, useWordShare } from "../ui/WordContent";

/** 단어장 · 결과에서 누른 단어, 홈의 오늘의 단어 · 최근 푼 단어. 예문은 전부 보인다(판의 단어 카드는 둘까지). */
export function WordDetailScreen({ navigation, route }: StackScreenProps<"WordDetail">) {
  const { words } = useQuizSession();
  const word = words.find((w) => w.id === route.params.wordId);
  const share = useWordShare(word);

  // 줄은 지금 목록의 단어로만 만들고 목록은 켜는 동안 바뀌지 않아서 없을 수 없다. 그래도 없으면 빈 화면 대신 돌아간다.
  useEffect(() => {
    if (word === undefined) navigation.goBack();
  }, [word, navigation]);

  if (word === undefined) return null;
  // 공유 카드는 스크롤 밖, 화면의 맨 바깥 View 에 그린다(Offscreen).
  return (
    <View style={{ flex: 1 }}>
      <Screen topBar={{ kind: "back", title: null, onBack: () => navigation.goBack() }}>
        <WordContent word={word} examples={word.examples} share={share} />
      </Screen>
      {share.card}
    </View>
  );
}
