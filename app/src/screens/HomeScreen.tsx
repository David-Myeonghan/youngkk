import { useIsFocused } from "@react-navigation/native";
import { useEffect } from "react";
import { View } from "react-native";
import { match } from "ts-pattern";
import { localDate } from "../../../quiz-state/today";
import { loadHistory } from "../history/history";
import { useRoundStarter } from "../navigation/actions";
import type { TabScreenProps } from "../navigation/types";
import { useQuizSession } from "../navigation/QuizSession";
import { markHomeShown } from "../nativeAds";
import { HOME_COPY, NOTICE, homeModel, showConsentCard } from "../quiz/homeModel";
import { beginReview, beginRound, checkResume, roundState } from "../quiz/roundFlow";
import { SETTINGS_COPY } from "../settings/model";
import { Bubble } from "../ui/Bubble";
import { Button } from "../ui/Button";
import { ConsentCard } from "../ui/ConsentCard";
import { RecentWordsCard, RecordCard, TodayWordCard } from "../ui/HomeCards";
import { GearMark } from "../ui/Marks";
import { BarButton, Screen } from "../ui/Screen";
import { Text } from "../ui/Text";
import { DISPLAY_FONT_SCALE, FONT, SPACE, usePalette } from "../ui/tokens";
import { useUsage } from "../usage/UsageContext";
import { currentRoundChoice } from "../flags/roundChoice";
import { trackRoundStart } from "../usage/roundStart";

export function HomeScreen({ navigation }: TabScreenProps<"Home">) {
  const session = useQuizSession();
  const usage = useUsage();
  const palette = usePalette();
  // 판을 끝내고 돌아오면 기록 카드가 바뀌어야 하므로, 화면에 다시 올 때마다 저장소에서 읽는다.
  // 오늘 날짜도 그때 다시 잰다: 자정을 넘겨 켜 둔 앱이 홈에 돌아오면 오늘의 단어 · 연속으로 푼 날이 새 날짜를 따른다.
  useIsFocused();
  // 광고 쪽 순서(동의 정보 → 추적 허용 창 → 초기화)는 홈이 처음 그려진 뒤에 시작한다. 추적 창이 홈 위에 뜨게.
  useEffect(markHomeShown, []);
  const model = homeModel({
    words: session.words,
    round: roundState(session.store, session.progress),
    history: loadHistory(session.store),
    notice: session.notice,
    today: localDate(new Date()),
  });
  const { todayWord, recent, record } = model;

  // 두 번 눌러도 판은 하나만 만든다. 홈에 다시 오면 풀린다.
  const { once, start: startRound } = useRoundStarter();
  const { review } = model;
  const start = () => startRound(() => beginRound(session.store, session.words, Date.now(), currentRoundChoice(session.store)));

  // 「이어 풀기」 · 「결과 보기」: 홈을 띄운 뒤 시간이 지났을 수 있어서 누르는 순간 저장소에서 다시 본다.
  const goOn = () =>
    match(checkResume(session.store, session.words, Date.now()))
      .with({ kind: "resume" }, ({ progress }) =>
        once(() => {
          trackRoundStart(usage, progress, session.words, true);
          session.setProgress(progress);
          session.setNotice(null);
          navigation.navigate("Question", { index: progress.answers.length });
        }),
      )
      .with({ kind: "result" }, ({ progress }) =>
        once(() => {
          session.setProgress(progress);
          session.setNotice(null);
          navigation.navigate("Result");
        }),
      )
      .with({ kind: "none" }, () => {
        session.setProgress(null);
        session.setNotice(NOTICE.expired);
      })
      .with({ kind: "words-changed" }, () => {
        session.setProgress(null);
        session.setNotice(NOTICE.wordsChanged);
      })
      .exhaustive();

  return (
    <Screen
      corner={
        <BarButton testID="home-settings" label={SETTINGS_COPY.title} onPress={() => navigation.navigate("Settings")}>
          <GearMark color={palette.muted} hole={palette.background} />
        </BarButton>
      }
      footer={
        <>
          <Button
            testID="home-start"
            label={model.primary.label}
            onPress={match(model.primary.kind)
              .with("start", () => start)
              .with("resume", "result", () => goOn)
              .exhaustive()}
          />
          {model.restart && <Button testID="home-restart" kind="secondary" label={HOME_COPY.restart} onPress={start} />}
          {review !== null && (
            <Button
              testID="home-review"
              kind="secondary"
              label={review.label}
              onPress={() => startRound(() => beginReview(session.store, review.wordIds, Date.now(), currentRoundChoice(session.store)))}
            />
          )}
        </>
      }
    >
      <View style={{ gap: SPACE.md }}>
        <Bubble kind="brand">
          <Text
            accessibilityRole="header"
            maxFontSizeMultiplier={DISPLAY_FONT_SCALE}
            style={{ color: palette.onAccent, fontSize: FONT.display, fontWeight: "900", letterSpacing: -1.5 }}
          >
            {HOME_COPY.title}
          </Text>
        </Bubble>
        <Bubble kind="reply">
          <Text style={{ fontSize: FONT.lg, fontWeight: "700" }}>{HOME_COPY.reply}</Text>
        </Bubble>
      </View>
      {/* 동의 카드는 한 번만 묻는 것이라 두 카드보다 위에 둔다. 작은 화면 · 큰 글자에서도 스크롤 없이 보이게. */}
      {showConsentCard(usage.consent, usage.trackingPromptSettled) && (
        <View style={{ marginTop: SPACE.lg }}>
          <ConsentCard onAnswer={usage.setConsent} />
        </View>
      )}
      {todayWord !== null && (
        <View style={{ marginTop: SPACE.lg }}>
          <TodayWordCard card={todayWord} onPress={() => navigation.navigate("WordDetail", { wordId: todayWord.wordId })} />
        </View>
      )}
      {recent !== null && (
        <View style={{ marginTop: SPACE.lg }}>
          <RecentWordsCard recent={recent} onOpen={(wordId) => navigation.navigate("WordDetail", { wordId })} />
        </View>
      )}
      {record !== null && (
        <View style={{ marginTop: SPACE.lg }}>
          <RecordCard record={record} />
        </View>
      )}
      {model.notice !== null && (
        <Text testID="home-notice" accessibilityLiveRegion="polite" style={{ marginTop: SPACE.lg, fontWeight: "600" }}>
          {model.notice}
        </Text>
      )}
      {/* 내용이 짧으면 빈 칸이 늘어나 버튼 자리 위를 채운다. 길면(작은 화면 · 큰 글자) 내용이 스크롤된다(Screen). */}
      <View style={{ flex: 1 }} />
    </Screen>
  );
}
