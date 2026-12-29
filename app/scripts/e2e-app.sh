#!/bin/bash
# 시뮬레이터용 Release 앱을 준비한다: 저장해 둔 앱이 있으면 JS 만 갈아 끼우고, 없으면 새로 빌드한다.
# 저장해 둔 앱을 써도 되는지는 부르는 쪽(.github/workflows/e2e-app.yml)이 네이티브 지문으로 정한다.
# 사용: APP_PROFILE=development EXPO_PUBLIC_WEB_URL=http://localhost:9 app/scripts/e2e-app.sh <저장해 둔 앱> <결과 앱>
set -euo pipefail
base=$1; out=$2
mkdir -p "$(dirname "$base")" "$(dirname "$out")"
cd "$(dirname "$0")/.."
if [ -d "$base" ]; then
  echo "JS 만 갈아 끼우기: $base"
  npx -y @expo/repack-app@0.11.0 --platform ios --source-app "$base" --js-bundle-only --output "$out" .
else
  echo "새로 빌드"
  npx expo prebuild --platform ios --clean
  derived=$(mktemp -d)
  xcodebuild -workspace ios/app.xcworkspace -scheme app -configuration Release -sdk iphonesimulator \
    -destination 'generic/platform=iOS Simulator' -derivedDataPath "$derived" ARCHS=arm64 ONLY_ACTIVE_ARCH=NO -quiet build
  ditto "$derived/Build/Products/Release-iphonesimulator/app.app" "$base"
  ditto "$base" "$out"
fi
test -s "$out/main.jsbundle"
