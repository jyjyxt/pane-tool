# PaneTool

[English](README.md) | [简体中文](README.zh-CN.md) | **日本語**

**どこでも `⌘V` 貼付＆ドロップのオムニ入力、ビジュアルスタイルの瞬時切替、職種別シーンパック、ローカルフォルダ直接書き出し／監視、共有可能な画像レシピ連携を備えた 100% ブラウザ完結のローカル優先ツール箱。**

公開サイト：**[panetool.com](https://panetool.com)** · 画像・動画・タイマー・抽選・デザイン生成・開発作業まで **[10 カテゴリ・318 種の無料ツール](TOOLS.ja.md)** をすべてブラウザ内で実行。ファイル送信ゼロ、登録不要。

---

## ビジュアルスタイルの切替

すべてのスタイルは同一のレイアウトを保ち、切替時は紙色・枠線・装飾・書体のみを差し替えるためレイアウト崩れがありません。各スタイルとも **ライト**・**ダーク**・**システム連動** に対応しています。

![PaneTool — 纸墨手绘（E-Ink Sketch）スタイル](docs/screenshots/style-eink.webp)
**E-Ink Sketch · 纸墨手绘** — *ドット方眼 Carta 紙面、手描き二重線、45° ペン斜線ハッチングと手書き調ディスプレイ数字*

| **浮世版画 · Ukiyo-e Press** | **ANSI BBS · 夜猫终端** |
| :---: | :---: |
| ![PaneTool — 浮世版画スタイル](docs/screenshots/style-ukiyoe.webp) | ![PaneTool — ANSI BBS スタイル](docs/screenshots/style-ansi-bbs.webp) |
| *楮紙の風合い、見当コーナー枠、段差カルトゥーシュボタンと二重罫線* | *CRT 蛍光シアン走査線、四隅ノード端末枠、コバルト `[括弧]` ボタンと二重罫* |

5 つの異なる視覚世界を標準搭載しています（既定は **Nudge Dial · 旋钮触感**、**同人カタログ** は下記プレビューを参照）：

- **Nudge Dial（旋钮触感・既定）** — マットなセラミック＆オブシディアン筐体、立体的なピルボタン、目盛り定規とステッカーバッジ
- **E-Ink Sketch（纸墨手绘）** — ドット方眼 Carta 紙面、手描き二重線、45° ペン斜線ハッチングと手書き調ディスプレイ数字
- **浮世版画（Ukiyo-e Press）** — 温かみのある楮紙、藍と朱の配色、見当コーナー枠と版画調セリフ体
- **同人カタログ（Doujin Catalog）** — 再生新聞紙の質感、ハードオフセット印刷影、ミシン目罫線と青ペン保存枠
- **ANSI BBS（夜猫终端）** — CRT 蛍光シアン、四隅ノード端末枠、コバルト `[括弧]` ボタンと走査線テクスチャ

> ヒント：どこからでも `Alt + T` でスタイルを循環切替、`Alt + D` でライト／ダークを切替できます。URL パラメータ `?theme=nudge|eink|ukiyoe|doujin|ansi-bbs&mode=light|dark|system&lang=en|zh-CN|ja&pack=dev|media|design|office|party|ai` での指定にも対応しています。

---

## オムニ入力・ワークスペースパック・ローカル自動化・画像レシピ連携

- **グローバル `⌘V` 貼付・ドロップ自動振り分け・`⌘K` 即時解析** — 318 種の中からツールを探す必要はありません。ページ上のどこでも `⌘V` / `Ctrl + V`（または `⌘K` へ直接入力／貼付）するだけで、**JWT（有効期限判定付き）・Unix タイムスタンプ・Cron（次回 3 回実行時刻）・HEX/RGB/HSL カラー＆WCAG コントラスト・IPv4 CIDR・cURL → `fetch()`・URL・JSON・UUID・Base64・HTML 実体・正規表現・数式** をその場で瞬時に解析。`Enter` で結果コピー、`Tab` でデータ付きのまま該当ツールを開けます。画像・動画・音声・PDF・データファイル・フォルダをドロップすると自動で最適なツールへファイルごと直行します（既存のドロップ領域を持つツールでは邪魔にならない下部ドックに自動切替）。
- **ワンクリック「シーンパック」（`?pack=...`）** — 318 種類から手動で絞り込む手間なく、**開発者 / クリエイター / デザイン・UI / オフィス・PDF / イベント・抽選 / AI・プロンプト** の 6 パックへ即座に切替可能。サイドバーと `⌘K` 検索も連動し、`panetool.com/?pack=dev` のように共有リンクとして配布できます。
- **ローカルフォルダ直接保存＆監視モード（File System Access API）** — Chrome / Edge でフォルダ丸ごとの読み込みや、ZIP 解凍不要の `panetool-output/` への直接書き出しに対応。「フォルダ監視」を有効にすれば、ローカルフォルダに新しい画像を入れるだけで 2 秒ごとに自動処理されます（非対応ブラウザは ZIP 一括書き出しに自動フォールバック）。
- **画像ツールリレー** — 圧縮・形式変換・リサイズ・切り抜き・透かし・AI 背景透過・EXIF 削除の出力結果から **「次のツールへリレー →」** をクリックするだけで、ダウンロード＆再アップロードなしに次の加工へ繋げられます。
- **画像レシピ連携＆共有 URL（`/workflows`）** — **リサイズ／クロップ → 色調フィルター → テキスト透かし → EXIF 削除＆圧縮** を一本のパイプラインに統合。4 種の定番プリセット、ローカルフォルダ一括／監視、さらにサーバー不要の `?recipe=...` 共有リンク生成に対応しています。

---

## 対応ツールの表示カスタマイズ

必要なツールだけに絞り込んで快適な作業台を維持できます。**設定 → 対応ツール** からカテゴリ単位またはツール単位で表示／非表示を切り替えると、カタログ・サイドバー・保存済み一覧・`⌘K` クイック検索へ即座に反映され、お使いのブラウザに保存されます。

![PaneTool — 対応ツールの表示切替（同人カタログスタイル）](docs/screenshots/tool-catalog-toggle.webp)
*カテゴリ別・ツール別の表示／非表示切替（**同人カタログ · Doujin Catalog** スタイルでの表示例）*

---

## 主な特徴

- **100% ローカル完結 & プライバシー重視** — 画像一括処理、ローカル AI 背景透過、OCR、動画変換・圧縮、タイマー、ハッシュ計算、差分比較まですべてブラウザ内で完了。ファイルや入力データの外部送信は一切ありません。
- **完全無料・登録不要** — アカウント作成や透かし制限なしで、すべてのツールをすぐに使えます。
- **クイック検索 & 即時解析（コマンドパレット）** — `⌘K` / `Ctrl + K` でツール名、番号（`A-01`・`V-01` など）、多言語キーワードから瞬時に移動。構造化テキストや数式を貼り付ければその場で即時計算結果も表示します。
- **保存済み & 最近の履歴** — よく使うツールをブックマークして素早くアクセスできます。
- **3 言語対応（EN / 简体中文 / 日本語）** — UI 文言、ツール説明、ガイド、検索キーワードを即座に切替可能。

---

## 収録ツール一覧（318 種）

| 区画 | カテゴリ | 数 | 主な収録ツール |
| :--- | :--- | :---: | :--- |
| **A** | [**画像・グラフィック**](TOOLS.ja.md#hall-a) | 48 | `A-01` [画像圧縮](https://panetool.com/tools/image-compressor) · `A-24` [ローカル AI 背景透過](https://panetool.com/tools/image-bg-remover) · `A-25` [ローカル OCR](https://panetool.com/tools/image-ocr) · `A-48` [PDF 電子署名・押印](https://panetool.com/tools/pdf-signature) |
| **V** | [**動画・モーション**](TOOLS.ja.md#hall-v) | 28 | `V-01` [動画形式変換](https://panetool.com/tools/video-converter) · `V-04` [動画から GIF](https://panetool.com/tools/video-to-gif) · `V-13` [ブラウザ画面録画](https://panetool.com/tools/screen-recorder) · `V-28` [動画ブーメラン＆ループ](https://panetool.com/tools/video-boomerang-loop) |
| **R** | [**ランダム・抽選**](TOOLS.ja.md#hall-r) | 28 | `R-01` [ダイスローラー](https://panetool.com/tools/dice-roller) · `R-03` [抽選ルーレット](https://panetool.com/tools/spin-wheel) · `R-11` [トーナメント表](https://panetool.com/tools/tournament-bracket-gen) · `R-28` [迷路＆数独生成](https://panetool.com/tools/maze-puzzle-generator) |
| **H** | [**デザイン・生成**](TOOLS.ja.md#hall-h) | 32 | `H-03` [ベクター QR 生成](https://panetool.com/tools/qr-code) · `H-12` [Tailwind カラースケール](https://panetool.com/tools/tailwind-color-shades) · `H-18` [メッシュグラデーション](https://panetool.com/tools/css-mesh-gradient) · `H-32` [クイックチャート作成](https://panetool.com/tools/chart-maker-quick) |
| **G** | [**時刻・タイマー**](TOOLS.ja.md#hall-g) | 30 | `G-01` [Unix タイムスタンプ](https://panetool.com/tools/timestamp) · `G-04` [ポモドーロ](https://panetool.com/tools/pomodoro-timer) · `G-11` [会議タイムゾーン調整](https://panetool.com/tools/meeting-timezone-planner) · `G-30` [年・人生プログレス](https://panetool.com/tools/life-year-progress) |
| **B** | [**暗号・セキュリティ**](TOOLS.ja.md#hall-b) | 30 | `B-01` [ハッシュ生成](https://panetool.com/tools/hash-generator) · `B-04` [JWT デコーダー](https://panetool.com/tools/jwt-decoder) · `B-06` [AES-256-GCM 暗号化](https://panetool.com/tools/aes-text-cipher) · `B-30` [CSR 生成＆検証](https://panetool.com/tools/csr-generator-inspector) |
| **C** | [**エンコード・進数**](TOOLS.ja.md#hall-c) | 30 | `C-01` [Base64 エンコード](https://panetool.com/tools/base64-encoder) · `C-03` [URL パーサー](https://panetool.com/tools/url-parser) · `C-15` [Protobuf 生解析](https://panetool.com/tools/protobuf-raw-decoder) · `C-30` [BSON コーデック解析](https://panetool.com/tools/bson-codec-inspector) |
| **D** | [**データ・差分比較**](TOOLS.ja.md#hall-d) | 30 | `D-01` [JSON 整形](https://panetool.com/tools/json-formatter) · `D-03` [テキスト差分比較](https://panetool.com/tools/text-diff) · `D-08` [cURL コード変換](https://panetool.com/tools/curl-to-code) · `D-30` [3ウェイマージ解決](https://panetool.com/tools/three-way-merge-resolver) |
| **E** | [**Web・ネットワーク**](TOOLS.ja.md#hall-e) | 31 | `E-01` [Cron 式解説](https://panetool.com/tools/cron-explainer) · `E-04` [IPv4 / CIDR 計算](https://panetool.com/tools/ipv4-subnet) · `E-08` [Docker Run ↔ Compose](https://panetool.com/tools/docker-run-to-compose) · `E-31` [マウスHz・チャタリング](https://panetool.com/tools/mouse-polling-doubleclick-test) |
| **F** | [**テキスト・正規表現**](TOOLS.ja.md#hall-f) | 31 | `F-01` [正規表現テスター](https://panetool.com/tools/regex-tester) · `F-04` [Markdown エディタ](https://panetool.com/tools/markdown-live-editor) · `F-14` [LLM トークン試算](https://panetool.com/tools/llm-token-counter) · `F-31` [文字拡大器](https://panetool.com/tools/text-magnifier) |

> **[全 318 種の完全一覧を見る →](TOOLS.ja.md)** · または **[panetool.com](https://panetool.com)** で `⌘K` / `Ctrl + K` から検索できます。

---

## キーボードショートカット

| ショートカット | 動作 |
| :--- | :--- |
| `⌘K` / `Ctrl + K` | クイック検索を開く／閉じる（即時解析・計算対応） |
| `⌘V` / `Ctrl + V` | どこでもオムニ貼付 — JWT / 時刻 / 色 / JSON 等の即時解析やファイル振り分け |
| `ドラッグ＆ドロップ` | ファイル／フォルダを自動判別し、読込済みの状態でツールを起動 |
| `Tab` *（オムニ / `⌘K` 内）* | 解析済みテキストをおすすめツールへデータ付きで送る |
| `Alt + T` | ビジュアルスタイルを切替 |
| `Alt + D` | ライト／ダークモードを切替 |
| `Esc` | クイック検索／オムニパネルを閉じる |

---

## お問い合わせ・フィードバック

バグ報告、新しいツールのリクエスト、ご意見・ご感想などは Telegram グループまでお気軽にご参加ください：

- **Telegram：** [https://t.me/+i8FQUwBJl6ZmMzdl](https://t.me/+i8FQUwBJl6ZmMzdl)

<img src="public/panetool-qrcode.svg" alt="PaneTool Telegram QRコード" width="180" />

