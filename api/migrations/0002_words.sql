-- 퀴즈 단어. 관리 API 로 초안(draft)을 넣고 게시(active) · 은퇴(retired)로 상태만 바꾼다. 지우지 않는다.
-- word_key 는 normKey(word)다. 같은 로케일에 같은 말이 두 번 들어오지 못하게 유일 색인이 막는다(은퇴한 말도 자리를 지킨다).
-- examples · funny_wrong · sources 는 JSON 배열 글이다.
CREATE TABLE words (
  locale TEXT NOT NULL,
  id TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('draft','active','retired')),
  word TEXT NOT NULL,
  word_key TEXT NOT NULL,
  meaning TEXT NOT NULL,
  examples TEXT NOT NULL,
  origin TEXT,
  funny_wrong TEXT NOT NULL,
  sources TEXT NOT NULL,
  added_by TEXT NOT NULL,
  added_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (locale, id)
);
CREATE UNIQUE INDEX words_locale_word_key ON words (locale, word_key);
CREATE INDEX words_locale_status ON words (locale, status);
