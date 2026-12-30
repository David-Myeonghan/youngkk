# App Review notes (draft)

> TL;DR: The text block below goes into App Store Connect → App Review Information → Notes. It says what the app does natively (there is no web view), when the ads, the tracking prompt and the notification prompt appear, and how usage records are opt-in. Every sentence was checked against the code on 2026-12-02; the word screen and the no-web-view sentences again on 2026-12-08; the VERSION 1.0.1 paragraph on 2026-12-24; the VERSION 1.0.2 paragraph on 2026-12-30.

Status: draft (2026-11-25, written by AI; rewritten 2026-12-02 for the native app; web view paragraph replaced 2026-12-08). Entered in App Store Connect → App Review Information → Notes on 2026-12-11 and submitted with version 1.0.0 (build 7) the same day. David has not said that he read the text. Rejected on 2026-12-11 under guideline 2.1 (the reviewer could not find the tracking prompt; `docs/decisions.md`, 12-12). The tracking paragraph was changed on 2026-12-12 for build 8 (retry, attached recording). The resubmission uses build 10. On 2026-12-13 the build 10 recording was attached under App Review Information and version 1.0.0 was resubmitted through the API. That closed the reply field on the rejection message (Apple help: replies are possible "until you resubmit"), so the first paragraph now answers the 2.1 request in the notes instead (read back: 3,994 bytes, equal). The same evening the tracking paragraph gained a sentence about the "Allow Apps to Request to Track" switch, and the HOW TO REACH EVERYTHING paragraph, which repeated WHAT THE APP DOES, was removed to stay under the limit (read back: 3,882 bytes, equal). For 1.0.1 (2026-12-24) the 2.1 answer paragraph was replaced by a VERSION 1.0.1 paragraph that names the Result screen A/B test. For 1.0.2 (2026-12-30) that paragraph was replaced by a VERSION 1.0.2 paragraph that names the redrawn marks (#90).

Apple's help page limits Notes to 4000 bytes in any language (https://developer.apple.com/help/app-store-connect/reference/app-information/platform-version-information/ , read 2026-11-25). The block below is plain ASCII apart from the Korean labels quoted from the app (buttons, tabs, the switch and the screen name). It is 3,946 bytes (counted 2026-12-30 after the VERSION 1.0.2 paragraph replaced the 1.0.1 one, as UTF-8); check the count again after any edit (`LC_ALL=C wc -c`).

## Text for the Notes field

```
VERSION 1.0.2. No new screens or features. The check and cross marks and the arrows are redrawn with one stroke weight, and a thin line shows above the bottom buttons when a list continues under them. The 1.0.1 A/B tests still run. The tracking prompt is unchanged; the attached recording (1.0.0 build 10) still shows it.

NO ACCOUNT. The app has no sign-in and no accounts. It opens on the Home screen. Tap "시작" (Start) to play. No demo account is needed.

WHAT THE APP DOES. A quiz about Korean slang. All quiz screens are native screens, not web pages:
- Home: start a 10-question round, resume an unfinished round, or replay the words you got wrong ("틀린 단어 다시 풀기").
- Question: a slang word and four meanings. Answering gives haptic feedback.
- Word card: after each answer, the meaning, examples, origin, source links and Share. A word's detail screen (tap a word on the Result screen, in the Wordbook, or the word of the day on Home) shows the same with all examples.
- Result: score and a one-line message, Share (the system share sheet with a score card image made on the device, plus the text and a link), "한 판 더" (play again), "처음으로" (home), and the list of this round's words.
- Wordbook tab ("단어장", bottom bar): every word answered so far, with filters All / Wrong / Favorites, a star to keep a word, and a replay of wrong words.
- Settings (gear at the top right of Home): privacy policy, contact, the usage-records switch, the Monday reminder, app version.
The words are bundled in the app, so a full round works without a network connection.

NO WEB VIEW. The app has no web view. On a word card or a word's detail screen, each source under "출처" (Sources) is a native row that opens in the device browser (Safari), and "공유하기" (Share) opens the system share sheet with the word, its meaning and a link to that word's page on our website.

ADS. One AdMob banner, fixed at the bottom of the Result screen. No other screen has ads. No interstitial or app-open ads.

TRACKING PROMPT. On launch, after the Home screen has appeared, the app requests Google's consent information (a consent form shows only where the law requires it). Then, if the user has not answered before (and, where consent is required, the user allowed storage on the device), iOS shows the App Tracking Transparency prompt. The app has no pre-prompt screen of its own. If iOS closes the request without showing it, the app asks again while it is in the foreground (up to five more times within about 18 seconds). If tracking is not allowed, the app requests non-personalized ads only and every feature works the same. iOS skips the prompt when Settings > Privacy & Security > Tracking > "Allow Apps to Request to Track" is off; please check that switch on a test device.

USAGE RECORDS (OPT-IN). After the tracking step, Home shows a card asking whether to send usage records (which screen was opened, whether an answer was right). Records are sent only after the user taps "보내기" (Send). "안 보내기" (Don't send) sends nothing. The choice can be changed at any time in Settings ("사용 기록 보내기").

NOTIFICATIONS. Permission is asked only when the user turns on the switch "월요일마다 새 단어로 한 판 하자고 알려 줄게요" (We'll remind you every Monday to play a round) in Settings. The same switch turns the reminder off. The app then schedules one local notification for every Monday around 9:00 AM. No push server and no push token are used. If the user declines, every quiz feature still works.

PHOTOS (ADD ONLY). The app never reads the photo library. iOS asks for add-only access only if the user picks "Save Image" in the share sheet of the Result screen's score card.

PRIVACY POLICY: https://mwonmal.mydav.dev/privacy/ (in the app: Settings, then "개인정보 처리방침", and the link on the Home card; both open the device browser).

CONTACT: support@mydav.dev
```

## Where each sentence comes from

- Native screens and tabs: `app/src/screens/`, `app/src/navigation/RootNavigator.tsx` (tabs "퀴즈" and "단어장").
- Home buttons and replay: `app/src/quiz/homeModel.ts`, `app/src/quiz/review.ts`.
- Haptics: `app/src/screens/QuestionScreen.tsx` (`answerHaptic`).
- Result buttons: `app/src/quiz/resultModel.ts` (`RESULT_ACTIONS`, share button text `SHARE_LABELS`). Share only on 10-question rounds; a smaller replay round has no Share button.
- Bundled words, no network needed: `app/README.md` 「켤 때」, `app/src/words/source.ts`. Seen on the simulator with the server stopped (`docs/device-checklist.md` D51).
- No web view: `react-native-webview` was removed from `app/package.json` on 2026-12-08. Word sources and Share: `app/src/ui/WordContent.tsx`, `app/src/quiz/wordContentModel.ts`; links open with `openExternal` (`app/src/native/links.ts`). The `expo` package still autolinks its own `@expo/dom-webview` module; the app code never uses it.
- No pre-prompt: the app shows no screen of its own before the system prompt (`app/src/adsConsent.ts`). With the owner's AdMob ids (simulator, 2026-12-02) only the system prompt appeared, without Google's explainer message (`docs/device-checklist.md` D61). Whether that message shows is set in the AdMob account, not in the code. With Google's sample app id, Google's explainer ("Continue") does appear, so the simulator flows answer it.
- Asking again when iOS closes the request without a prompt: `app/src/ads/tracking.ts` (`askTrackingUntilAnswered`, delays 0.6, 1.5, 3, 5 and 8 seconds; five retries). The recording sentence is true only once the file is attached.
- Banner: `app/src/ui/ResultBanner.tsx`. Launch order: `app/src/ads/launch.ts`. Non-personalized when tracking is denied: `requestNonPersonalizedAdsOnly` in `ResultBanner.tsx`.
- Usage-record card and switch: `app/src/ui/ConsentCard.tsx`, `app/src/consent/usage.ts`, `app/src/usage/telemetry.ts`. The card text is 「사용 기록을 보내서 문제를 고르는 데 써도 될까요?」 / 「어느 화면을 열었는지와 문제를 맞혔는지만 보내요. 이름 · 연락처 · 위치는 없어요.」 (`app/src/quiz/homeModel.ts`).
- Reminder: `app/src/reminder/model.ts`, `app/src/notify.ts`.
- Privacy link: `app/src/settings/model.ts` (`privacyUrl`, opened with `openExternal`).
- Contact: `tools/support/contact.ts` (`support@mydav.dev`, the same address the support page `/support/` shows).

## Guideline 4.2 (minimum functionality), honestly

Apple guideline 4.2: "Your app should include features, content, and UI that elevate it beyond a repackaged website." (https://developer.apple.com/app-store/review/guidelines/ , read 2026-11-25).

The app no longer wraps the web quiz. The round, wordbook, replay, word screens (with sources and Share) and settings are native screens, and the app has no web view since 2026-12-08 ([ADR 0009](../adr/0009-native-core-flow.md)). How the reviewer will judge it is not known until review.

Things that still raise the risk:

- The word set is small. On 2026-12-03 the production server had 86 published words, and a store build bundles them (it needs at least 80, `app/src/releaseCheck.ts`, `MIN_STORE_WORDS`). A round has 10 questions, so 86 words is under nine rounds' worth (`docs/release.md` step 3).
- A shared link points to the live word page. If a word is later retired on the server, someone opening a link shared earlier gets a 404 page on our website (the app itself still shows the bundled word).

## David fills in

- (Entered 2026-12-11) App Review contact (name, e-mail `support@mydav.dev`, phone with country code such as `+82`). The name and the phone number are not written in this repository.
- Final check of the text above after the words are published.
- What to do if the app is rejected. Copy the rejection text into `docs/decisions.md`.
