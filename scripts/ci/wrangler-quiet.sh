#!/usr/bin/env bash
# wrangler 를 돌리고, 공개 로그에 계정 정보가 나가지 않게 걸러서 출력한다.
# 사용: wrangler-quiet.sh <wrangler 인자...>   (web/ 또는 api/ 에서)
# 걸러내기만 따로: wrangler-quiet.sh --yk-filter <종료코드>  (표준입력 → 표준출력)
set -euo pipefail

filter() {
  local code="$1"
  local fail=0
  [ "$code" -eq 0 ] || fail=1
  local note="계정 정보(계정 이름 · 토큰 권한 표)는 공개 로그에 남기지 않으려고 가렸습니다. 내 컴퓨터에서 npx wrangler whoami 로 확인하세요."
  # 이메일과 *.workers.dev 의 하위 도메인 칸을 가린다. 앞에 붙은 색 코드는 라벨로 먹지 않게 따로 잡는다.
  sed -E \
    -e 's/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/[가림]/g' \
    -e $'s/(\033\\[[0-9;]*m)?[A-Za-z0-9-]+\\.([Ww][Oo][Rr][Kk][Ee][Rr][Ss]\\.[Dd][Ee][Vv])/\\1[가림].\\2/g' |
    awk -v fail="$fail" -v note="$note" '
      # 색 코드를 뗀 복사본(plain)으로 판정한다. 출력은 원본 그대로.
      { plain = $0; gsub(/\033\[[0-9;]*m/, "", plain) }
      # 구역 시작: whoami 블록 (계정 이름 · 토큰 권한)
      plain ~ /Getting User settings|You are logged in/ { skipping = 1; dropped = 1 }
      # 구역 끝: 로그 위치 줄(🪵) 또는 오류 · 경고 줄
      skipping && plain ~ /^(🪵|[[:space:]]*(✘|▲|\[ERROR\]|\[WARNING\]))/ { skipping = 0 }
      # 성공일 때는 끝 표시가 없을 수 있다. 뒤따르는 배포 결과 · database_id JSON 을 삼키지 않게 그 줄들에서도 닫는다.
      !fail && skipping && plain ~ /^[[:space:]]*(\{|\}|\[|\]|"|✅|🌀|Total Upload|Uploaded|Deployed|Current Version ID|Published)/ { skipping = 0 }
      skipping { next }
      # 구역 밖에 새어 나온 표 줄은 실패일 때만 지운다: 줄 맨 앞이 표 문자일 때만 (esbuild 소스 발췌 "  1 │ ..." 는 남긴다).
      # 성공 출력의 표(d1 migrations 결과)는 그대로 보여야 한다.
      fail && plain ~ /^[[:space:]]*(│|┌|├|└|\|)/ { next }
      { print }
      END { if (fail || dropped) print note }
    '
}

if [ "${1:-}" = "--yk-filter" ]; then
  filter "${2:?종료코드가 필요합니다}"
  exit 0
fi

out="$(mktemp "${TMPDIR:-/tmp}/wrangler-quiet.XXXXXX")"
trap 'rm -f "$out"' EXIT
code=0
npm exec --no -- wrangler "$@" >"$out" 2>&1 || code=$?
filter "$code" <"$out"
exit "$code"
