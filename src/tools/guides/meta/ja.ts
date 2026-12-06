import type { GuideMetaBundle } from '../types'

export const JA_GUIDE_META: GuideMetaBundle = {
  labels: {
    capabilitiesEyebrow: "仕様一覧",
    capabilitiesTitle: "主な機能",
    howToEyebrow: "使い方",
    howToTitle: "操作手順",
    categoryCapabilitiesEyebrow: "カテゴリ概要",
    categoryCapabilitiesTitle: "対応機能まとめ",
    noteLabel: "ヒント",
  },
  categories: {
    images: {
      summary: "圧縮・形式変換・リサイズ・トリミング・フィルター・透かし・Favicon作成・配色抽出・EXIF削除までを完結できる10種のブラウザ完結画像ツール。",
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
      summary: "WebCodecs ハードウェア支援と FFmpeg.wasm 自動フォールバックを組み合わせた、10種のローカル完結動画ツール群。",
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
      summary: "Base64・URL解析・BigInt任意進数変換・WCAGコントラスト比付きカラー変換を瞬時に実行できるエンコードツール集。",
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
          label: "カラー",
          value: "HEX, RGB, HSL, CMYK + WCAG AA/AAA 判定",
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
      summary: "カウントダウンタイマー、全画面フリップ時計、ポモドーロ、ストップウォッチ、世界時計、目覚まし、HIIT インターバル、日数・勤務時間計算、Unix タイムスタンプ、SVG QR 生成をまとめた 11 種のローカルツール群。",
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
