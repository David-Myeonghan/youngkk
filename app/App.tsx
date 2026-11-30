import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { match } from "ts-pattern";
import { WEB_ORIGIN } from "./src/config";
import { QuizSessionProvider } from "./src/navigation/QuizSession";
import { RootNavigator } from "./src/navigation/RootNavigator";
import { deviceStore } from "./src/native/storage";
import { deviceUsage } from "./src/native/usage";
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

// 사용 기록 동의 카드는 광고의 추적 허용 창이 끝난 뒤에 보인다. 광고 동의 흐름이 생기면 그 흐름이 이 값을 준다.
// 그 흐름이 없는 지금은 물을 창이 없으므로 끝난 것으로 본다.
const TRACKING_PROMPT_SETTLED = true;

export default function App() {
  // 새 단어는 첫 화면을 그린 뒤 뒤에서 받아 보관만 한다(다음 실행부터 쓴다). 실패는 조용히 지나간다.
  useEffect(() => {
    void refreshWords({ fetchFn: fetch, url: wordsUrlFor(WEB_ORIGIN), store: deviceStore, bundledCount: bundledWords.length });
  }, []);

  return (
    <SafeAreaProvider>
      <StatusBar style="auto" />
      <UsageProvider usage={deviceUsage} trackingPromptSettled={TRACKING_PROMPT_SETTLED}>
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
