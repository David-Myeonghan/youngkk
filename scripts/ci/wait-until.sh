#!/usr/bin/env bash
# 주소가 200 을 줄 때까지(--body-contains 를 주면 본문에 그 글자도 있을 때까지) 다시 묻는다. 배포 워크플로가 올린 뒤 새 판이 떴는지 볼 때 쓴다.
# 사용: wait-until.sh <한도 초> <주소> [--header-file <머리말 파일>] [--body-contains <글자>]
# 모두 합쳐 한도를 넘기지 않고, 요청 하나는 5초까지 기다리고, 사이에 2초 쉰다. 토큰은 명령줄에 두지 않고 머리말 파일로 curl 에 준다.
# 0: 됨(걸린 시간을 찍는다). 1: 한도 안에 안 됨(마지막 상태를 찍는다). 2: 인자가 틀림.
set -euo pipefail

usage() {
  echo "사용: wait-until.sh <한도 초> <주소> [--header-file <파일>] [--body-contains <글자>]" >&2
  exit 2
}

[ "$#" -ge 2 ] || usage
limit="$1"
url="$2"
shift 2
[[ "$limit" =~ ^[0-9]+$ ]] || usage
header_file=""
contains=""
while [ "$#" -gt 0 ]; do
  [ "$#" -ge 2 ] || usage
  if [ "$1" = "--header-file" ]; then
    header_file="$2"
  elif [ "$1" = "--body-contains" ]; then
    contains="$2"
  else
    usage
  fi
  shift 2
done

body="$(mktemp "${TMPDIR:-/tmp}/wait-until.XXXXXX")"
trap 'rm -f "$body"' EXIT
start=$(date +%s)
tries=0
state="묻기 전"
while :; do
  left=$(( limit - ($(date +%s) - start) ))
  [ "$left" -gt 0 ] || break
  tries=$(( tries + 1 ))
  timeout=$(( left < 5 ? left : 5 ))
  if [ -n "$header_file" ]; then
    code="$(curl -s -o "$body" -w '%{http_code}' --max-time "$timeout" -H @"$header_file" "$url" || true)"
  else
    code="$(curl -s -o "$body" -w '%{http_code}' --max-time "$timeout" "$url" || true)"
  fi
  if [ "$code" = "200" ]; then
    if [ -z "$contains" ] || grep -qF -- "$contains" "$body"; then
      echo "됨: $(( $(date +%s) - start ))초 ($tries 번째)"
      exit 0
    fi
    state="200 이지만 본문에 찾는 글자가 없음"
  else
    state="상태 $code"
  fi
  left=$(( limit - ($(date +%s) - start) ))
  [ "$left" -gt 2 ] || break
  sleep 2
done
echo "${limit}초 안에 되지 않았습니다(마지막: $state, $tries 번 시도)."
exit 1
