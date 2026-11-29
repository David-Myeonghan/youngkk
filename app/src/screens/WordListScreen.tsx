import { useFocusEffect } from "@react-navigation/native";
import { useCallback, useState } from "react";
import { Pressable, View } from "react-native";
import { match } from "ts-pattern";
import { loadHistory, toggleFavorite } from "../history/history";
import { useRoundStarter } from "../navigation/actions";
import type { TabScreenProps } from "../navigation/types";
import { useQuizSession } from "../navigation/QuizSession";
import { HOME_COPY } from "../quiz/homeModel";
import { beginReview, beginRound } from "../quiz/roundFlow";
import { Button } from "../ui/Button";
import { Screen } from "../ui/Screen";
import { SegmentedControl } from "../ui/SegmentedControl";
import { Text } from "../ui/Text";
import { FONT, SPACE, TAP, usePalette } from "../ui/tokens";
import { WordRow } from "../ui/WordRow";
import { FILTERS, WORDBOOK_COPY, emptyReason, reviewIds, wordbookRows, type WordFilter } from "../wordbook/model";

function Star({ wordId, on, onPress }: { wordId: string; on: boolean; onPress: () => void }) {
  const palette = usePalette();
  return (
    <Pressable
      testID={`word-star-${wordId}`}
      accessibilityRole="button"
      accessibilityLabel={WORDBOOK_COPY.favorite}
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
  const review = reviewIds(rows, filter);

  const footer = match(empty)
    .with("none-yet", () => <Button testID="wordbook-start" label={HOME_COPY.start} onPress={() => start(() => beginRound(store, words, Date.now()))} />)
    .with("no-match", null, () =>
      review === null ? undefined : (
        <Button testID="wordbook-review" label={WORDBOOK_COPY.review} onPress={() => start(() => beginReview(store, review, Date.now()))} />
      ),
    )
    .exhaustive();

  return (
    <Screen footer={footer}>
      <Text accessibilityRole="header" style={{ fontSize: FONT.xl, fontWeight: "900", letterSpacing: -0.5, marginBottom: SPACE.md }}>
        {WORDBOOK_COPY.title}
      </Text>
      <SegmentedControl options={FILTERS} value={filter} onChange={setFilter} testIDPrefix="filter" />

      {match(empty)
        .with("none-yet", () => <Empty text={WORDBOOK_COPY.noneYet} />)
        .with("no-match", () => <Empty text={WORDBOOK_COPY.noMatch} />)
        .with(null, () => (
          <View style={{ marginTop: SPACE.lg, gap: SPACE.sm }}>
            {rows.map((row) => (
              <WordRow
                key={row.id}
                testID={`word-row-${row.id}`}
                word={row.word}
                meaning={row.meaning}
                correct={row.last === "correct"}
                onPress={() => navigation.navigate("WordDetail", { wordId: row.id })}
                accessory={<Star wordId={row.id} on={row.favorite} onPress={() => setHistory(toggleFavorite(store, row.id))} />}
              />
            ))}
          </View>
        ))
        .exhaustive()}
    </Screen>
  );
}
