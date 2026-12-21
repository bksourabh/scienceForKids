#!/bin/zsh
# Build, install and launch in the booted simulator, then save a screenshot.
# usage: ./run.sh <screenshot-name> [launch args...]
set -e
export DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer
cd "$(dirname "$0")"
SIM=${SIM:-booted}
OUT=${OUT:-build/shots}
mkdir -p "$OUT"
if [[ -z "$SKIP_BUILD" ]]; then
  xcodebuild -project scienceForKids.xcodeproj -scheme scienceForKids -destination 'generic/platform=iOS Simulator' -derivedDataPath build build 2>&1 | grep -E "error|BUILD" | sort -u
fi
name=$1; shift
xcrun simctl terminate $SIM com.scienceforkids.solarexplorer 2>/dev/null || true
xcrun simctl install $SIM "build/Build/Products/Debug-iphonesimulator/scienceForKids.app"
xcrun simctl launch $SIM com.scienceforkids.solarexplorer "$@" >/dev/null
sleep ${WAIT:-5}
xcrun simctl io $SIM screenshot "$OUT/$name.png" >/dev/null 2>&1
echo "$OUT/$name.png"
