import type { GuideMetaBundle } from '../types'

export const JA_GUIDE_META: GuideMetaBundle = {
  labels: {
    capabilitiesEyebrow: "仕様一覧",
    capabilitiesTitle: "主な機能",
    howToEyebrow: "使い方",
    howToTitle: "操作手順",
    faqEyebrow: "よくある質問",
    faqTitle: "Q&A",
    categoryCapabilitiesEyebrow: "カテゴリ概要",
    categoryCapabilitiesTitle: "対応機能まとめ",
    noteLabel: "ヒント",
  },
  categories: {
    images: {
      summary: "圧縮・形式変換・リサイズ・トリミング・フィルター・透かし・OCR・AI背景透過・Favicon作成・配色抽出・EXIF削除までを完結できるブラウザ完結画像ツール群。",
      specs: [
        {
          label: "対応形式",
          value: "PNG, JPEG, WebP, AVIF, BMP, SVG, ICO",
        },
        {
          label: "処理エンジン",
          value: "100% ブラウザ Canvas / Web API",
        },
        {
          label: "出力品質",
          value: "元解像度対応・一括書き出し・透かしなし",
        },
        {
          label: "プライバシー",
          value: "サーバー送信ゼロ（端末内のみで処理）",
        },
      ],
    },
    videos: {
      summary: "WebCodecs ハードウェア支援と FFmpeg.wasm 自動フォールバックを組み合わせた、ローカル完結動画ツール群。",
      specs: [
        {
          label: "対応コンテナ",
          value: "MP4, WebM, MOV, MKV, AVI, GIF および音声",
        },
        {
          label: "デュアルエンジン",
          value: "WebCodecs（Mediabunny）+ FFmpeg.wasm 自動切替",
        },
        {
          label: "対応ワークフロー",
          value: "変換・圧縮・切り出し・クロップ・連番ZIP・GIF・音声抽出",
        },
        {
          label: "プライバシー",
          value: "ブラウザ内完結・アップロード容量制限や待ち時間なし",
        },
      ],
    },
    random: {
      summary: "Web Crypto CSPRNG を採用したランダム・抽選・確率検証ツール群。多面体ダイス、コイントス、ルーレット、名前抽選、チーム分け、トランプ、おみくじ、乱数、ロト番号、ガチャ検証を網羅。",
      specs: [
        {
          label: "乱数品質",
          value: "Web Crypto CSPRNG＋棄却サンプリングで偏りゼロ",
        },
        {
          label: "対話ツール",
          value: "TRPG ダイス式、コイントス、SVG ルーレット、トランプ山札",
        },
        {
          label: "確率・統計",
          value: "一様／正規分布乱数、ロトプリセット、10,000回ガチャ検証",
        },
        {
          label: "音声・全画面",
          value: "オフライン Web Audio 効果音・全画面ルーレット対応",
        },
      ],
    },
    generators: {
      summary: "配色パレット生成、WCAG カラー変換、ベクター SVG QR コード、モックデータ、ランダム単語・絵文字、ランダム日時・座標をまとめたクリエイティブ／開発生成ツール群。",
      specs: [
        {
          label: "カラー・QR",
          value: "配色ルール生成、HEX/RGB/HSL/CMYK コントラスト検証、SVG QR",
        },
        {
          label: "モックデータ",
          value: "カスタムスキーマから JSON / CSV / SQL / Markdown を生成",
        },
        {
          label: "単語・座標",
          value: "英単語・漢字・絵文字バッチ生成、期間指定日時と球面一様座標",
        },
        {
          label: "動作方式",
          value: "100% ローカル処理・ワンクリックコピー＆ファイル出力",
        },
      ],
    },
    crypto: {
      summary: "Web Crypto API ベースのローカル暗号・セキュリティツール。ハッシュ計算、UUID/NanoID、パスワード生成、JWT解析、HMAC署名に対応。",
      specs: [
        {
          label: "アルゴリズム",
          value: "MD5, SHA-1/256/384/512, HMAC, CSPRNG",
        },
        {
          label: "ID 生成",
          value: "UUID v4、時系列順 UUID v7、NanoID",
        },
        {
          label: "トークン解析",
          value: "JWT ヘッダー・ペイロード・有効期限確認",
        },
        {
          label: "安全性",
          value: "秘密鍵やトークンはブラウザメモリ外へ一切送信されません",
        },
      ],
    },
    encoders: {
      summary: "UTF-8 Base64・URL 解析・BigInt 任意進数変換をローカルで高速に処理できるエンコードツール集。",
      specs: [
        {
          label: "エンコード",
          value: "UTF-8 Base64, Base64URL, Data URI, URI 変換",
        },
        {
          label: "進数変換",
          value: "BigInt 2/8/10/16進および2〜36進数",
        },
        {
          label: "URL 解析",
          value: "パス構成・クエリパラメータの分解と即座の変換",
        },
        {
          label: "動作方式",
          value: "ローカル即時計算・外部通信ゼロ",
        },
      ],
    },
    data: {
      summary: "JSON整形・検証、JSON/YAML/CSV相互変換、行単位・単語単位のテキスト/コード差分比較をローカルで安全に実行。",
      specs: [
        {
          label: "対応形式",
          value: "JSON, YAML, CSV, テキスト・ソースコード",
        },
        {
          label: "整形機能",
          value: "インデント整形・圧縮・キー並び替え・構文検証",
        },
        {
          label: "差分表示",
          value: "並列行比較およびインライン単語ハイライト",
        },
        {
          label: "プライバシー",
          value: "本番設定やログも安全に貼り付け可能（送信ゼロ）",
        },
      ],
    },
    web: {
      summary: "Cron式の自然言語解説、HTTPステータス検索、Unix chmod権限計算、IPv4 CIDRサブネット計算をオフライン対応で提供。",
      specs: [
        {
          label: "スケジュール",
          value: "5フィールド Cron 解析と次回実行時刻プレビュー",
        },
        {
          label: "HTTP / Unix",
          value: "RFC 1xx–5xx 検索と8進数/シンボル chmod",
        },
        {
          label: "ネットワーク",
          value: "IPv4/CIDR ネットワーク・ブロードキャスト・ホスト範囲",
        },
        {
          label: "動作方式",
          value: "ローカル決定論計算・オフライン利用可",
        },
      ],
    },
    text: {
      summary: "正規表現のライブ検証、各種命名規則変換とUTF-8バイト数計測、URLスラッグ・ダミー文章生成を高速に実行。",
      specs: [
        {
          label: "正規表現",
          value: "ライブハイライト・キャプチャグループ・置換プレビュー",
        },
        {
          label: "ケース変換",
          value: "camelCase, snake_case, kebab-case, PascalCase",
        },
        {
          label: "公開補助",
          value: "SEO向け URL スラッグと段落ダミーテキスト生成",
        },
        {
          label: "動作方式",
          value: "入力と同時にローカルでリアルタイム更新",
        },
      ],
    },
    time: {
      summary: "カウントダウンタイマー、全画面フリップ時計、ポモドーロ、ストップウォッチ、世界時計、目覚まし、HIIT インターバル、日数・勤務時間計算、Unix タイムスタンプをまとめたローカル時計・タイマー群。",
      specs: [
        {
          label: "タイマー・時計",
          value: "複数タイマー、全画面フリップ／アナログ時計、ポモドーロ、秒表、HIIT、アラーム",
        },
        {
          label: "時差・日付計算",
          value: "24時間世界時計スライダー、営業日・日数計算、複数時間＆勤務時間集計",
        },
        {
          label: "音声・全画面",
          value: "ローカル Web Audio 合成アラーム／環境音、全画面モード＆スリープ防止",
        },
        {
          label: "プライバシー",
          value: "すべてブラウザ内で完結し、設定はローカルに保存",
        },
      ],
    },
  },
}
