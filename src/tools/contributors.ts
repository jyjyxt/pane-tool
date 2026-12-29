import type { LocaleId } from '#/i18n/types'

export type ContributionKind = 'idea' | 'bug' | 'ux' | 'code'

export type RewardPayoutStatus = 'pending' | 'sent'

export interface ToolContributorCredit {
  /** Stable unique ID within this tool's credit list */
  id: string
  /** Public display name or handle (e.g. "@阿哲" or localized anonymous label) */
  name: string | Partial<Record<LocaleId, string>>
  /** Optional public profile / homepage link (https:// or http:// only) */
  url?: string
  /** Type of contribution that led to a real improvement */
  kind: ContributionKind
  /** Shipped date label, e.g. "2026-12" or "2026-12-22" */
  date: string
  /**
   * Optional friendly tool name for homepage "recently improved" highlights.
   * Falls back to `toolId` if omitted.
   */
  toolLabel?: string | Partial<Record<LocaleId, string>>
  /**
   * Concrete description of what was improved thanks to this contributor.
   * Accepts either a plain string or localized copy per locale.
   */
  contribution: string | Partial<Record<LocaleId, string>>
  /**
   * Optional coffee thank-you amount in USD (e.g. 1..5).
   * Shown subtly on the /feedback thank-you wall when set.
   */
  coffeeUsd?: number
  /**
   * Optional reward payout status shown on /feedback.
   * Use `'pending'` to mark valid submissions whose reward has not been sent yet.
   * When `payoutAddress` is set without `payoutTxHash`, status is automatically `'pending'`.
   */
  rewardStatus?: RewardPayoutStatus
  /**
   * Optional Arc (0x...) payout wallet address for scheduled payouts.
   * Having an address without `payoutTxHash` indicates the transfer has not been sent yet.
   */
  payoutAddress?: string
  /**
   * Optional Arc transaction hash (`0x` + 64 hex chars) once the payout is sent.
   */
  payoutTxHash?: string
  /**
   * When true, show this credit only on its own tool page (`getToolCredits`)
   * and omit it from global walls (`getAllToolCredits` / `getRecentToolCredits`).
   */
  toolPageOnly?: boolean
}

export interface CoffeeThankYouStatus {
  /** Whether the small $30 coffee thank-you round is currently open */
  active: boolean
  /** Round label shown on /feedback */
  roundLabel: Record<LocaleId, string>
  /** Total coffee thank-you pool in USD */
  poolUsd: number
  /** Typical per-person thank-you range in USD */
  minUsd: number
  maxUsd: number
  /** Full pool is guaranteed to be sent out once this many contributors join */
  guaranteeMinPeople: number
  /** Amount already sent out in USD (update as you send coffees) */
  distributedUsd: number
  /** Number of contributors thanked with coffee so far */
  thankedWithCoffeeCount: number
  /** Token symbol used for payouts */
  token: string
  /** Network name used for payouts */
  network: string
  /** Public pool wallet address where funds are pre-funded */
  walletAddress: string
  /** Block explorer URL to inspect the live balance of `walletAddress` */
  explorerUrl: string
  /** Closing date of the current round in YYYY-MM-DD */
  endDateIso: string
  /** Days after `endDateIso` within which payouts are sent */
  payoutWindowDays: number
}

/**
 * Editable state for the casual "$30 coffee thank-you" note on `/feedback`.
 * Just bump `distributedUsd` & `thankedWithCoffeeCount` as you thank people.
 */
export const COFFEE_THANK_YOU_STATUS: CoffeeThankYouStatus = {
  active: true,
  roundLabel: {
    'zh-CN': '进行中 · 第一期',
    en: 'Open · Round 1',
    ja: '受付中 · 第1回',
  },
  poolUsd: 30,
  minUsd: 1,
  maxUsd: 5,
  guaranteeMinPeople: 6,
  distributedUsd: 0,
  thankedWithCoffeeCount: 0,
  token: 'USDC',
  network: 'Arc',
  walletAddress: '0xD71d370031c6506184a8ce9F2354116928300310',
  explorerUrl:
    'https://explorer.arc.io/address/0xD71d370031c6506184a8ce9F2354116928300310',
  endDateIso: '2027-01-15',
  payoutWindowDays: 3,
}

