import { Text as RNText, type TextProps } from "react-native";
import { FONT, MAX_FONT_SCALE, usePalette } from "./tokens";

/**
 * 앱의 모든 글. 글자 크기 설정의 상한과 한글 낱말 단위 줄바꿈(웹의 word-break: keep-all)을 한 곳에서 건다.
 * 색을 주지 않으면 본문 색이다.
 */
export function Text({ style, maxFontSizeMultiplier = MAX_FONT_SCALE, ...rest }: TextProps) {
  const palette = usePalette();
  return (
    <RNText
      maxFontSizeMultiplier={maxFontSizeMultiplier}
      lineBreakStrategyIOS="hangul-word"
      style={[{ color: palette.text, fontSize: FONT.md }, style]}
      {...rest}
    />
  );
}
