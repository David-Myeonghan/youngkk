import { useRef, useState } from "react";
import { Pressable, View, type HostInstance } from "react-native";
import type { Word } from "../../../quiz-core/types";
import { WEB_ORIGIN } from "../config";
import { openExternal } from "../native/links";
import { captureCard, shareCard } from "../native/share";
import { CARD_COPY } from "../quiz/questionModel";
import { wordCard } from "../quiz/shareCard";
import { WORD_COPY, sourceLinks, wordShare } from "../quiz/wordContentModel";
import { Button } from "./Button";
import { Row } from "./Row";
import { WordCard } from "./ShareCard";
import { Text } from "./Text";
import { DISPLAY_FONT_SCALE, FONT, RADIUS, SPACE, usePalette } from "./tokens";

/**
 * 단어 · 뜻 · 예문 · 유래 · 출처와 맨 끝의 「공유하기」. 판의 단어 카드와 단어 상세가 같이 쓴다.
 * 예문은 부르는 쪽이 고른다: 단어 카드는 웹 카드처럼 둘까지, 단어 상세는 전부.
 * 출처 줄은 기기 브라우저로 열고(출처가 없는 단어는 칸이 없다), 「공유하기」는 앱이 그린 단어 카드 그림과 「단어: 뜻」 글 · 웹 단어 페이지
 * 주소를 기기 공유 창으로 보낸다(결과 화면의 공유와 같은 길. 그림을 못 만들면 글과 주소만).
 * 공유는 사용 기록을 보내지 않는다(결과 화면의 공유만 보낸다).
 */
export function WordContent({ word, examples }: { word: Word; examples: readonly string[] }) {
  const palette = usePalette();
  const [sharing, setSharing] = useState(false);
  const cardRef = useRef<HostInstance>(null);
  const sources = sourceLinks(word);
  const onShare = () => {
    if (sharing) return;
    setSharing(true);
    void shareCard(captureCard(cardRef), wordShare(word, WEB_ORIGIN)).then(() => setSharing(false));
  };
  return (
    <>
      <Text
        testID="word-title"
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

      {sources.length > 0 && (
        <View style={{ marginTop: SPACE.xl }}>
          <Text accessibilityRole="header" style={{ marginBottom: SPACE.sm, color: palette.muted, fontSize: FONT.sm, fontWeight: "700" }}>
            {WORD_COPY.sources}
          </Text>
          <View style={{ borderRadius: RADIUS.md, borderWidth: 1, borderColor: palette.line, backgroundColor: palette.surface, overflow: "hidden" }}>
            {sources.map((source, i) => (
              <Pressable
                key={`${i}-${source.url}`}
                testID={`word-source-${i}`}
                accessibilityRole="link"
                accessibilityLabel={source.site}
                accessibilityHint={WORD_COPY.sourceHint}
                onPress={() => openExternal(source.url)}
                style={({ pressed }) => ({
                  borderTopWidth: i === 0 ? 0 : 1,
                  borderTopColor: palette.line,
                  backgroundColor: pressed ? palette.sunken : "transparent",
                })}
              >
                <Row>
                  <Text style={{ flex: 1, fontWeight: "600" }}>{source.site}</Text>
                  <Text accessibilityElementsHidden importantForAccessibility="no" style={{ color: palette.muted, fontSize: FONT.lg }}>
                    ›
                  </Text>
                </Row>
              </Pressable>
            ))}
          </View>
        </View>
      )}

      <View style={{ marginTop: SPACE.xl }}>
        <Button testID="word-share" kind="secondary" label={WORD_COPY.share} onPress={onShare} disabled={sharing} />
      </View>

      {/* 공유 그림. 화면 왼쪽 바깥에 그려 두고 찍기만 한다. 보이지도, 화면 읽기에 읽히지도, 눌리지도 않는다. */}
      <View
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{ position: "absolute", top: 0, right: "100%" }}
      >
        <WordCard ref={cardRef} card={wordCard(word, WEB_ORIGIN)} />
      </View>
    </>
  );
}
