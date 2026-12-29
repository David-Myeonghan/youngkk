import { Pressable, Switch, View } from "react-native";
import pkg from "../../package.json";
import { PRIVACY_CONTACT } from "../../../tools/privacy/contact";
import { WEB_ORIGIN } from "../config";
import { devToolsOn } from "../devTools";
import { DevToolsSection } from "../devTools/DevToolsSection";
import { openExternal } from "../native/links";
import { nativeNotify } from "../nativeNotify";
import { useQuizSession } from "../navigation/QuizSession";
import type { StackScreenProps } from "../navigation/types";
import { ReminderControl } from "../reminder/ReminderControl";
import { useReminder } from "../reminder/useReminder";
import { SETTINGS_COPY, mailtoUrl, privacyUrl } from "../settings/model";
import { ChevronMark } from "../ui/Marks";
import { Row } from "../ui/Row";
import { Screen } from "../ui/Screen";
import { Text } from "../ui/Text";
import { RADIUS, SPACE, usePalette } from "../ui/tokens";
import { useUsage } from "../usage/UsageContext";

export function SettingsScreen({ navigation }: StackScreenProps<"Settings">) {
  const palette = usePalette();
  const usage = useUsage();
  const session = useQuizSession();
  const reminder = useReminder(nativeNotify);
  const divider = <View style={{ height: 1, marginLeft: SPACE.md, backgroundColor: palette.line }} />;
  return (
    <Screen topBar={{ kind: "back", title: SETTINGS_COPY.title, onBack: () => navigation.goBack() }}>
      <View style={{ borderRadius: RADIUS.md, borderWidth: 1, borderColor: palette.line, backgroundColor: palette.surface, overflow: "hidden" }}>
        <Pressable
          testID="settings-privacy"
          accessibilityRole="link"
          accessibilityLabel={SETTINGS_COPY.privacy}
          onPress={() => openExternal(privacyUrl(WEB_ORIGIN))}
          style={({ pressed }) => ({ backgroundColor: pressed ? palette.sunken : "transparent" })}
        >
          <Row>
            <Text style={{ flex: 1, fontWeight: "600" }}>{SETTINGS_COPY.privacy}</Text>
            <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              <ChevronMark color={palette.muted} direction="right" size={14} weight={2} />
            </View>
          </Row>
        </Pressable>
        {divider}
        <Row>
          <Text style={{ fontWeight: "600" }}>{SETTINGS_COPY.contact}</Text>
          {/* 누르면 메일 앱, 길게 누르면 글을 골라 옮길 수 있다. 메일 앱이 없어도 주소는 여기 남는다. */}
          <Text
            testID="settings-contact"
            selectable
            accessibilityRole="link"
            accessibilityLabel={`${SETTINGS_COPY.contact}, ${PRIVACY_CONTACT}`}
            accessibilityHint={SETTINGS_COPY.contactHint}
            onPress={() => openExternal(mailtoUrl(PRIVACY_CONTACT))}
            style={{ flex: 1, minWidth: 160, paddingVertical: SPACE.md, color: palette.accent, fontWeight: "600", textAlign: "right" }}
          >
            {PRIVACY_CONTACT}
          </Text>
        </Row>
        {divider}
        <Row>
          <Text style={{ flex: 1, fontWeight: "600" }}>{SETTINGS_COPY.usage}</Text>
          {/* 켜면 홈의 카드에서 「보내기」를 고른 것과 같고, 끄면 「안 보내기」와 같다(쌓인 것과 익명 번호를 지운다). */}
          <Switch
            testID="settings-usage-switch"
            accessibilityLabel={SETTINGS_COPY.usage}
            value={usage.consent === "granted"}
            onValueChange={(on) => usage.setConsent(on ? "granted" : "denied")}
            trackColor={{ true: palette.accent }}
          />
        </Row>
        {/* 월요일 알림. 처음 상태를 못 읽으면 줄째 없다. */}
        {reminder.view.kind !== "hidden" && (
          <>
            {divider}
            <ReminderControl id="settings" reminder={reminder} />
          </>
        )}
        {divider}
        <Row>
          <Text style={{ flex: 1, fontWeight: "600" }}>{SETTINGS_COPY.version}</Text>
          <Text testID="settings-version" style={{ color: palette.muted, fontVariant: ["tabular-nums"] }}>
            {pkg.version}
          </Text>
        </Row>
      </View>
      {devToolsOn && <DevToolsSection store={session.store} />}
    </Screen>
  );
}
