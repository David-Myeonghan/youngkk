-- 기능 스위치(feature flag). 어떤 flag 가 있는지는 코드(api/src/flags.ts 의 FLAGS)가 정하고, 이 표는 상태만 든다.
-- 줄이 없으면 all_a(모두 A)다. run 은 반반(split)에 들어간 횟수로, 실험 이름이 <name>-<run> 이 된다.
CREATE TABLE flags (
  name TEXT PRIMARY KEY,
  state TEXT NOT NULL CHECK (state IN ('all_a', 'split', 'all_b')),
  run INTEGER NOT NULL DEFAULT 0 CHECK (run >= 0),
  updated_at TEXT NOT NULL
);

-- 바꾼 기록. by 는 바꾼 사람(관리 화면의 로그인 이름)이다.
CREATE TABLE flag_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  from_state TEXT NOT NULL,
  to_state TEXT NOT NULL,
  run INTEGER NOT NULL,
  by TEXT NOT NULL,
  at TEXT NOT NULL
);
CREATE INDEX flag_log_by_name ON flag_log (name, id);
