<div align="center">

<img src="public/favicon.svg" alt="PaneTool" width="68" height="68" />

# PaneTool

**100% ブラウザ内ローカル完結の日常ツール箱（318 種）—— アップロード不要、登録不要、5 つの視覚世界を瞬時に切替。**

<p>
  <a href="https://panetool.com/?lang=ja"><img src="https://img.shields.io/badge/Live-panetool.com-E11D48?style=flat-square" alt="panetool.com を開く" /></a>
  <img src="https://img.shields.io/badge/%E7%84%A1%E6%96%99%E3%83%84%E3%83%BC%E3%83%AB-318%20%E7%A8%AE-18181B?style=flat-square" alt="318 種の無料ツール" />
  <img src="https://img.shields.io/badge/%E3%83%97%E3%83%A9%E3%82%A4%E3%83%90%E3%82%B7%E3%83%BC-100%25%20%E3%83%AD%E3%83%BC%E3%82%AB%E3%83%AB%20%C2%B7%20%E9%80%81%E4%BF%A1%E3%82%BC%E3%83%AD-059669?style=flat-square" alt="100% ローカル処理" />
  <img src="https://img.shields.io/badge/%E3%82%B9%E3%82%BF%E3%82%A4%E3%83%AB-5%20%E7%A8%AE%E5%88%87%E6%9B%BF-2563EB?style=flat-square" alt="5 つのスタイル" />
  <a href="LICENSE"><img src="https://img.shields.io/badge/%E3%83%A9%E3%82%A4%E3%82%BB%E3%83%B3%E3%82%B9-MIT-7C3AED?style=flat-square" alt="MIT ライセンス" /></a>
</p>

<p>
  <a href="https://panetool.com/?lang=ja"><strong>PaneTool を開く →</strong></a>
  &nbsp;·&nbsp;
  <a href="https://panetool.com/workflows?lang=ja"><strong>画像レシピ連携</strong></a>
  &nbsp;·&nbsp;
  <a href="TOOLS.ja.md"><strong>全 318 ツール一覧</strong></a>
  &nbsp;·&nbsp;
  <a href="https://t.me/+i8FQUwBJl6ZmMzdl"><strong>Telegram グループ</strong></a>
</p>

<p>
  <a href="README.md">English</a> &nbsp;|&nbsp; <a href="README.zh-CN.md">简体中文</a> &nbsp;|&nbsp; <strong>日本語</strong>
</p>

<br />

<a href="https://panetool.com/?theme=nudge&mode=dark&lang=ja">
  <img src="docs/screenshots/hero-nudge-dark.webp" alt="PaneTool — Nudge Dial ダークモード、オムニ入力、318 種のローカルツール" width="100%" />
</a>

*標準スタイル **Nudge Dial（ダーク）** —— マットなオブシディアン筐体、ライブダイヤル時計、オムニ入力バー、318 種のローカルツール。*

</div>

---

## なぜ PaneTool なのか？

多くのオンラインツールはファイルの外部アップロードを要求し、広告やログイン画面、透かし制限だらけで、処理のたびにダウンロードと再アップロードを繰り返す必要があります。PaneTool はそのすべてを、静かで高速な 1 つのタブにまとめました。

| | 一般的なオンラインツール | **PaneTool** |
| :--- | :--- | :--- |
| **プライバシー** | ファイルやトークンをサーバーへ送信 | **100% ブラウザ内で完結**（送信データ 0 B） |
| **利用制限** | 会員登録、待ち時間、透かし・有料壁 | **完全無料・登録不要**、強制透かしなし |
| **ツールへの導線** | 毎回ブックマークや検索で探す | **どこでも `⌘V` 貼付＆ドロップ**で即解析・最適ツールへ直行 |
| **一括・連続処理** | ZIP ダウンロード → 解凍 → 別サイトへ再投入 | **ツールリレー・ローカルフォルダ監視（2 秒自動保存）・レシピ連携** |
| **ビジュアル** | 広告だらけの画一的なカード一覧 | **レイアウト崩れゼロの 5 つの視覚世界**＋ライト／ダーク／システム連動 |

---

## ⚡ どこでも `⌘V` 貼付＆ドロップ —— ツール検索なしで即解析

日常のちょっとした変換や確認のために、318 種からツールを探す必要はありません。

