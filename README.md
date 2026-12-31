# ぼくの夏の帰り道

スマホのブラウザで、日本の夏の田舎をのんびり歩く3Dゲームです。目的も敵もありません。

## 遊び方
- 画面の左がわをさわって動かす：歩く（大きく倒すと走る）
- 画面の右がわをなぞる：まわりを見る
- パソコン：WASD / 矢印キーで歩き、右半分をドラッグで見回す
- 村のどこかに「思い出」が10か所。近づくと小さな光が見えます。手帳に手がかりがあります
- 約10分で朝→昼→夕方→夜が一巡します

## 公開（GitHub Pages）
Settings → Pages → Source「Deploy from a branch」→ Branch「main」「/(root)」→ Save

## 自分のパソコンで動かす
このフォルダで `python3 -m http.server` を実行し、`http://localhost:8000` を開きます（index.html を直接開いても動きません）。

## ファイル
| ファイル | 役割 |
|---|---|
| `index.html` / `style.css` | 画面とボタン |
| `js/main.js` | 全体の流れ、自動で軽くするしくみ |
| `js/terrain.js` | 地形 |
| `js/world.js` | 田んぼ、家、神社、木など |
| `js/player.js` / `js/input.js` / `js/physics.js` | 主人公、操作、当たり判定 |
| `js/daynight.js` | 時間の流れ、空、蛍（1日の長さは `DAY`） |
| `js/audio.js` | 音 |
| `js/memories.js` | 思い出の場所と文章 |

Three.js r160 を CDN（jsDelivr）から読み込みます。画像・音声・3Dモデルの素材ファイルは使っていません。
