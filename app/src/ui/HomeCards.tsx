import { Pressable, View } from "react-native";
import type { HomeModel, TodayWordCard as TodayWordCardModel } from "../quiz/homeModel";
import { Text } from "./Text";
import { WordRow } from "./WordRow";
import { FONT, RADIUS, SPACE, usePalette } from "./tokens";

const useCardLook = () => {
  const palette = usePalette();
  return { padding: SPACE.md, borderRadius: RADIUS.md, borderWidth: 1, borderColor: palette.line } as const;
};

/** 홈의 「오늘의 단어」. 카드 전체가 버튼이고 누르면 단어 상세를 연다. 글은 홈 모델이 만든다. */
export function TodayWordCard({ card, onPress }: { card: TodayWordCardModel; onPress: () => void }) {
  const palette = usePalette();
  const look = useCardLook();
  return (
    <Pressable
      testID="home-today-word"
      accessibilityRole="button"
      accessibilityLabel={card.label}
      accessibilityHint={card.hint}
      onPress={onPress}
      style={({ pressed }) => [look, { gap: SPACE.xs, backgroundColor: pressed ? palette.sunken : palette.surface }]}
    >
      <Text style={{ color: palette.accent, fontSize: FONT.sm, fontWeight: "700" }}>{card.title}</Text>
      <Text style={{ fontSize: FONT.xl, fontWeight: "900", letterSpacing: -0.5 }}>{card.word}</Text>
      <Text style={{ fontWeight: "600" }}>{card.meaning}</Text>
      {card.example !== null && <Text style={{ marginTop: SPACE.xs, color: palette.muted, fontSize: FONT.sm }}>{card.example}</Text>}
    </Pressable>
  );
}

/** 홈의 「내 기록」. 칸 넷을 두 줄로 놓는다(넷을 한 줄에 두면 「연속으로 푼 날」이 접힌다). 칸마다 숫자와 이름을 한 덩어리로 읽힌다. */
export function RecordCard({ record }: { record: NonNullable<HomeModel["record"]> }) {
  const palette = usePalette();
  const look = useCardLook();
  return (
    <View testID="home-record" style={[look, { gap: SPACE.sm, backgroundColor: palette.surface }]}>
      <Text accessibilityRole="header" style={{ color: palette.muted, fontSize: FONT.sm, fontWeight: "700" }}>
        {record.title}
      </Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", rowGap: SPACE.md }}>
        {record.cells.map((cell) => (
          <View key={cell.key} testID={`home-record-${cell.key}`} accessible accessibilityLabel={cell.label} style={{ width: "50%", paddingRight: SPACE.sm }}>
            <Text style={{ fontSize: FONT.lg, fontWeight: "800", fontVariant: ["tabular-nums"] }}>{cell.value}</Text>
            <Text style={{ color: palette.muted, fontSize: FONT.sm }}>{cell.name}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

/** 홈의 「최근 푼 단어」. 단어 줄은 단어장 · 결과와 같은 것(WordRow)이고, 누르면 그 단어의 상세를 연다. */
export function RecentWordsCard({ recent, onOpen }: { recent: NonNullable<HomeModel["recent"]>; onOpen: (wordId: string) => void }) {
  const palette = usePalette();
  return (
    <View testID="home-recent" style={{ gap: SPACE.sm }}>
      <Text accessibilityRole="header" style={{ color: palette.muted, fontSize: FONT.sm, fontWeight: "700" }}>
        {recent.title}
      </Text>
      {recent.words.map((w, i) => (
        <WordRow key={w.wordId} testID={`home-recent-${i}`} word={w.word} meaning={w.meaning} correct={w.correct} onPress={() => onOpen(w.wordId)} />
      ))}
    </View>
  );
}
