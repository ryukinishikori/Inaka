# iPhone アプリ版

ゲーム本体（1つ上のフォルダ）を、そのまま iPhone アプリの中に入れる仕組みです。**自分の Mac は いりません**。GitHub の Mac が代わりにビルドします（公開リポジトリは無料枠）。

- ネットにつながなくても遊べます（3Dエンジンと文字も アプリの中に入っています）
- ゲームの記録は アプリ側にも ひかえを置きます（ブラウザ部分の記録が消えても もどります）
- 「開発者」メニューは、公開用のアプリには出ません
- iPhone だけ・横向きだけ・iOS 16.4 以上

## 1. 動くかの確認（自動）
ゲームを変えて GitHub に送るたびに、**Actions → iOS** で シミュレーターを使った確認が走ります。緑なら合格。画面の写真は、その回のページの下の「Artifacts → screenshots」にあります。

## 2. App Store Connect の準備（はじめの1回）
1. [Apple Developer](https://developer.apple.com/account/resources/identifiers/list) で **App ID** を作る（＋ → App IDs → App。Capabilities は何も選ばない）
2. [App Store Connect](https://appstoreconnect.apple.com/) → アプリ → ＋ → **新規アプリ**。1 で作った Bundle ID を選ぶ。**Bundle ID は あとから変えられません**
3. App Store Connect → ユーザとアクセス → 統合 → **App Store Connect API** → チームキーを作る（アクセスは Admin）。`.p8` ファイルは **1回しか ダウンロードできません**

## 3. GitHub に登録する（はじめの1回）
リポジトリの **Settings → Secrets and variables → Actions**。値は GitHub の画面に直接入れてください。チャットやファイルには書かないこと。

**Secrets（ひみつ）**
| 名前 | 中身 |
|---|---|
| `ASC_KEY_ID` | API キーの「キーID」 |
| `ASC_ISSUER_ID` | 同じ画面の上にある「Issuer ID」 |
| `ASC_KEY_P8` | `.p8` ファイルをメモ帳で開いた中身ぜんぶ |
| `APPLE_TEAM_ID` | Apple Developer の メンバーシップにある「チームID」 |

**Variables（見えてもよい設定）**
| 名前 | 中身 |
|---|---|
| `IOS_BUNDLE_ID` | 2 で作った Bundle ID |
| `IOS_APP_NAME` | ホーム画面に出る名前（なければ「平和な夏休み」。長いと とちゅうで切れるので 6文字くらいまで） |
| `IOS_PRIVACY_URL` | プライバシーポリシーのページ |
| `IOS_SUPPORT_URL` | サポートのページ |

## 4. TestFlight に送る
**Actions → iOS → Run workflow** で「TestFlight に送る」にチェックして実行します。自分で ためすときだけ「開発者メニューを 入れる」もチェックできます（**App Store に出すときは外す**）。

- はじめに「鍵と設定が そろっているか」を調べます。足りないものがあれば、1分ほどで赤い文字で教えます
- そのあと、シミュレーターの確認 → ビルド → 送信と進みます。30分ほどかかります
- 送れたら、App Store Connect → アプリ → **TestFlight** に出ます（Apple 側の処理で さらに数分〜）
- 左の「内部テスト」の ＋ でグループを作り、自分を足すと、iPhone の **TestFlight** アプリから入れられます

## 5. 申告のしかた
- **Appのプライバシー**：「データを収集しない」（それでも、プライバシーポリシーのページの URL は必要です）
- **暗号化**：聞かれません（使っていないと書いてあります）
- **年齢制限**：アンケートに正直に答える。アニメ調の暴力（襲来）、ホラー（赤いホタル・お化け屋敷）、犯罪の表現（強盗ごっこ）、お酒の言葉、くじ引き（ゲーム内のお金だけ）があります

## ファイル
| ファイル | 役割 |
|---|---|
| `build.mjs` | ゲームを `www/` に まとめる |
| `web/app.js` | 記録のひかえ・振動・画面が暗くならない工夫など、iPhone との つなぎ |
| `web/autotest.js` / `ci-test.sh` | シミュレーターでの自動テスト |
| `../lib/` | 3Dエンジン（three.js r160）と、使う文字だけのフォント（Web版と共通） |
| `../tools/fonts.py` | 文章を大きく変えたとき、フォントを作りなおす |
| `Natsu/` | アプリの器（Swift） |
| `Info.plist` | アプリの設定 |
| `../.github/workflows/ios.yml` | GitHub の Mac への指示 |
