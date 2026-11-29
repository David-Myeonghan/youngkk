import { View } from "react-native";
import { Button } from "./ui/Button";
import { Text } from "./ui/Text";
import { FONT, SPACE, usePalette } from "./ui/tokens";

const RETRY = "다시";

/**
 * 웹 페이지를 열지 못했을 때 그 자리에 그리는 안내: 제목, 한 줄 설명, 「다시」.
 * 무엇이 실패했는지에 따라 글은 부르는 화면이 정한다. 빈 웹뷰를 남기지 않으려는 것이다.
 */
export function Offline({ title, body, onRetry }: { title: string; body: string; onRetry: () => void }) {
  const palette = usePalette();
  return (
    <View
      testID="offline-notice"
      accessibilityRole="alert"
      style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: SPACE.lg, gap: SPACE.sm, backgroundColor: palette.background }}
    >
      <Text accessibilityRole="header" style={{ fontSize: FONT.xl, fontWeight: "800", textAlign: "center" }}>
        {title}
      </Text>
      <Text style={{ color: palette.muted, textAlign: "center" }}>{body}</Text>
      <View style={{ marginTop: SPACE.md, minWidth: 160 }}>
        <Button testID="offline-retry" label={RETRY} accessibilityHint="이 화면을 다시 불러와요" onPress={onRetry} />
      </View>
    </View>
  );
}