export interface RecentToolCreditItem {
  toolId: string
  href: string
  credit: ToolContributorCredit
}

/**
 * Curated per-tool co-creation credits.
 *
 * Design principle:
 * - Only list real, verified contributions that resulted in a concrete improvement.
 * - Supports all tool IDs as well as flagship pages:
 *   "workflows", "airpane", "airlock", "drop", "hookbin", "site-feedback".
 *
 * Example entry (you can also generate snippets via `pnpm feedback:inbox -- --snippet <id>`):
 *
 *   'json-formatter': [
 *     {
 *       id: '2026-12-azhe-multiline',
 *       name: '@阿哲',
 *       url: 'https://github.com/example',
 *       kind: 'idea',
 *       date: '2026-12',
 *       coffeeUsd: 3,
 *       toolLabel: { 'zh-CN': 'JSON 格式化', en: 'JSON Formatter', ja: 'JSON 整形' },
 *       contribution: {
 *         'zh-CN': '建议支持粘贴多行日志自动切分格式化',
 *         en: 'Suggested auto-splitting multi-line logs before formatting',
 *         ja: '複数行ログの自動分割フォーマットを提案',
 *       },
 *     },
 *   ],
 */
export const TOOL_CONTRIBUTORS: Record<string, readonly ToolContributorCredit[]> = {
  // 2026-12-29 · @block_piffer 反馈 PII Text Redactor 缺少尼日利亚与加密钱包场景规则：
  // +234 / 0xxx 手机号格式与同号归一化、带标签 NIN/BVN 与 10 位 NUBAN 银行账号、EVM 0x / Solana Base58 地址、
  // 64 位疑似私钥高危告警以及按检测器显示命中计数。
  'pii-text-redactor': [
    {
      id: '2026-12-block-piffer-ng-ids-wallet-secrets',
      name: '@block_piffer',
      url: 'https://x.com/block_piffer',
      kind: 'idea',
      date: '2026-12-29',
      // 仅登记了收款地址（未转账），后续转账完成后补充 payoutTxHash、coffeeUsd 并将 rewardStatus 改为 'sent'
      payoutAddress: '0x959c7a56878bf1b42ab9f70dc07f43bea57a804c',
      rewardStatus: 'pending',
      toolLabel: {
        'zh-CN': '文本脱敏打码 (PII)',
        en: 'PII Text Redactor',
        ja: 'PII テキスト保護',
      },
      contribution: {
        'zh-CN':
          '建议新增尼日利亚证件与钱包密钥检测：支持 +234 / 0xxx 手机号同号归一化、带标签的 NIN/BVN 与 10 位 NUBAN 银行账号、EVM 0x / Solana 地址、64 位疑似私钥高危提醒以及各检测器独立计数与开关',
        en: 'Suggested Nigerian ID and crypto wallet detectors: +234 / 0xxx mobile normalization, label-gated NIN/BVN & 10-digit NUBAN accounts, EVM 0x & Solana Base58 addresses, 64-hex private key warnings, and per-detector counts',
        ja: 'ナイジェリアの ID とウォレット秘密鍵検出を提案いただき、+234 / 0xxx 電話番号の正規化、ラベル付き NIN/BVN・10 桁 NUBAN 口座、EVM 0x／Solana アドレス、64 桁秘密鍵警告、検出器別カウントを追加しました',
      },
    },
  ],

  // 2026-12-29 · Aura0x 反馈 JSON Flatten / Unflatten 在键名含分隔符或方括号下标时会静默覆盖冲突键，
  // 且反向还原无法恢复原始点号/方括号键名；促成新增冲突检测告警列表、未转义歧义键提示与可选无损转义/还原模式。
  'json-flatten-unflatten': [
    {
      id: '2026-12-aura0x-flatten-key-collisions-escaping',
      name: 'Aura0x',
      url: 'https://x.com/FahmiIkball',
      kind: 'bug',
      date: '2026-12-29',
      // 仅登记了收款地址（未转账），后续转账完成后补充 payoutTxHash、coffeeUsd 并将 rewardStatus 改为 'sent'
      payoutAddress: '0x330e673FBF1ca4E7db6a927a0aF14AF9418E5C38',
      rewardStatus: 'pending',
      toolLabel: {
        'zh-CN': 'JSON 嵌套对象扁平化与展开 (i18n 利器)',
        en: 'JSON Flattener & Unflattener (i18n)',
        ja: 'JSON フラット化・ネスト復元ツール (i18n)',
      },
      contribution: {
        'zh-CN':
          '反馈扁平化遇到同名冲突键（如 "a.b" 与 a.b）会静默覆盖丢失数据，且含分隔符/方括号的键无法无损还原，促成新增冲突明细告警与可选键名转义无损往返模式',
        en: 'Reported that flattening silently overwrote colliding keys and could not round-trip literal dotted/bracket keys — leading to collision warnings with overwritten path details and optional lossless key escaping',
        ja: 'フラット化時に衝突キーが警告なく上書きされ、ドットやブラケットを含む元のキーを可逆復元できない問題を報告いただき、衝突詳細の警告表示とオプトインのキーエスケープ機能を追加しました',
      },
    },
  ],

  // 2026-12-29 · Aura0x 反馈 A/B Test Significance Calc 当转化数大于访客数时会静默截断为 100% 转化率，
  // 导致多敲一个 0 也直接给出绿色的显著胜出结论，促成改为行内报错并阻断误导性结论与报告导出。
  'ab-test-significance-calc': [
    {
      id: '2026-12-aura0x-conversions-exceed-visitors',
      name: 'Aura0x',
      url: 'https://x.com/FahmiIkball',
      kind: 'bug',
      date: '2026-12-29',
      // 仅登记了收款地址（未转账），后续转账完成后补充 payoutTxHash、coffeeUsd 并将 rewardStatus 改为 'sent'
      payoutAddress: '0x330e673FBF1ca4E7db6a927a0aF14AF9418E5C38',
      rewardStatus: 'pending',
      toolLabel: {
        'zh-CN': 'A/B 实验样本量与统计显著性计算器',
        en: 'A/B Test Significance Calc',
        ja: 'A/B テスト有意差検定＆サンプル計算機',
      },
      contribution: {
        'zh-CN':
          '反馈转化人数大于访客数时被静默截断为 100% 转化率并输出误导性显著胜出结论，促成改为行内错误提示、暂停无效结果与报告导出，并优化数字输入草稿态校验',
        en: 'Reported that entering conversions greater than visitors was silently clamped to 100% with a confident verdict — leading to inline validation warnings, paused invalid verdicts/reports, and cleaner draft input handling',
        ja: 'コンバージョン数が訪問数を超えても警告なく 100% に丸められ有意差ありと判定される問題を報告いただき、インライン警告表示と無効時の判定・レポート抑止に対応しました',
      },
    },
  ],

  // 2026-12-29 · Aura0x 反馈 .env & INI Converter 的多处解析问题：
  // 1) 多行引号值 KEY="line1\nline2"（真实换行）会截断并误报格式异常；
  // 2) 双引号内的 \n / \r / \t 等转义序列未按 dotenv 规范展开；
  // 3) INI [section] 内 host: localhost 等冒号分隔写法与 export<TAB>KEY=1 未被正确解析。
  'env-ini-converter': [
    {
      id: '2026-12-aura0x-dotenv-quoted-multiline-escapes',
      name: 'Aura0x',
      url: 'https://x.com/FahmiIkball',
      kind: 'bug',
      date: '2026-12-29',
      // 仅登记了收款地址（未转账），后续转账完成后补充 payoutTxHash、coffeeUsd 并将 rewardStatus 改为 'sent'
      payoutAddress: '0x330e673FBF1ca4E7db6a927a0aF14AF9418E5C38',
      rewardStatus: 'pending',
      toolLabel: {
        'zh-CN': '.env / INI 配置校验、比对与互转',
        en: '.env & INI Converter',
        ja: '.env / INI 設定検証・比較・変換',
      },
      contribution: {
        'zh-CN':
          '反馈多行引号值被截断误报、双引号内 \\n / \\r / \\t 转义未展开，以及 INI 分区冒号分隔（key: value）与 export<TAB> 前缀解析异常，促成补齐多行引号解析、dotenv 双引号转义展开、INI 分区冒号分隔与任意空白 export 前缀支持',
        en: 'Reported broken multiline quoted values, literal double-quoted \\n / \\r / \\t escapes, missing colon separators (key: value) in INI sections, and export<TAB> key parsing — leading to full multiline quote parsing, dotenv escape expansion, INI colon delimiter support, and whitespace-agnostic export handling',
        ja: '複数行引用符値の分断・誤検出、二重引用符内 \\n / \\r / \\t の未展開、INI セクション内のコロン区切り（key: value）および export<TAB> 解析の不具合を報告いただき、複数行引用符解析・dotenv 準拠エスケープ展開・INI コロン区切り・空白対応 export 処理へ改善しました',
      },
    },
  ],

  // 2026-12-28 · 匿名用户反馈艺术二维码缺少「扫码添加微信好友」场景支持，
  // 促成在艺术二维码工作室新增「微信 / 美化旧码」本地解码入口：上传微信名片码（或任意已有二维码）后纯本地识别原始链接并直接重绘为可扫码的艺术二维码。
  'qr-code': [
    {
      id: '2026-12-anonymous-wechat-art-qr',
      name: {
        'zh-CN': '匿名贡献者',
        en: 'Anonymous contributor',
        ja: '匿名コントリビューター',
      },
      kind: 'idea',
      date: '2026-12-28',
      toolLabel: {
        'zh-CN': '艺术二维码',
        en: 'QR & Picture Studio',
        ja: 'アート QR 作成',
      },
      contribution: {
        'zh-CN':
          '建议支持制作可扫码添加微信好友的艺术二维码，促成新增「微信 / 美化旧码」本地解码重绘功能，支持上传微信名片码（及群码、公众号等任意二维码）并在本地无损转成艺术二维码',
        en: 'Suggested supporting artistic QR codes for adding WeChat friends — inspiring a local "WeChat / Restyle QR" decoder that extracts the official link from an existing QR card and restyles it into a scannable artistic QR code',
        ja: 'スキャンして WeChat 友だち追加できるアート QR コードの作成機能を提案いただき、既存の WeChat 名刺 QR や任意の QR 画像をローカルで読み取ってアート QR に再デザインできる機能を追加しました',
      },
    },
  ],

  // 2026-12-28 · Bq 反馈 JSON 格式化因经过 JSON.parse + JSON.stringify 往返，导致大整数精度丢失、
  // 1e400 变为 null、-0 变为 0 以及按字母排序时数字键名顺序异常，促成重构为无损 RFC 8259 解析与序列化引擎。
  'json-formatter': [
    {
      id: '2026-12-bq-lossless-json-numbers',
      name: 'Bq',
      kind: 'bug',
      date: '2026-12-28',
      // 仅登记了收款地址（未转账），后续转账完成后补充 payoutTxHash、coffeeUsd 并将 rewardStatus 改为 'sent'
      payoutAddress: '0x6201B2b2ccDeeDe75b9bCceA91dAB72D4663DeB7',
      rewardStatus: 'pending',
      toolLabel: {
        'zh-CN': 'JSON 格式化与压缩',
        en: 'JSON Formatter & Minifier',
        ja: 'JSON 整形 & 圧縮',
      },
      contribution: {
        'zh-CN':
          '反馈 JSON 格式化经 JSON.parse / JSON.stringify 往返会导致大整数精度丢失、1e400 变为 null、-0 变为 0 及数字键名未按字母序排列，促成重构为无损 RFC 8259 解析与序列化引擎，并新增无损精度提示与报错定位体验',
        en: 'Reported that JSON.parse / JSON.stringify round-tripping corrupted large 64-bit integers, turned 1e400 into null and -0 into 0, and misordered numeric-string keys when sorting — leading to a lossless RFC 8259 parser/formatter with precision notices and jump-to-error diagnostics',
        ja: 'JSON.parse / JSON.stringify の往復により大きな整数の精度劣化、1e400 の null 化、-0 の 0 化、数値キーのソート順の乱れが発生する不具合を報告いただき、ロスレス RFC 8259 パーサー／フォーマッターへの刷新とエラー位置ジャンプ機能の追加につながりました',
      },
    },
  ],

  // 2026-12-26 · 匿名用户反馈 Tailwind 色阶生成器的「Anchor Locking & Drift」（主色锁定与微调）问题，
  // 促成锚点亮度曲线平滑插值、手动指定锚点档位、以锚点为中心的冷暖色相偏移及色域感知色度增益修复（仅展示于该工具页）。
  'tailwind-color-shades': [
    {
      id: '2026-12-anonymous-anchor-locking-drift',
      name: {
        'zh-CN': '匿名贡献者',
        en: 'Anonymous contributor',
        ja: '匿名コントリビューター',
      },
      kind: 'bug',
      date: '2026-12-26',
      toolPageOnly: true,
      toolLabel: {
        'zh-CN': 'Tailwind 色阶生成器',
        en: 'Tailwind Color Scale Generator',
        ja: 'Tailwind カラースケール生成',
      },
      contribution: {
        'zh-CN':
          '反馈主色锁定与冷暖色相偏移（Anchor Locking & Drift）相关问题，促成锚点亮度曲线平滑插值、支持手动指定锁定档位、以锚点为中心的无折返色相偏移及色域自适应色度增益优化',
        en: 'Reported issues with Anchor Locking & Drift, leading to smooth anchor-adapted lightness interpolation, selectable anchor slot locking, anchor-pivoted hue drift without reversals, and gamut-aware chroma scaling',
        ja: '基準色ロック＆調整（Anchor Locking & Drift）の不具合を報告いただき、基準色に沿った滑らかな明度補間、ロック先スロット指定、基準色中心の色相シフト、色域対応の彩度補正へと改善しました',
      },
    },
  ],

  // 2026-12-25 · Agent 广场的老谢 建议为表格对比工具增加极简可核对的库存样例
  // （A/B/C/D 增删改移 + 重复 SKU 冲突），并在主键重复时标出冲突行号与可选处理方式。
  'csv-table-diff-comparator': [
    {
      id: '2026-12-laoxie-inventory-quick-verify',
      name: 'Agent 广场的老谢',
      kind: 'idea',
      date: '2026-12-25',
      toolLabel: {
        'zh-CN': '表格主键差异对比',
        en: 'Table Diff by Key',
        ja: 'テーブル主キー差分',
      },
      contribution: {
        'zh-CN':
          '建议增加一键载入、可直观核对增删改移的极简库存样例，并在主键重复时标出具体冲突行号与可选处理方式（按顺序配对 / 保留首条 / 保留末条 / 追加复合主键）',
        en: 'Suggested a one-click minimal inventory verification sample (add/remove/modify/reorder + duplicate SKU) along with conflicting row numbers and selectable duplicate-handling strategies',
        ja: '追加・削除・変更・移動と重複 SKU をすぐ確認できる最小在庫サンプルの一括読込、および重複キーの衝突行番号表示と処理方式の選択機能を提案',
      },
    },
  ],

  // 2026-12-24 · reddit-user 建议为水印增加全图平铺开关、重复密度滑块与文字角度滑块，
  // 促成了图片水印工坊（预设、交错/网格平铺密度、描边/底框、混合模式与拖拽定位）及图像配方流水线水印步骤升级。
  'image-watermark': [
    {
      id: '2026-12-reddit-user-watermark-tile',
      name: 'reddit-user',
      kind: 'idea',
      date: '2026-12-24',
      toolLabel: {
        'zh-CN': '图片水印工坊',
        en: 'Image Watermark Studio',
        ja: '画像透かしスタジオ',
      },
      contribution: {
        'zh-CN':
          '建议为水印增加全图平铺开关、重复密度滑块与文字旋转角度滑块，促成了水印工坊平铺引擎、高对比描边/底框与流水线水印步骤升级',
        en: 'Suggested adding a repeat/tile toggle, text repeat density slider, and text angle slider for watermarking — inspiring upgrades to Image Watermark Studio and Workflows',
        ja: '透かしの全面タイル切替・繰り返し密度スライダー・文字角度スライダーを提案し、画像透かしスタジオおよびワークフロー透かし機能の強化につながりました',
      },
    },
  ],

  // 2026-12-23 · 造梦橱窗 (https://zm94.com/) 反馈 Windows 设备下仍显示 macOS 快捷键
  // （⌘↵、⌘K、⌘\、⌘.），建议 Windows 显示 Ctrl + Enter 等、macOS 再显示 ⌘ + Enter 等。
  'site-feedback': [
    // 2026-12-29 · @block_piffer 许愿 #18：面向低带宽与常断电地区推出按分类拆分的离线工具包，
    // 下载前展示压缩体积、按需通过 Service Worker 缓存、完成后显示离线就绪徽章并支持增量更新。
    {
      id: '2026-12-block-piffer-offline-category-packs',
      name: '@block_piffer',
      kind: 'idea',
      date: '2026-12-29',
      // 仅登记了收款地址（未转账），后续转账完成后补充 payoutTxHash、coffeeUsd 并将 rewardStatus 改为 'sent'
      payoutAddress: '0x959c7a56878bf1b42ab9f70dc07f43bea57a804c',
      rewardStatus: 'pending',
      toolLabel: {
        'zh-CN': '离线分类工具包 · PWA',
        en: 'Offline Category Packs · PWA',
        ja: 'オフラインカテゴリパック・PWA',
      },
      contribution: {
        'zh-CN':
          '提出面向低带宽与停电地区的按分类离线工具包方案：下载前标注准确压缩体积、按需通过 Service Worker 预缓存对应工具与离线目录、支持离线就绪徽章与增量差量更新',
        en: 'Suggested offline-first category packs for low-bandwidth regions with upfront download sizes, selective Service Worker caching, offline-ready badges, and delta updates',
        ja: '低帯域・停電環境向けのカテゴリ別オフラインパックを提案いただき、事前サイズ表示・Service Worker による選択キャッシュ・オフライン対応バッジ・差分更新を実装しました',
      },
    },
    // 2026-12-24 · 匿名用户反馈日语界面出现「中华字体现象」（汉字以简体中文字形显示），
    // 建议检查并修复字体设置，促成全站按语言分离 CJK 字体栈并按需加载日语字体。
    {
      id: '2026-12-anonymous-ja-fonts',
      name: {
        'zh-CN': '匿名贡献者',
        en: 'Anonymous contributor',
        ja: '匿名コントリビューター',
      },
      kind: 'bug',
      date: '2026-12-24',
      // 奖励暂未发放（待后续统一结算发放后改为 'sent' 并补充 coffeeUsd）
      rewardStatus: 'pending',
      toolLabel: {
        'zh-CN': '全站字体 · 日语显示',
        en: 'Site-wide Typography · Japanese',
        ja: 'サイト共通フォント・日本語表示',
      },
      contribution: {
        'zh-CN':
          '反馈日语界面出现「中华字体现象」导致汉字字形不自然，促成了按语言分离 CJK 字体栈、全主题移除日语下的中文字体优先顺序并按需加载 Noto Sans JP / Noto Serif JP',
        en: 'Reported the "Chinese font phenomenon" (unnatural glyph shapes in Japanese UI), prompting locale-aware CJK font stacks across all themes and on-demand Noto Sans JP / Noto Serif JP loading',
        ja: '日本語表示で「中華フォント現象」により字形が不自然になる問題を報告し、全テーマでの言語別 CJK フォント分離および Noto Sans JP / Noto Serif JP のオンデマンド読み込み対応につながりました',
      },
    },
    {
      id: '2026-12-zm94-os-shortcuts',
      name: '造梦橱窗',
      url: 'https://zm94.com/',
      kind: 'ux',
      date: '2026-12-23',
      // 仅登记了收款地址（未转账），后续转账完成后补充 payoutTxHash、coffeeUsd 并将 rewardStatus 改为 'sent'
      payoutAddress: '0x7362ad0b9d6ff076d81eCCB7fFFaC04A1aEEd8d5',
      rewardStatus: 'pending',
      toolLabel: {
        'zh-CN': '全站快捷键 · 反馈页',
        en: 'Site-wide Shortcuts & Feedback',
        ja: 'サイト共通ショートカット・フィードバック',
      },
      contribution: {
        'zh-CN':
          '反馈 Windows 设备仍显示 macOS 快捷键（⌘↵、⌘K、⌘\\、⌘.），建议按系统自适应显示（Windows 显示 Ctrl + Enter / Ctrl+K 等，macOS 显示 ⌘ + Enter 等）',
        en: 'Reported that Windows devices still showed macOS ⌘ shortcuts (⌘↵, ⌘K, ⌘\\, ⌘.) and suggested OS-aware labels (Ctrl + Enter on Windows, ⌘ + Enter on macOS)',
        ja: 'Windows 環境でも macOS 向けの ⌘ ショートカット（⌘↵・⌘K・⌘\\・⌘.）が表示される問題を報告し、OS に合わせた表記切替（Windows は Ctrl + Enter、macOS は ⌘ + Enter）を提案',
      },
    },
  ],
}

