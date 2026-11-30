import { Pressable, View, useWindowDimensions } from "react-native";
import { WEB_ORIGIN } from "../config";
import { openExternal } from "../native/links";
import { CONSENT_COPY } from "../quiz/homeModel";
import { SETTINGS_COPY, privacyUrl } from "../settings/model";
import { Button } from "./Button";
import { Text } from "./Text";
import { FONT, MAX_FONT_SCALE, RADIUS, SPACE, TAP, usePalette } from "./tokens";

/**
 * 홈 안에 놓이는 사용 기록 동의 카드. 창으로 띄우지 않고 퀴즈를 가리지 않는다.
 * 두 버튼은 같은 모양 · 같은 크기다. 어느 쪽을 골라도 같은 무게로 보여야 고른 것이 동의다.
 */
export function ConsentCard({ onAnswer }: { onAnswer: (value: "granted" | "denied") => void }) {
  const palette = usePalette();
  // 버튼 하나의 바라는 폭. 글자를 키운 만큼 넓힌다. 둘이 한 줄에 안 들어가면 위아래로 나뉘어 둘 다 한 줄 글 · 같은 크기로 남는다
  // (한 줄에 억지로 두면 「안 보내기」만 두 줄이 되어 버튼 높이가 달라진다).
  const buttonBasis = 140 * Math.min(useWindowDimensions().fontScale, MAX_FONT_SCALE);
  return (
    <View
      testID="consent-card"
      style={{ gap: SPACE.sm, padding: SPACE.md, borderRadius: RADIUS.md, borderWidth: 1, borderColor: palette.line, backgroundColor: palette.surface }}
    >
      <Text accessibilityRole="header" style={{ fontWeight: "700" }}>
        {CONSENT_COPY.question}
      </Text>
      <Text style={{ color: palette.muted, fontSize: FONT.sm }}>{CONSENT_COPY.detail}</Text>
      <Pressable
        testID="consent-privacy"
        accessibilityRole="link"
        accessibilityLabel={SETTINGS_COPY.privacy}
        onPress={() => openExternal(privacyUrl(WEB_ORIGIN))}
        style={{ alignSelf: "flex-start", minHeight: TAP.min, justifyContent: "center" }}
      >
        <Text style={{ color: palette.accent, fontSize: FONT.sm, fontWeight: "600", textDecorationLine: "underline" }}>{SETTINGS_COPY.privacy}</Text>
      </Pressable>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: SPACE.sm }}>
        <View style={{ flexGrow: 1, flexBasis: buttonBasis }}>
          <Button testID="consent-yes" kind="secondary" label={CONSENT_COPY.yes} onPress={() => onAnswer("granted")} />
        </View>
        <View style={{ flexGrow: 1, flexBasis: buttonBasis }}>
          <Button testID="consent-no" kind="secondary" label={CONSENT_COPY.no} onPress={() => onAnswer("denied")} />
        </View>
      </View>
    </View>
  );
}
