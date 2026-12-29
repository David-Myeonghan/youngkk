import type { ReactNode } from "react";
import { Pressable, View } from "react-native";
import { markOf } from "../quiz/resultModel";
import { CheckMark, CrossMark } from "./Marks";
import { Text } from "./Text";
import { FONT, RADIUS, SPACE, TAP, usePalette } from "./tokens";

export interface WordRowProps {
  word: string;
  meaning: string;
  /** 마지막(결과 화면에서는 이번 판) 결과. 표시는 색과 글 둘 다로 보인다. */
  correct: boolean;
  onPress: () => void;
  testID: string;
  /** 줄 오른쪽 끝에 따로 누르는 것(단어장의 별). */
  accessory?: ReactNode;
}

/** 단어 한 줄: 단어 · 뜻 · 맞힘/틀림. 누르면 단어를 연다. 결과의 이번 판 목록, 단어장, 홈의 최근 푼 단어가 같이 쓴다. */
export function WordRow({ word, meaning, correct, onPress, testID, accessory }: WordRowProps) {
  const palette = usePalette();
  const { mark, label } = markOf(word, correct);
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        borderRadius: RADIUS.md,
        backgroundColor: palette.surface,
        borderWidth: 1,
        borderColor: palette.line,
        overflow: "hidden",
      }}
    >
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityHint="단어 카드를 열어요"
        onPress={onPress}
        style={({ pressed }) => ({
          flex: 1,
          minHeight: TAP.min,
          flexDirection: "row",
          alignItems: "center",
          gap: SPACE.md,
          paddingVertical: SPACE.sm,
          paddingLeft: SPACE.md,
          paddingRight: accessory === undefined ? SPACE.md : 0,
          backgroundColor: pressed ? palette.sunken : "transparent",
        })}
      >
        <View style={{ flex: 1 }}>
          <Text style={{ fontWeight: "800" }}>{word}</Text>
          <Text style={{ color: palette.muted, fontSize: FONT.sm }}>{meaning}</Text>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: SPACE.xs }}>
          {correct ? <CheckMark color={palette.correct} size={12} weight={2} /> : <CrossMark color={palette.wrong} size={12} weight={2} />}
          <Text style={{ color: correct ? palette.correct : palette.wrong, fontSize: FONT.sm, fontWeight: "800" }}>{mark}</Text>
        </View>
      </Pressable>
      {accessory}
    </View>
  );
}