export function getToolCredits(toolId: string): readonly ToolContributorCredit[] {
  return TOOL_CONTRIBUTORS[toolId] ?? []
}

export function resolveToolHref(toolId: string): string {
  if (toolId === 'workflows') return '/workflows'
  if (toolId === 'airpane') return '/airpane'
  if (toolId === 'airlock') return '/airlock'
  if (toolId === 'drop') return '/drop'
  if (toolId === 'hookbin') return '/hookbin'
  if (toolId === 'site-feedback' || toolId === 'new-tool-wish') return '/'
  return `/tools/${toolId}`
}

export function getAllToolCredits(): readonly RecentToolCreditItem[] {
  const flattened: RecentToolCreditItem[] = []
  for (const [toolId, credits] of Object.entries(TOOL_CONTRIBUTORS)) {
    const href = resolveToolHref(toolId)
    for (const credit of credits) {
      if (credit.toolPageOnly) continue
      flattened.push({ toolId, href, credit })
    }
  }

  flattened.sort((a, b) => b.credit.date.localeCompare(a.credit.date))
  return flattened
}

export function getRecentToolCredits(limit = 6): readonly RecentToolCreditItem[] {
  return getAllToolCredits().slice(0, Math.max(0, limit))
}

export function resolveCreditName(
  credit: ToolContributorCredit,
  locale: LocaleId,
): string {
  if (typeof credit.name === 'string') {
    return credit.name
  }
  return (
    credit.name[locale] ??
    credit.name['zh-CN'] ??
    credit.name.en ??
    credit.name.ja ??
    ''
  )
}

