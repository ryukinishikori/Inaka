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

run() {       # $1=起動の合図 $2=待つ秒
  local log="build/$1.log"; : > "$log"
  xcrun simctl launch --console-pty --terminate-running-process "$ID" "$BID" -autotest ${3:-} > "$log" 2>&1 & local pid=$! seen=0
  for _ in $(seq "$2"); do
    sleep 1; n=$(grep -c 'NATSU_TEST SHOT' "$log" || true)
    if [ "$n" -gt "$seen" ]; then seen=$n; name=$(grep 'NATSU_TEST SHOT' "$log" | tail -1 | tr -d '\r' | awk '{print $3}'); sleep 2; xcrun simctl io "$ID" screenshot "build/shots/$name.png" >/dev/null 2>&1 || true; fi
    grep -q 'NATSU_TEST DONE' "$log" && break
  done
  xcrun simctl terminate "$ID" "$BID" || true; kill $pid 2>/dev/null || true; grep 'NATSU_TEST' "$log" | tr -d '\r' || cat "$log" | tail -40
}
echo "== 1回目：ひととおり 動かす"; run first 330
echo "== 2回目：ブラウザ部分の 記録が 消えた つもりで、ひかえから もどす"; run second 200 -restoretest

for f in build/shots/*.png; do [ -e "$f" ] || continue; s=/tmp/s.jpg; sips -Z 760 -s format jpeg -s formatOptions 42 "$f" --out $s >/dev/null; n=$(basename "$f" .png); echo "::group::画像 $n"; base64 -i $s | tr -d '\n' | fold -w 3000 | sed "s/^/IMG:$n:/"; echo; echo '::endgroup::'; done
fail=0; ck() { if grep -qE "$2" "build/$1.log"; then echo "✓ $3"; else echo "::error::✗ $3"; fail=1; fi; }
ck first 'LOAD タップ' '読みこめた'; ck first 'FONTS \[true,true,true\]' '文字（フォント）が 入っている'; ck first 'audio=running' '音が 動いている'; ck first 'lost=false' '最後まで 描けた'; ck first 'NATSU_TEST LAST' '最後まで 進んだ'; ck second 'RESTORE restored=true yen=4321' '記録を ひかえから もどせた'
if grep -hE 'NATSU_TEST (ERROR|REJECT|CONSOLE)' build/first.log build/second.log; then echo '::error::✗ エラーが 出ている'; fail=1; fi
exit $fail
