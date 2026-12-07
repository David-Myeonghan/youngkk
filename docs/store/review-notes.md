# App Review notes (draft)

> TL;DR: The text block below goes into App Store Connect → App Review Information → Notes. It says what the app does natively, where the single web view is, when the ads, the tracking prompt and the notification prompt appear, and how usage records are opt-in. Every sentence was checked against the code on 2026-12-02.

Status: draft (2026-11-25, written by AI; rewritten 2026-12-02 for the native app). Not yet checked by David. Never submitted.

Apple's help page limits Notes to 4000 bytes in any language (https://developer.apple.com/help/app-store-connect/reference/app-information/platform-version-information/ , read 2026-11-25). The block below is plain ASCII apart from the Korean labels quoted from the app (buttons, tabs, the switch and the screen name). It is 3,194 bytes (counted 2026-12-02 as UTF-8); check the count again after any edit (`LC_ALL=C wc -c`).

## Text for the Notes field

```
NO ACCOUNT. The app has no sign-in and no accounts. It opens on the Home screen. Tap "시작" (Start) to play. No demo account is needed.

WHAT THE APP DOES. A quiz about Korean slang. All quiz screens are native screens, not web pages:
- Home: start a 10-question round, resume an unfinished round, or replay the words you got wrong ("틀린 단어 다시 풀기").
- Question: a slang word and four meanings. Answering gives haptic feedback.
- Word card: after each answer, the meaning, examples and origin.
- Result: score and a one-line message, Share (the system share sheet), "한 판 더" (play again), "처음으로" (home), the list of this round's words, and the Monday reminder row.
- Wordbook tab ("단어장", bottom bar): every word answered so far, with filters All / Wrong / Favorites, a star to keep a word, and a replay of wrong words.
- Settings (gear at the top right of Home): privacy policy, contact, the usage-records switch, the Monday reminder, app version.
The words are bundled in the app, so a full round works without a network connection.

ONE WEB VIEW. "더 보기" (More) on a word card or a word's detail screen opens the "단어 이야기" (word story) screen. It shows that word's page from our own website (meaning, examples, origin, source links) under a native header with a Back button. It is the only web view. Links to other sites open in the device browser. Links to other pages of our site close the screen.

ADS. One AdMob banner, fixed at the bottom of the Result screen. No other screen has ads. No interstitial or app-open ads.

TRACKING PROMPT. On launch, after the Home screen has appeared, the app requests Google's consent information (a consent form shows only where the law requires it). Then, if the user has not answered before (and, where consent is required, the user allowed storage on the device), iOS shows the App Tracking Transparency prompt. The app has no pre-prompt screen of its own. If tracking is not allowed, the app requests non-personalized ads only and every feature works the same.

USAGE RECORDS (OPT-IN). After the tracking step, Home shows a card asking whether to send usage records (which screen was opened, whether an answer was right). Records are sent only after the user taps "보내기" (Send). "안 보내기" (Don't send) sends nothing. The choice can be changed at any time in Settings ("사용 기록 보내기").

NOTIFICATIONS. Permission is asked only when the user turns on the switch "월요일마다 새 단어로 한 판 하자고 알려 줄게요" (We'll remind you every Monday to play a round) on the Result screen or in Settings. The same switch turns the reminder off. The app then schedules one local notification for every Monday around 9:00 AM. No push server and no push token are used. If the user declines, every quiz feature still works.

HOW TO REACH EVERYTHING. On Home, tap "시작" and answer 10 questions to reach the Result screen (banner, Share, reminder). Tap a word in its list, then "더 보기" for the web view. "단어장" in the bottom bar for the wordbook. The gear on Home for Settings.

PRIVACY POLICY: https://mwonmal.mydav.dev/privacy/ (in the app: Settings, then "개인정보 처리방침", and the link on the Home card; both open the device browser).

CONTACT: support@mydav.dev
```

## Where each sentence comes from

- Native screens and tabs: `app/src/screens/`, `app/src/navigation/RootNavigator.tsx` (tabs "퀴즈" and "단어장").
- Home buttons and replay: `app/src/quiz/homeModel.ts`, `app/src/quiz/review.ts`.
- Haptics: `app/src/screens/QuestionScreen.tsx` (`answerHaptic`).
- Result buttons: `app/src/quiz/resultModel.ts` (`RESULT_ACTIONS`). Share only on 10-question rounds; a smaller replay round has no Share button.
- Bundled words, no network needed: `app/README.md` 「켤 때」, `app/src/words/source.ts`. Seen on the simulator with the server stopped (`docs/device-checklist.md` D51).
- Web view: `app/src/screens/WordStoryScreen.tsx`, `app/src/story/gate.ts`.
- No pre-prompt: the app shows no screen of its own before the system prompt (`app/src/adsConsent.ts`). With the owner's AdMob ids (simulator, 2026-12-02) only the system prompt appeared, without Google's explainer message (`docs/device-checklist.md` D61). Whether that message shows is set in the AdMob account, not in the code. With Google's sample app id, Google's explainer ("Continue") does appear, so the simulator flows answer it.
- Banner: `app/src/ui/ResultBanner.tsx`. Launch order: `app/src/ads/launch.ts`. Non-personalized when tracking is denied: `requestNonPersonalizedAdsOnly` in `ResultBanner.tsx`.
- Usage-record card and switch: `app/src/ui/ConsentCard.tsx`, `app/src/consent/usage.ts`, `app/src/usage/telemetry.ts`. The card text is 「사용 기록을 보내서 문제를 고르는 데 써도 될까요?」 / 「어느 화면을 열었는지와 문제를 맞혔는지만 보내요. 이름 · 연락처 · 위치는 없어요.」 (`app/src/quiz/homeModel.ts`).
- Reminder: `app/src/reminder/model.ts`, `app/src/notify.ts`.
- Privacy link: `app/src/settings/model.ts` (`privacyUrl`, opened with `openExternal`).
- Contact: `tools/support/contact.ts` (`support@mydav.dev`, the same address the support page `/support/` shows).

## Guideline 4.2 (minimum functionality), honestly

Apple guideline 4.2: "Your app should include features, content, and UI that elevate it beyond a repackaged website." (https://developer.apple.com/app-store/review/guidelines/ , read 2026-11-25).

The app no longer wraps the web quiz. The round, wordbook, replay and settings are native screens, and the single web view is a secondary screen behind "더 보기" ([ADR 0009](../adr/0009-native-core-flow.md)). How the reviewer will judge it is not known until review.

Things that still raise the risk:

- The word set is small. On 2026-12-03 the production server had 86 published words, and a store build bundles them (it needs at least 80, `app/src/releaseCheck.ts`, `MIN_STORE_WORDS`). A round has 10 questions, so 86 words is under nine rounds' worth (`docs/release.md` step 3).
- The word story screen loads the live word page. If a bundled word is later retired on the server, its page is a 404 and the screen shows 「이야기를 열지 못했어요」 ("Couldn't open the story") with a retry button (`app/src/story/model.ts`).

## David fills in

- App Review contact (name, e-mail, phone with country code such as `+82`).
- Final check of the text above after the words are published.
- What to do if the app is rejected. Copy the rejection text into `docs/decisions.md`.
