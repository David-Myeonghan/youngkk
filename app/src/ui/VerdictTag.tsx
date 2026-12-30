import { View, useWindowDimensions } from "react-native";
import { CheckMark, CrossMark } from "./Marks";
import { Text } from "./Text";
import { FONT, MAX_FONT_SCALE, SPACE, usePalette } from "./tokens";

/**
 * 맞음 · 틀림 표시와 그 글(「정답」 · 「내 답」 · 「맞힘」 · 「틀림」)을 한 줄로. 보기(ChoiceButton)와 단어 줄(WordRow)이 같이 쓴다.
 * 표시는 옆 글과 함께 기기 글자 크기를 따라 커지고(상한 MAX_FONT_SCALE), 색은 맞음 correct · 틀림 wrong 이다.
 * 화면 읽기 글은 부르는 쪽의 라벨이 맡는다.
 */
export function VerdictTag({ correct, text }: { correct: boolean; text: string }) {
  const palette = usePalette();
  const scale = Math.min(useWindowDimensions().fontScale, MAX_FONT_SCALE);
  const color = correct ? palette.correct : palette.wrong;
  const mark = { color, size: 12 * scale, weight: 2 * scale };
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: SPACE.xs }}>
      {correct ? <CheckMark {...mark} /> : <CrossMark {...mark} />}
      <Text style={{ color, fontSize: FONT.sm, fontWeight: "800" }}>{text}</Text>
    </View>
  );
}
