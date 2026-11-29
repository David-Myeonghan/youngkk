import { View } from "react-native";
import type { Word } from "../../../quiz-core/types";
import { CARD_COPY } from "../quiz/questionModel";
import { Text } from "./Text";
import { DISPLAY_FONT_SCALE, FONT, RADIUS, SPACE, usePalette } from "./tokens";

/**
 * 단어 · 뜻 · 예문 · 유래. 판의 단어 카드와 단어 상세가 같이 쓴다.
 * 예문은 부르는 쪽이 고른다: 단어 카드는 웹 카드처럼 둘까지, 단어 상세는 전부.
 */
export function WordContent({ word, examples }: { word: Word; examples: readonly string[] }) {
  const palette = usePalette();
  return (
    <>
      <Text
        accessibilityRole="header"
        maxFontSizeMultiplier={DISPLAY_FONT_SCALE}
        style={{ marginTop: SPACE.xl, marginBottom: SPACE.sm, fontSize: FONT.display, fontWeight: "900", letterSpacing: -1.5 }}
      >
        {word.word}
      </Text>
      <Text style={{ fontSize: FONT.xl, fontWeight: "700", letterSpacing: -0.3 }}>{word.meaning}</Text>

      {examples.length > 0 && (
        <View style={{ marginTop: SPACE.xl }}>
          <Text accessibilityRole="header" style={{ marginBottom: SPACE.sm, color: palette.muted, fontSize: FONT.sm, fontWeight: "700" }}>
            {CARD_COPY.examples}
          </Text>
          <View style={{ gap: SPACE.sm }}>
            {examples.map((text, i) => (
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
    </>
  );
}
