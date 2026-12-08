import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Extract emails, URLs, IPv4 addresses, phone numbers, domain names, hex color codes, and hashtags in bulk from unstructured text, server logs, HTML, or email threads. Supports automatic deduplication, alphabetical sorting, case normalization, and export as plain lines, CSV, or JSON.',
    specs: [
      {
        label: '7 Built-In Entity Extractors',
        value: 'Live badge counts across Emails, URLs, IPv4 addresses, Phones, Domains, Hex Colors, and Hashtags',
      },
      {
        label: 'Clean & Normalize Results',
        value: 'Toggle deduplication, A→Z alphabetical sorting, and lowercase normalization with duplicate count telemetry',
      },
      {
        label: 'Multi-Format Export',
        value: 'Format extracted entities as newline-separated text (.txt), quoted CSV (.csv), or JSON arrays (.json) with direct download',
      },
      {
        label: 'Private Local Extraction',
        value: 'Process sensitive customer lists, server access logs, and internal emails 100% locally in your browser',
      },
    ],
  },
  'zh-CN': {
    summary:
      '从杂乱文本、服务器日志、网页源码或邮件往来中一键批量提取邮箱、网址 URL、IPv4 地址、手机号/电话、域名、十六进制色值与 #话题标签。支持实时统计各类数量、自动去重排序、统一小写，并可导出为纯文本行、CSV 或 JSON 数组。',
    specs: [
      {
        label: '7 类常见实体一键切换',
        value: '实时扫描并标出邮箱、URL、IPv4、电话号码、域名、Hex 色值与 #标签的命中总数，点击即切',
      },
      {
        label: '清洗、去重与排序',
        value: '支持一键去重、按字母升序排列与统一小写化，并自动统计发现的重复项数量',
      },
      {
        label: '多格式导出下载',
        value: '支持以逐行纯文本 (.txt)、标准 CSV (.csv) 或 JSON 数组 (.json) 格式一键复制或保存文件',
      },
      {
        label: '敏感数据纯本地提取',
        value: '客户名单、运维日志与内部邮件完全在浏览器本地正则解析，绝不上传至任何外部服务',
      },
    ],
  },
  ja: {
    summary:
      '雑多なテキスト・サーバーログ・HTML・メール本文からメールアドレス、URL、IPv4、電話番号、ドメイン、HEX カラー、ハッシュタグを一括抽出するローカルツール。重複除去・昇順ソート・小文字化に対応し、テキスト・CSV・JSON 形式で出力できます。',
    specs: [
      {
        label: '7種類のエンティティ抽出',
        value: 'メール・URL・IPv4・電話番号・ドメイン・HEXカラー・ハッシュタグの検出件数をリアルタイム集計して切替',
      },
      {
        label: '重複除去＆整形オプション',
        value: '重複排除・アルファベット順ソート・小文字統一をトグル操作で即座に適用可能',
      },
      {
        label: 'TXT / CSV / JSON 出力',
        value: '改行リスト・CSV・JSON 配列の3形式でコピーまたはファイルダウンロードに対応',
      },
      {
        label: '完全ローカル処理で安心',
        value: '顧客リストや社内ログなどの機密データもブラウザ内だけで安全に抽出できます',
      },
    ],
  },
}

export default guide
