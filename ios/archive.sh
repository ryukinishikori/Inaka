#!/bin/bash
# 公開用のアプリを作る（署名は まだ しない）。値は 環境変数で わたす
set -euo pipefail
cd "$(dirname "$0")"
node build.mjs
strip() { echo "${1#https://}"; }
set -- NATSU_DEV_MENU="${DEV_MENU:-NO}" NATSU_NAME="${APP_NAME:-平和な夏休み}" NATSU_PRIVACY_URL="$(strip "${PRIVACY_URL:-}")" NATSU_SUPPORT_URL="$(strip "${SUPPORT_URL:-}")" MARKETING_VERSION="${VERSION:-1.0.0}" CURRENT_PROJECT_VERSION="${GITHUB_RUN_NUMBER:-1}"
[ -z "${BUNDLE_ID:-}" ] || set -- "$@" PRODUCT_BUNDLE_IDENTIFIER="$BUNDLE_ID"
[ -z "${TEAM_ID:-}" ] || set -- "$@" DEVELOPMENT_TEAM="$TEAM_ID"
xcodebuild archive -project Natsu.xcodeproj -scheme Natsu -configuration Release -destination 'generic/platform=iOS' -archivePath build/Natsu.xcarchive -quiet CODE_SIGNING_ALLOWED=NO "$@"
APP=build/Natsu.xcarchive/Products/Applications/Natsu.app
/usr/libexec/PlistBuddy -c Print "$APP/Info.plist" | grep -E 'CFBundle(Identifier|Version|ShortVersionString|DisplayName)|Natsu(Dev|Privacy|Support)|DTSDKName|MinimumOSVersion'
for f in www/index.html www/lib/three/build/three.module.min.js PrivacyInfo.xcprivacy Assets.car; do [ -e "$APP/$f" ] || { echo "::error::$f が アプリに 入っていません"; exit 1; }; done
[ ! -e "$APP/www/autotest.js" ] || { echo '::error::テスト用の ファイルが まざっています'; exit 1; }
du -sh "$APP"; echo '✓ 公開用のアプリが できた'