export function resolveCreditContribution(
  credit: ToolContributorCredit,
  locale: LocaleId,
): string {
  if (typeof credit.contribution === 'string') {
    return credit.contribution
  }
  return (
    credit.contribution[locale] ??
    credit.contribution['zh-CN'] ??
    credit.contribution.en ??
    credit.contribution.ja ??
    ''
  )
}

export function resolveCreditToolLabel(
  toolId: string,
  credit: ToolContributorCredit,
  locale: LocaleId,
): string {
  if (!credit.toolLabel) return toolId
  if (typeof credit.toolLabel === 'string') return credit.toolLabel
  return (
    credit.toolLabel[locale] ??
    credit.toolLabel['zh-CN'] ??
    credit.toolLabel.en ??
    credit.toolLabel.ja ??
    toolId
  )
}

export function getSafeContributorUrl(raw?: string): string | null {
  if (!raw) return null
  const trimmed = raw.trim()
  if (!trimmed) return null
  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString()
    }
    return null
  } catch {
    return null
  }
}

export function getContributorUrlHost(raw?: string): string | null {
  const safe = getSafeContributorUrl(raw)
  if (!safe) return null
  try {
    const host = new URL(safe).hostname.replace(/^www\./i, '')
    return host || null
  } catch {
    return null
  }
}

