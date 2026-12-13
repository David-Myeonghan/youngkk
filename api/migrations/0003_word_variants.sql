-- 단어의 변형(같은 뜻으로 늘여 쓰거나 바꿔 쓰는 꼴). JSON 배열 글이고 없으면 '[]' 다.
-- 다른 단어의 말 · 변형과 겹치지 않는지는 관리 API 가 넣을 때 본다(색인으로는 막지 않는다).
ALTER TABLE words ADD COLUMN variants TEXT NOT NULL DEFAULT '[]';
