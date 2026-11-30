import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { match } from "ts-pattern";
import { WEB_ORIGIN } from "./src/config";
import { QuizSessionProvider } from "./src/navigation/QuizSession";
import { RootNavigator } from "./src/navigation/RootNavigator";
import { deviceStore } from "./src/native/storage";
import { deviceUsage } from "./src/native/usage";
import { adsLaunch } from "./src/nativeAds";
import { NOTICE } from "./src/quiz/homeModel";
import { checkResume } from "./src/quiz/roundFlow";
import { bundledWords } from "./src/words/bundled";
import { UsageProvider } from "./src/usage/UsageContext";
import { refreshWords } from "./src/words/refresh";
import { currentWords, wordsUrlFor } from "./src/words/source";

// 첫 화면은 기기에 있는 것만으로 바로 그린다: 보관한 단어(없거나 깨졌으면 꾸러미)와 저장된 판.
// 이번 실행 동안 단어 목록은 바뀌지 않는다. 판을 이어 풀 수 있는지도 이 목록으로 한 번 본다.
const words = currentWords(deviceStore, bundledWords);
const startup = checkResume(deviceStore, words, Date.now());

export default function App() {
  // 사용 기록 동의 카드는 추적 허용 창에 답한 뒤(또는 물을 수 없다고 정해진 뒤)에만 보인다. 카드가 창보다 먼저 보이면
  // 추적 창 앞의 사전 안내처럼 읽히고, 창 밑에 깔리면 두 가지를 한꺼번에 묻게 된다.
  const [trackingPromptSettled, setTrackingPromptSettled] = useState(false);
  useEffect(() => {
    void adsLaunch.trackingAnswered().then(() => setTrackingPromptSettled(true));
  }, []);

  // 새 단어는 첫 화면을 그린 뒤 뒤에서 받아 보관만 한다(다음 실행부터 쓴다). 실패는 조용히 지나간다.
  useEffect(() => {
    void refreshWords({ fetchFn: fetch, url: wordsUrlFor(WEB_ORIGIN), store: deviceStore, bundledCount: bundledWords.length });
  }, []);

  return (
    <SafeAreaProvider>
      <StatusBar style="auto" />
      <UsageProvider usage={deviceUsage} trackingPromptSettled={trackingPromptSettled}>
        <QuizSessionProvider
          store={deviceStore}
          words={words}
          progress={match(startup)
            .with({ kind: "resume" }, { kind: "result" }, ({ progress }) => progress)
            .otherwise(() => null)}
          notice={match(startup)
            .with({ kind: "words-changed" }, () => NOTICE.wordsChanged)
            .otherwise(() => null)}
        >
          <RootNavigator />
        </QuizSessionProvider>
      </UsageProvider>
    </SafeAreaProvider>
  );
}