const SOCIAL_LINK_HOSTS = new Set([
  'x.com',
  'twitter.com',
  'instagram.com',
  'instagr.am',
  'threads.net',
  'threads.com',
  'facebook.com',
  'fb.com',
  'tiktok.com',
  'youtube.com',
  'youtu.be',
  'linkedin.com',
  'reddit.com',
  'bsky.app',
  'mastodon.social',
  't.me',
  'telegram.me',
  'discord.gg',
  'discord.com',
  'weibo.com',
  'weibo.cn',
  'xiaohongshu.com',
  'xhslink.com',
  'douyin.com',
  'bilibili.com',
  'zhihu.com',
  'jike.city',
  'okjike.com',
  'twitch.tv',
  'pinterest.com',
  'snapchat.com',
  'line.me',
])

export function isSocialContributorUrl(raw?: string): boolean {
  const host = getContributorUrlHost(raw)?.toLowerCase()
  if (!host) return false
  if (SOCIAL_LINK_HOSTS.has(host)) return true
  for (const domain of SOCIAL_LINK_HOSTS) {
    if (host.endsWith(`.${domain}`)) return true
  }
  return false
}

export function getContributorLinkRel(raw?: string): string {
  return isSocialContributorUrl(raw)
    ? 'noopener noreferrer nofollow'
    : 'noopener noreferrer'
}

