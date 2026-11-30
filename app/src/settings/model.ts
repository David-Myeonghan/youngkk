export const SETTINGS_COPY = {
  title: "설정",
  privacy: "개인정보 처리방침",
  contact: "문의",
  contactHint: "메일 앱을 열어요",
  version: "앱 버전",
  usage: "사용 기록 보내기",
} as const;

/** 웹 홈의 「개인정보 처리방침」 링크와 같은 페이지. 앱은 웹뷰가 아니라 기기 브라우저로 연다. */
export const privacyUrl = (origin: string): string => `${origin}/privacy/`;

export const mailtoUrl = (address: string): string => `mailto:${address}`;
