#!/bin/bash
# GitHub の Mac で：シミュレーター用に ビルド → 動かす → 画面を とる → 記録が もどるか 確かめる
set -euo pipefail
cd "$(dirname "$0")"; mkdir -p build/shots
ID=$(xcrun simctl list devices available -j | python3 -c "
import json,sys
d=json.load(sys.stdin)['devices']; c=[(r,x['name'],x['udid']) for r in sorted(d,reverse=True) if 'iOS' in r for x in d[r] if x['name'].startswith('iPhone') and 'Pro' in x['name']]
print(c[0][2]); print(c[0],file=sys.stderr)")
(xcrun simctl boot "$ID" || true); (xcrun simctl bootstatus "$ID" -b >/dev/null) &
xcodebuild -project Natsu.xcodeproj -scheme Natsu -configuration Debug -destination "id=$ID" -derivedDataPath build/dd CODE_SIGNING_ALLOWED=NO build -quiet
wait
APP=build/dd/Build/Products/Debug-iphonesimulator/Natsu.app; BID=$(/usr/libexec/PlistBuddy -c 'Print CFBundleIdentifier' "$APP/Info.plist")
du -sh "$APP"; xcrun simctl install "$ID" "$APP"

run() {       # $1=名前 $2=待つ秒 $3=追加の合図
  local dir log="build/$1.log" end=$((SECONDS + $2)); dir="$(xcrun simctl get_app_container "$ID" "$BID" data)/Documents"; rm -f "$dir/test.log"
  xcrun simctl launch --terminate-running-process "$ID" "$BID" -autotest ${3:-}
  while [ $SECONDS -lt $end ]; do sleep 2; grep -q '^DONE' "$dir/test.log" 2>/dev/null && break; done
  echo "$1: 起動から $((SECONDS - end + $2))秒"; cp "$dir/test.log" "$log" 2>/dev/null || touch "$log"; cp "$dir"/shot-*.jpg build/shots/ 2>/dev/null || true; cat "$log"
}
echo "== 1回目：ひととおり 動かす"; run first 700
echo "== 2回目：とじて もう一度 ひらく。つづきから はじまるか"; run again 400 -againtest
echo "== 3回目：ブラウザ部分の 記録が 消えた つもりで、ひかえから もどす"; run second 400 -restoretest

for f in build/shots/*.jpg; do [ -e "$f" ] || continue; s=/tmp/s.jpg; sips -Z 760 -s format jpeg -s formatOptions 42 "$f" --out $s >/dev/null; n=$(basename "$f" .jpg); echo "::group::画像 $n"; base64 -i $s | tr -d '\n' | fold -w 3000 | sed "s/^/IMG:$n:/"; echo; echo '::endgroup::'; done
fail=0; ck() { if grep -qE "$2" "build/$1.log"; then echo "✓ $3"; else echo "::error::✗ $3"; fail=1; fi; }
ck first 'LOAD タップ' '読みこめた'; ck first 'FONTS \[true,true,true\]' '文字（フォント）が 入っている'; ck first 'audio=running' '音が 動いている'; ck first 'lost=false' '最後まで 描けた'; ck first '^LAST' '最後まで 進んだ'; ck again 'AGAIN .*yen=4321 day=3 sec=(2[7-9]|[345][0-9])[0-9] at=-12,27 msg=タップして つづきから' 'とじても つづきから はじまる'; ck second 'RESTORE restored=lost yen=4321 day=3 sec=(2[7-9]|[345][0-9])[0-9] at=-12,27' '記録を ひかえから もどせた'
if grep -hE '^(ERROR|REJECT|CONSOLE|SHOTERR)' build/first.log build/again.log build/second.log; then echo '::error::✗ エラーが 出ている'; fail=1; fi
exit $fail