- **その場で即解析（どこでも `⌘V` または `⌘K` へ入力／貼付）** —— **JWT（有効期限判定付き）**、**Unix タイムスタンプ**、**Cron 式（次回 3 回の実行時刻）**、**HEX / RGB / HSL カラー（スウォッチ＆WCAG コントラスト）**、**IPv4 CIDR**、**cURL → `fetch()`**、**URL**、**JSON**、**UUID**、**Base64**、**HTML 実体**、**正規表現**、**数式** をその場で瞬時に解析。`Enter` でコピー、`Tab` でデータ付きのまま該当ツールを開けます。
- **ファイル＆フォルダ自動振り分け** —— 画像、HEIC、SVG、動画、音声、PDF、JSON/CSV/SQL/Markdown、さらには **フォルダ丸ごと** を画面へドロップするだけで最適なツールへ読込済みで直行します（既存のドロップ領域があるページでは邪魔にならない下部ドックへ自動切替）。
- **デスクトップアプリ（PWA）・OS 右クリック起動・アドレスバー検索** —— オフライン対応の独立アプリとしてインストール可能。**Finder / エクスプローラーの右クリック「このアプリで開く → PaneTool」**、**スマホ共有メニュー → PaneTool**（Service Worker で 100% ローカル処理）、**ブラウザアドレスバー検索（OpenSearch）** に対応しています。

<div align="center">
  <img src="docs/screenshots/omni-instant.webp" alt="PaneTool オムニ貼付による JWT 即時デコードモーダル" width="100%" />
  <br />
  <sub><em>ページ上のどこでも <code>⌘V</code>（またはトップページの体験チップをクリック）で即座に解析し、そのままツールへ引き継げます。</em></sub>
</div>

---

## 🎨 5 つの視覚世界、レイアウト崩れゼロ

すべてのスタイルは完全に同一の骨格を共有し、切替時は紙質・枠線・装飾・書体のみを差し替えます。各スタイルとも **ライト**・**ダーク**・**システム連動** に対応（`Alt + T` でスタイル切替、`Alt + D` でダーク切替）。

