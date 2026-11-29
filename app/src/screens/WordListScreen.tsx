import { useFocusEffect } from "@react-navigation/native";
import { useCallback, useState } from "react";
import { FlatList, Pressable, View } from "react-native";
import { match } from "ts-pattern";
import { loadHistory, toggleFavorite } from "../history/history";
import { useRoundStarter } from "../navigation/actions";
import type { TabScreenProps } from "../navigation/types";
import { useQuizSession } from "../navigation/QuizSession";
import { HOME_COPY } from "../quiz/homeModel";
import { reviewEntry } from "../quiz/review";
import { beginReview, beginRound } from "../quiz/roundFlow";
import { Button } from "../ui/Button";
import { Screen } from "../ui/Screen";
import { SegmentedControl } from "../ui/SegmentedControl";
import { Text } from "../ui/Text";
import { FONT, SPACE, TAP, usePalette } from "../ui/tokens";
import { WordRow } from "../ui/WordRow";
import { FILTERS, WORDBOOK_COPY, emptyReason, wordbookRows, type WordFilter, type WordbookRow } from "../wordbook/model";

function Star({ wordId, word, on, onPress }: { wordId: string; word: string; on: boolean; onPress: () => void }) {
  const palette = usePalette();
  return (
    <Pressable
      testID={`word-star-${wordId}`}
      accessibilityRole="button"
      // 별은 줄마다 있어서, 화면 읽기에서 어느 단어의 별인지 알 수 있게 단어를 붙인다
      accessibilityLabel={`${word} ${WORDBOOK_COPY.favorite}`}
      accessibilityState={{ selected: on }}
      onPress={onPress}
      style={({ pressed }) => ({ width: TAP.min + SPACE.sm, alignSelf: "stretch", minHeight: TAP.min, alignItems: "center", justifyContent: "center", backgroundColor: pressed ? palette.sunken : "transparent" })}
    >
      <Text style={{ fontSize: 22, color: on ? palette.accent : palette.muted }}>{on ? "★" : "☆"}</Text>
    </Pressable>
  );
}

function Empty({ text }: { text: string }) {
  const palette = usePalette();
  return (
    <View style={{ flex: 1, justifyContent: "center", paddingVertical: SPACE.xl }}>
      <Text testID="wordbook-empty" accessibilityLiveRegion="polite" style={{ color: palette.muted, fontSize: FONT.lg, fontWeight: "700", textAlign: "center" }}>
        {text}
      </Text>
    </View>
  );
}

const keyOf = (row: WordbookRow) => row.id;
const Gap = () => <View style={{ height: SPACE.sm }} />;

export function WordListScreen({ navigation }: TabScreenProps<"WordList">) {
  const { store, words } = useQuizSession();
  const [filter, setFilter] = useState<WordFilter>("all");
  // 판을 풀고 돌아오면 줄이 늘어 있어야 하므로 탭에 올 때마다 저장소에서 다시 읽는다.
  const [history, setHistory] = useState(() => loadHistory(store));
  useFocusEffect(
    useCallback(() => {
      setHistory(loadHistory(store));
    }, [store]),
  );
  const { start } = useRoundStarter();

  const all = wordbookRows(words, history, "all");
  const rows = wordbookRows(words, history, filter);
  const empty = emptyReason(all, filter);
  // 「다시 풀기」는 「틀린 것」에서만, 홈 · 결과의 「틀린 단어 다시 풀기」와 같은 단어로 판을 만든다
  const review = filter === "wrong" ? reviewEntry(history, words) : null;

  const footer = match(empty)
    .with("none-yet", () => <Button testID="wordbook-start" label={HOME_COPY.start} onPress={() => start(() => beginRound(store, words, Date.now()))} />)
    .with("no-match", null, () =>
      review === null ? undefined : (
        <Button testID="wordbook-review" label={WORDBOOK_COPY.review} onPress={() => start(() => beginReview(store, review.wordIds, Date.now()))} />
      ),
    )
    .exhaustive();

  const header = (
    <View style={{ marginBottom: SPACE.lg }}>
      <Text accessibilityRole="header" style={{ fontSize: FONT.xl, fontWeight: "900", letterSpacing: -0.5, marginBottom: SPACE.md }}>
        {WORDBOOK_COPY.title}
      </Text>
      <SegmentedControl options={FILTERS} value={filter} onChange={setFilter} testIDPrefix="filter" />
    </View>
  );

  return (
    <Screen
      footer={footer}
      list={(contentContainerStyle) => (
        <FlatList
          style={{ flex: 1 }}
          contentContainerStyle={contentContainerStyle}
          data={rows}
          keyExtractor={keyOf}
          ListHeaderComponent={header}
          ListEmptyComponent={match(empty)
            .with("none-yet", () => <Empty text={WORDBOOK_COPY.noneYet} />)
            .with("no-match", () => <Empty text={WORDBOOK_COPY.noMatch} />)
            // 줄이 있으면 빈 화면은 그려지지 않는다
            .with(null, () => undefined)
            .exhaustive()}
          ItemSeparatorComponent={Gap}
          renderItem={({ item: row }) => (
            <WordRow
              testID={`word-row-${row.id}`}
              word={row.word}
              meaning={row.meaning}
              correct={row.last === "correct"}
              onPress={() => navigation.navigate("WordDetail", { wordId: row.id })}
              accessory={<Star wordId={row.id} word={row.word} on={row.favorite} onPress={() => setHistory(toggleFavorite(store, row.id))} />}
            />
          )}
        />
      )}
    />
  );
}