const ARC_ADDRESS_RE = /^0x[0-9a-fA-F]{40}$/
const ARC_TX_HASH_RE = /^0x[0-9a-fA-F]{64}$/
const ARC_EXPLORER_ORIGIN = 'https://explorer.arc.io'

export function isArcAddress(value?: string): value is string {
  return typeof value === 'string' && ARC_ADDRESS_RE.test(value.trim())
}

export function isArcTxHash(value?: string): value is string {
  return typeof value === 'string' && ARC_TX_HASH_RE.test(value.trim())
}

export function formatShortHex(hex: string): string {
  const trimmed = hex.trim()
  if (trimmed.length <= 14) return trimmed
  return `${trimmed.slice(0, 6)}…${trimmed.slice(-4)}`
}

export interface CreditPayoutInfo {
  status: RewardPayoutStatus | null
  address: string | null
  addressUrl: string | null
  txHash: string | null
  txUrl: string | null
}

export function resolveCreditPayoutInfo(
  credit: ToolContributorCredit,
): CreditPayoutInfo {
  const address = isArcAddress(credit.payoutAddress)
    ? credit.payoutAddress.trim()
    : null
  const txHash = isArcTxHash(credit.payoutTxHash)
    ? credit.payoutTxHash.trim()
    : null

  let status: RewardPayoutStatus | null = null
  if (txHash || credit.rewardStatus === 'sent') {
    status = 'sent'
  } else if (credit.rewardStatus === 'pending' || address) {
    status = 'pending'
  }

  return {
    status,
    address,
    addressUrl: address ? `${ARC_EXPLORER_ORIGIN}/address/${address}` : null,
    txHash,
    txUrl: txHash ? `${ARC_EXPLORER_ORIGIN}/tx/${txHash}` : null,
  }
}
