import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary: "Generates cryptographically random UUID v4, time-sortable UUID v7, and compact NanoIDs individually or in batches.",
    specs: [
      {
        label: "ID Types",
        value: "UUID v4, time-ordered UUID v7, NanoID",
      },
      {
        label: "Batch Mode",
        value: "Single or bulk generation with one-click copy",
      },
      {
        label: "Randomness",
        value: "Hardware-backed crypto.getRandomValues()",
      },
      {
        label: "Formatting",
        value: "Toggle hyphens, uppercase & custom lengths",
      },
    ],
    note: "Prefer UUID v7 for database primary keys to preserve chronological B-tree index locality.",
  },
  'zh-CN': {
    summary: "一键单个或批量生成密码学安全的 UUID v4、按时间递增的 UUID v7 以及轻量 NanoID。",
    specs: [
      {
        label: "标识类型",
        value: "UUID v4、时间有序 UUID v7、NanoID",
      },
      {
        label: "批量生成",
        value: "支持单条或批量生成并一键全部复制",
      },
      {
        label: "随机源",
        value: "基于 crypto.getRandomValues() 密码学随机数",
      },
      {
        label: "格式选项",
        value: "可选连字符、大写与自定义长度",
      },
    ],
    note: "数据库主键推荐选用 UUID v7，兼具全局唯一性与时间递增的 B-Tree 索引局部性。",
  },
  ja: {
    summary: "暗号論的に安全なUUID v4、時系列ソート可能なUUID v7、NanoIDを単発または一括で生成します。",
    specs: [
      {
        label: "ID種別",
        value: "UUID v4、時系列順 UUID v7、NanoID",
      },
      {
        label: "一括生成",
        value: "1件〜複数件をワンクリック生成・一括コピー",
      },
      {
        label: "乱数源",
        value: "crypto.getRandomValues() による暗号論的乱数",
      },
      {
        label: "書式調整",
        value: "ハイフン有無・大文字化・長さ指定",
      },
    ],
    note: "DB主キーには B-Tree インデックス効率の良い時系列順 UUID v7 が推奨されます。",
  },
}

export default guide
