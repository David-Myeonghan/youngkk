import { useCallback, useEffect, useRef, useState, type ComponentRef } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import type { ShouldStartLoadRequest } from "react-native-webview/lib/WebViewTypes";
import { match } from "ts-pattern";
import { WEB_ORIGIN } from "../config";
import { openExternal } from "../native/links";
import { appHost } from "../nativeHost";
import type { StackScreenProps } from "../navigation/types";
import { Offline } from "../Offline";
import { recoveryFor, type WebViewDeath } from "../recovery";
import { receiveScript } from "../reply";
import { decideStoryNavigation, storyUrl } from "../story/gate";
import { FIRST_LOAD, nextPhase, STORY_LOAD_TIMEOUT_MS, storyNotice, type StoryEvent, type StoryPhase } from "../story/model";
import { Screen } from "../ui/Screen";
import { usePalette } from "../ui/tokens";

/**
 * 「단어 이야기」: 웹이 서버에서 그린 단어 페이지(`/w/<아이디>`)를 앱이 그린 머리줄(단어 · 뒤로) 아래 웹뷰로 보인다.
 * 앱 안의 유일한 웹뷰다. 처음 뜨는 동안은 진행 표시, 실패하면 그 자리에 안내와 「다시」를 그려 빈 화면을 남기지 않는다.
 */
export function WordStoryScreen({ navigation, route }: StackScreenProps<"WordStory">) {
  const { wordId, word } = route.params;
  const palette = usePalette();
  const webView = useRef<ComponentRef<typeof WebView>>(null);
  const closing = useRef(false);
  const [phase, setPhase] = useState<StoryPhase>(FIRST_LOAD);
  // 다시 시도 · 안드로이드 렌더 프로세스가 죽었을 때 웹뷰를 새로 만든다(key).
  const [attempt, setAttempt] = useState(0);

  const report = useCallback((event: StoryEvent) => setPhase((current) => nextPhase(current, event)), []);
  const loading = phase.kind === "loading";
  // 받기 제한은 웹뷰가 요청을 보내기 시작한 뒤부터 센다(엔진이 뜨는 시간은 빼고). 이유는 story/model.ts 의 StoryPhase.
  const waiting = loading && phase.requested;

  useEffect(() => {
    if (!waiting) return undefined;
    const timer = setTimeout(() => report("timed-out"), STORY_LOAD_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [waiting, attempt, report]);

  const retry = () => {
    setPhase(FIRST_LOAD);
    setAttempt((n) => n + 1);
  };

  // 같은 출처의 다른 페이지(웹 퀴즈 등)로 가려 하면 이 화면을 닫는다. 리다이렉트가 겹쳐도 한 번만 닫는다.
  const close = () => {
    if (closing.current) return;
    closing.current = true;
    navigation.goBack();
  };

  const shouldStart = (request: ShouldStartLoadRequest): boolean =>
    match(decideStoryNavigation(request.url, WEB_ORIGIN))
      .with("load", () => true)
      .with("open-external", () => {
        openExternal(request.url);
        return false;
      })
      .with("close", () => {
        close();
        return false;
      })
      .with("ignore", () => false)
      .exhaustive();

  const send = (message: string) => webView.current?.injectJavaScript(receiveScript(message));
  const onMessage = (event: WebViewMessageEvent) => {
    appHost
      .handle(event.nativeEvent.data)
      .then((reply) => {
        if (reply !== null) send(reply);
      })
      .catch(() => undefined);
  };

  const recover = (death: WebViewDeath) =>
    match(recoveryFor(death))
      .with("reload", () => webView.current?.reload())
      .with("remount", retry)
      .exhaustive();

  const body = match(phase)
    .with({ kind: "failed" }, ({ failure }) => {
      const notice = storyNotice(failure);
      return <Offline title={notice.title} body={notice.body} onRetry={retry} />;
    })
    .with({ kind: "loading" }, { kind: "shown" }, () => (
      <View style={{ flex: 1 }}>
        <WebView
          key={attempt}
          ref={webView}
          testID="story-webview"
          source={{ uri: storyUrl(WEB_ORIGIN, wordId) }}
          originWhitelist={[WEB_ORIGIN]}
          injectedJavaScriptObject={appHost.info()}
          onMessage={onMessage}
          onShouldStartLoadWithRequest={shouldStart}
          onLoadStart={() => report("requested")}
          onLoad={() => report("loaded")}
          onError={() => report("network-error")}
          // 라이브러리가 메인 프레임 응답에만 부른다(iOS forMainFrame · Android isForMainFrame). 이미지 하나의 404 는 오지 않는다.
          onHttpError={() => report("http-error")}
          onContentProcessDidTerminate={() => recover("ios-content-process-terminated")}
          onRenderProcessGone={() => recover("android-render-process-gone")}
          style={{ flex: 1, backgroundColor: palette.background }}
        />
        {loading && (
          <View style={[StyleSheet.absoluteFill, { alignItems: "center", justifyContent: "center", backgroundColor: palette.background }]}>
            <ActivityIndicator testID="story-loading" size="large" color={palette.muted} accessibilityLabel="단어 이야기를 불러오는 중" />
          </View>
        )}
      </View>
    ))
    .exhaustive();

  return <Screen topBar={{ kind: "back", title: word, onBack: () => navigation.goBack() }} fill={body} />;
}