| **紙墨手絵 · E-Ink Sketch** | **浮世版画 · Ukiyo-e Press** |
| :---: | :---: |
| [![E-Ink Sketch](docs/screenshots/style-eink.webp)](https://panetool.com/?theme=eink&mode=light&lang=ja) | [![Ukiyo-e Press](docs/screenshots/style-ukiyoe.webp)](https://panetool.com/?theme=ukiyoe&mode=light&lang=ja) |
| *ドット方眼 Carta 紙面、手描き二重線と手書き調数字* · [**今すぐ試す →**](https://panetool.com/?theme=eink&mode=light&lang=ja) | *楮紙の風合い、見当コーナー枠、藍と朱の版画調* · [**今すぐ試す →**](https://panetool.com/?theme=ukiyoe&mode=light&lang=ja) |

| **夜猫端末 · ANSI BBS** | **同人カタログ · Doujin Catalog** |
| :---: | :---: |
| [![ANSI BBS](docs/screenshots/style-ansi-bbs.webp)](https://panetool.com/?theme=ansi-bbs&mode=dark&lang=ja) | [![Doujin Catalog](docs/screenshots/tool-catalog-toggle.webp)](https://panetool.com/?theme=doujin&mode=light&lang=ja) |
| *CRT 蛍光シアン、四隅ノード端末枠、コバルト `[括弧]` UI* · [**今すぐ試す →**](https://panetool.com/?theme=ansi-bbs&mode=dark&lang=ja) | *再生新聞紙の質感、ハードオフセット影とミシン目罫線* · [**今すぐ試す →**](https://panetool.com/?theme=doujin&mode=light&lang=ja) |

> **標準スタイル：** [**Nudge Dial · 旋鈕触感**](https://panetool.com/?theme=nudge&mode=dark&lang=ja)（冒頭プレビュー参照）—— マット筐体、立体ピルボタン、目盛り定規。

---

## 🔗 画像レシピ連携・ローカルフォルダ監視・ツールリレー

単発デモではなく、実務の一括処理に耐えるワークベンチです。

<div align="center">
  <a href="https://panetool.com/workflows?theme=nudge&mode=dark&lang=ja">
    <img src="docs/screenshots/workflows-pipeline.webp" alt="PaneTool 画像レシピパイプライン・ローカルフォルダ監視・URL 共有" width="100%" />
  </a>
  <br />
  <sub><em><a href="https://panetool.com/workflows?lang=ja"><strong>画像レシピパイプライン (/workflows)</strong></a> —— 複数ステップの一括処理、ローカルフォルダ自動監視、<code>?recipe=</code> 共有リンクに対応。</em></sub>
</div>

- **マルチステップ画像レシピ（`/workflows`）** —— **リサイズ／クロップ → 色調フィルター → テキスト透かし → EXIF 削除＆圧縮** を 1 本にまとめ、定番 4 プリセットとサーバー不要の `?recipe=...` 共有リンクに対応。
- **ローカルフォルダ直接書き出し＆ 2 秒監視** —— Chrome / Edge でフォルダ丸ごと読み込み、ZIP 解凍不要で `panetool-output/` へ直接保存。**フォルダ監視** をオンにすれば新しい画像を 2 秒ごとに自動処理します（他ブラウザは ZIP 書き出しへ自動フォールバック）。
- **ツール間リレー（再アップロード不要）** —— 圧縮・背景透過・形式変換・リサイズ・透かし・EXIF 削除の結果から **「次のツールへリレー →」** を押すだけで、次の加工へそのまま渡せます。

---

## 🧰 ワンクリック「シーンパック」＆表示カスタマイズ

318 種を毎回絞り込む必要はありません。用途別パックへ 1 クリックで切替可能（サイドバーと `⌘K` も連動）。**設定 → 対応ツール** からカテゴリやツール単位のオン／オフも自在です。

| シーンパック | 主な用途 | ワンクリック起動 |
| :--- | :--- | :--- |
| **開発者** | JSON・JWT・Diff・正規表現・Cron・CIDR・cURL・SQL・Base64 | [**panetool.com/?pack=dev**](https://panetool.com/?pack=dev&lang=ja) |
| **クリエイター** | 画像／動画圧縮、AI 背景透過、GIF 変換、透かし、音声編集 | [**panetool.com/?pack=media**](https://panetool.com/?pack=media&lang=ja) |
| **デザイン・UI** | Tailwind 色階調、メッシュ背景、SVG 最適化、コントラスト、QR | [**panetool.com/?pack=design**](https://panetool.com/?pack=design&lang=ja) |
| **オフィス・PDF** | PDF 電子署名／結合／分割／透かし、OCR、時刻・会議時差 | [**panetool.com/?pack=office**](https://panetool.com/?pack=office&lang=ja) |
| **イベント・抽選** | ルーレット、ダイス、トーナメント表、チーム分け、タイマー | [**panetool.com/?pack=party**](https://panetool.com/?pack=party&lang=ja) |
| **AI・プロンプト** | トークン試算、JSONL 検証、Prompt 解析、OCR、AI 切り抜き | [**panetool.com/?pack=ai**](https://panetool.com/?pack=ai&lang=ja) |

---

## 📦 10 カテゴリ・318 種の無料ローカルツール

**ハードウェア加速動画変換（WebCodecs＋FFmpeg 自動フォールバック）**、**ローカル AI 背景透過**、**ローカル OCR**、**PDF 結合・分割・透かし・電子署名** まですべてブラウザ内で完結します。

| 区画 | カテゴリ | 数 | 主な収録ツール |
| :--- | :--- | :---: | :--- |
| **A** | [**画像・PDF**](TOOLS.ja.md#hall-a) | 48 | `A-01` [画像圧縮](https://panetool.com/tools/image-compressor) · `A-24` [ローカル AI 背景透過](https://panetool.com/tools/image-bg-remover) · `A-25` [ローカル OCR](https://panetool.com/tools/image-ocr) · `A-48` [PDF 電子署名](https://panetool.com/tools/pdf-signature) |
| **V** | [**動画・音声**](TOOLS.ja.md#hall-v) | 28 | `V-01` [動画形式変換](https://panetool.com/tools/video-converter) · `V-04` [動画から GIF](https://panetool.com/tools/video-to-gif) · `V-13` [画面録画](https://panetool.com/tools/screen-recorder) · `V-28` [ブーメラン＆ループ](https://panetool.com/tools/video-boomerang-loop) |
| **R** | [**ランダム・抽選**](TOOLS.ja.md#hall-r) | 28 | `R-01` [ダイスローラー](https://panetool.com/tools/dice-roller) · `R-03` [抽選ルーレット](https://panetool.com/tools/spin-wheel) · `R-11` [トーナメント表](https://panetool.com/tools/tournament-bracket-gen) · `R-28` [迷路＆数独](https://panetool.com/tools/maze-puzzle-generator) |
| **H** | [**デザイン・生成**](TOOLS.ja.md#hall-h) | 32 | `H-03` [ベクター QR](https://panetool.com/tools/qr-code) · `H-12` [Tailwind 色階調](https://panetool.com/tools/tailwind-color-shades) · `H-18` [メッシュ背景](https://panetool.com/tools/css-mesh-gradient) · `H-32` [クイックチャート](https://panetool.com/tools/chart-maker-quick) |
| **G** | [**時刻・タイマー**](TOOLS.ja.md#hall-g) | 30 | `G-01` [Unix 時刻](https://panetool.com/tools/timestamp) · `G-04` [ポモドーロ](https://panetool.com/tools/pomodoro-timer) · `G-11` [会議時差調整](https://panetool.com/tools/meeting-timezone-planner) · `G-30` [年プログレス](https://panetool.com/tools/life-year-progress) |
| **B** | [**暗号・セキュリティ**](TOOLS.ja.md#hall-b) | 30 | `B-01` [ハッシュ生成](https://panetool.com/tools/hash-generator) · `B-04` [JWT 解析](https://panetool.com/tools/jwt-decoder) · `B-06` [AES-256-GCM](https://panetool.com/tools/aes-text-cipher) · `B-30` [CSR 検証](https://panetool.com/tools/csr-generator-inspector) |
| **C** | [**エンコード・進数**](TOOLS.ja.md#hall-c) | 30 | `C-01` [Base64](https://panetool.com/tools/base64-encoder) · `C-03` [URL 解析](https://panetool.com/tools/url-parser) · `C-15` [Protobuf 解析](https://panetool.com/tools/protobuf-raw-decoder) · `C-30` [BSON 解析](https://panetool.com/tools/bson-codec-inspector) |
| **D** | [**データ・差分比較**](TOOLS.ja.md#hall-d) | 30 | `D-01` [JSON 整形](https://panetool.com/tools/json-formatter) · `D-03` [テキスト Diff](https://panetool.com/tools/text-diff) · `D-08` [cURL 変換](https://panetool.com/tools/curl-to-code) · `D-30` [3ウェイマージ](https://panetool.com/tools/three-way-merge-resolver) |
| **E** | [**Web・ネットワーク**](TOOLS.ja.md#hall-e) | 31 | `E-01` [Cron 解析](https://panetool.com/tools/cron-explainer) · `E-04` [IPv4 / CIDR](https://panetool.com/tools/ipv4-subnet) · `E-08` [Docker Compose](https://panetool.com/tools/docker-run-to-compose) · `E-31` [マウスHz測定](https://panetool.com/tools/mouse-polling-doubleclick-test) |
| **F** | [**テキスト・正規表現**](TOOLS.ja.md#hall-f) | 31 | `F-01` [正規表現テスト](https://panetool.com/tools/regex-tester) · `F-04` [Markdown](https://panetool.com/tools/markdown-live-editor) · `F-14` [LLM トークン](https://panetool.com/tools/llm-token-counter) · `F-31` [文字拡大器](https://panetool.com/tools/text-magnifier) |

> **[全 318 種の完全カタログを見る →](TOOLS.ja.md)** · **English / 简体中文 / 日本語** の 3 言語切替と多言語検索に対応。

---

## ⌨️ キーボードショートカット

| ショートカット | 動作 |
| :--- | :--- |
| `⌘K` / `Ctrl + K` | クイック検索を開く（ツール検索・即時解析・数式計算に対応） |
| `⌘V` / `Ctrl + V` | どこでもオムニ貼付 — JWT / 時刻 / 色 / JSON の即解析やファイル振り分け |
| `ドラッグ＆ドロップ` | ファイル／フォルダを自動判別し、読込済みの状態でツールを起動 |
| `Tab` *（オムニ / `⌘K` 内）* | 解析済みテキストをおすすめツールへデータ付きで送る |
| `Alt + T` | 5 つのビジュアルスタイルを循環切替 |
| `Alt + D` | ライト／ダークモードを切替 |
| `Esc` | クイック検索／オムニパネルを閉じる |

---

## 💬 コミュニティ・フィードバック

バグ報告、新しいツールのリクエスト、おすすめの使い方などは Telegram グループへお気軽にご参加ください：

- **Telegram：** [https://t.me/+i8FQUwBJl6ZmMzdl](https://t.me/+i8FQUwBJl6ZmMzdl)

<img src="public/panetool-qrcode.svg" alt="PaneTool Telegram QRコード" width="160" />

---

## 📄 ライセンス

[MIT License](LICENSE) の下で公開されています。
