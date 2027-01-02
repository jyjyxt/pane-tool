import { Link } from '@tanstack/react-router'
import {
  ArrowLeft,
  Check,
  Database,
  ExternalLink,
  Globe,
  HardDrive,
  Lock,
  Mail,
  Settings,
  ShieldCheck,
  Trash2,
} from 'lucide-react'
import { useState } from 'react'
import { StatTile, ToolBadge, ToolButton, ToolPanel } from '#/components/ui/Primitives'
import { useI18n, useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { SITE_NAME, SITE_URL } from '#/lib/seo'

const EFFECTIVE_DATE_ISO = '2026-12-06'
const GITHUB_ISSUES_URL = 'https://github.com/jyjyxt/pane-tool/issues'

interface StorageItem {
  key: string
  purpose: string
}

interface ThirdPartyItem {
  name: string
  role: string
  detail: string
  url: string
}

interface PolicySection {
  id: string
  eyebrow: string
  title: string
  paragraphs: string[]
  bullets?: string[]
}

interface PrivacyCopy {
  eyebrow: string
  title: string
  description: string
  lastUpdatedLabel: string
  lastUpdatedValue: string
  siteScopeBadge: string
  highlights: Array<{ label: string; value: string; sub: string }>
  localProcessing: PolicySection
  localStorage: {
    eyebrow: string
    title: string
    intro: string
    keyColumn: string
    purposeColumn: string
    items: StorageItem[]
    clearButton: string
    clearedNotice: string
    clearHint: string
    openSettings: string
  }
  analytics: PolicySection & {
    optOutLinkLabel: string
    googlePrivacyLinkLabel: string
  }
  thirdParty: {
    eyebrow: string
    title: string
    intro: string
    policyLinkLabel: string
    items: ThirdPartyItem[]
  }
  rights: PolicySection
  childrenAndUpdates: PolicySection
  contact: {
    eyebrow: string
    title: string
    body: string
    githubButton: string
    catalogButton: string
  }
}

const PRIVACY_COPY: Record<LocaleId, PrivacyCopy> = {
  en: {
    eyebrow: 'Legal & Compliance',
    title: 'Privacy Policy',
    description: `${SITE_NAME} is built as a local-first browser toolbox. This policy explains what stays on your device, what limited technical data is collected, and how you stay in control.`,
    lastUpdatedLabel: 'Last Updated',
    lastUpdatedValue: 'December 6, 2026',
    siteScopeBadge: 'panetool.com',
    highlights: [
      {
        label: 'File & Text Processing',
        value: '100% Local',
        sub: 'Runs in browser memory — zero uploads',
      },
      {
        label: 'User Accounts',
        value: 'None',
        sub: 'No sign-up, login, or personal profiles',
      },
      {
        label: 'Browser Storage',
        value: 'Device Only',
        sub: 'Theme, language, bookmarks & tool presets',
      },
      {
        label: 'Telemetry Scope',
        value: 'Page Views',
        sub: 'Aggregated analytics only, never tool inputs',
      },
    ],
    localProcessing: {
      id: 'local-processing',
      eyebrow: '01 · Zero-Upload Architecture',
      title: 'Data You Process in Tools',
      paragraphs: [
        `When you use any utility on ${SITE_NAME} (${SITE_URL}) — including image compression, format conversion, EXIF inspection, video transcoding, hashing, password generation, JWT decoding, JSON/YAML/CSV formatting, diffing, or timers — all computation happens strictly inside your web browser.`,
        'Your files, images, videos, text snippets, tokens, keys, and generated outputs are never uploaded to, processed by, or stored on PaneTool servers.',
      ],
      bullets: [
        'Closing or refreshing a browser tab releases temporary in-memory files and processing buffers.',
        'Video tools run locally using browser-native WebCodecs or WebAssembly (FFmpeg.wasm) without sending media files over the network.',
        'We do not require registration, collect email addresses, or maintain user accounts.',
      ],
    },
    localStorage: {
      eyebrow: '02 · On-Device Preferences',
      title: 'Browser Local Storage',
      intro:
        'To remember your workspace preferences across visits without accounts or server databases, PaneTool stores small configuration entries in your browser’s localStorage. This data never leaves your device unless you export or sync your browser profile yourself.',
      keyColumn: 'Storage Key',
      purposeColumn: 'Purpose',
      items: [
        {
          key: 'panetool:theme:v1',
          purpose: 'Selected visual style (Nudge, E-Ink, Ukiyo-e Press, Doujin Catalog, or ANSI BBS).',
        },
        {
          key: 'panetool:color-mode:v1',
          purpose: 'Color mode preference (Light, Dark, or System).',
        },
        {
          key: 'panetool:locale:v1',
          purpose: 'Interface language preference (English, Simplified Chinese, or Japanese).',
        },
        {
          key: 'panetool:favorites:v1',
          purpose: 'Your saved/bookmarked tools list.',
        },
        {
          key: 'panetool:recent:v1',
          purpose: 'Recently visited tool IDs (up to 8 entries) for quick access.',
        },
        {
          key: 'panetool:hidden-tools:v1 / hidden-categories:v1',
          purpose: 'Customized tool and category visibility toggles configured in Settings.',
        },
        {
          key: 'panetool:active-pack:v1 / custom-packs:v1',
          purpose: 'Selected workspace pack and your custom-created tool packs.',
        },
        {
          key: 'panetool:alarms:v1 / world-clock / pomodoro / date-calc / hero-clock-24h',
          purpose: 'Optional local presets for time utilities (such as saved world clocks, alarms, Pomodoro tasks/stats, date events, or 24-hour clock mode).',
        },
      ],
      clearButton: 'Clear PaneTool Local Data',
      clearedNotice: 'Local storage cleared',
      clearHint:
        'Removes PaneTool keys from this browser’s localStorage. You can also clear site data anytime via your browser settings.',
      openSettings: 'Manage in Settings',
    },
    analytics: {
      id: 'analytics',
      eyebrow: '03 · Measurement & Cookies',
      title: 'Analytics & Cookies',
      paragraphs: [
        'PaneTool uses Google Tag Manager (GTM) and, where configured, Google Analytics to understand overall site traffic and which tool pages are most useful.',
        'Page-view and anonymous tool-output events report only normalized URL paths (for example, /tools/json-formatter), page titles, tool IDs, and high-level output action types (such as copy or download). Query string parameters (such as ?theme= or ?lang=) are stripped before reporting, and no tool inputs, output contents, clipboard data, or local filenames are ever sent to analytics.',
        'Google Tag Manager and Google Analytics may set cookies or read standard technical signals (such as browser type, viewport/device class, referrer, and approximate region) in accordance with Google’s own privacy policy. You can block or opt out of analytics at any time using browser privacy controls, content blockers, or Google’s official opt-out add-on.',
      ],
      optOutLinkLabel: 'Google Analytics Opt-out Add-on',
      googlePrivacyLinkLabel: 'Google Privacy Policy',
    },
    thirdParty: {
      eyebrow: '04 · Infrastructure & External Assets',
      title: 'Third-Party Services',
      intro:
        'While tool data stays local, your browser makes standard HTTPS requests to the following infrastructure providers to load the site and optional assets. Those providers receive standard network metadata (such as your IP address and User-Agent) required to deliver web responses:',
      policyLinkLabel: 'Policy',
      items: [
        {
          name: 'Cloudflare CDN & Origin Server',
          role: 'Edge Proxy & Hosting',
          detail:
            'Serves the PaneTool web application globally and handles network routing, TLS termination, static caching, and standard security/abuse protection.',
          url: 'https://www.cloudflare.com/privacypolicy/',
        },
        {
          name: 'Google Fonts',
          role: 'Web Typography',
          detail:
            'Delivers font stylesheets and font files on demand for the active visual theme (Plus Jakarta Sans, Shantell Sans, Noto Sans, Inter, JetBrains Mono, Oswald, Playfair Display, and CJK fonts).',
          url: 'https://developers.google.com/fonts/faq/privacy',
        },
        {
          name: 'jsDelivr, unpkg & On-Demand Local Model CDNs',
          role: 'On-Demand Local WASM & AI Model Assets',
          detail:
            'Loaded only when you open tools that require FFmpeg.wasm fallback binaries, local AI background-removal models (@imgly/background-removal), or Tesseract OCR language data; your files stay strictly on your device.',
          url: 'https://www.jsdelivr.com/terms/privacy-policy-jsdelivr-net',
        },
        {
          name: 'External Links (e.g., OpenStreetMap)',
          role: 'Optional Outbound Links',
          detail:
            'Certain tools provide optional links to external websites (such as viewing generated coordinates on OpenStreetMap). Visiting those sites is governed by their respective privacy policies.',
          url: 'https://osmfoundation.org/wiki/Privacy_Policy',
        },
      ],
    },
    rights: {
      id: 'your-rights',
      eyebrow: '05 · Compliance & User Control',
      title: 'Your Privacy Rights (GDPR / CCPA)',
      paragraphs: [
        'PaneTool does not sell, rent, or trade personal information, nor do we build cross-site advertising profiles or store personal data in backend user databases.',
        'Depending on your jurisdiction (including the EEA/UK under GDPR or California under CCPA/CPRA), you may have rights to access, correct, delete, or restrict processing of personal data:',
      ],
      bullets: [
        'Local Data Control: Inspect, export, or delete all PaneTool localStorage data directly in your browser or using the clear button above.',
        'Analytics Opt-Out: Disable analytics cookies via your browser settings, tracker blockers, Global Privacy Control (GPC), or the Google Analytics Opt-out Browser Add-on.',
        'Inquiries: Because we do not maintain user accounts, we generally cannot identify individual visitors from aggregate analytics alone, but we will gladly assist with any privacy question you send us.',
      ],
    },
    childrenAndUpdates: {
      id: 'children-and-changes',
      eyebrow: '06 · Children & Policy Updates',
      title: 'Children’s Privacy & Changes to This Policy',
      paragraphs: [
        'PaneTool is a general-audience utility website and is not directed at children under the age of 13 (or the equivalent minimum age of digital consent in your country). We do not knowingly collect personal information from children.',
        'We may update this Privacy Policy occasionally to reflect new tools, infrastructure changes, or legal requirements. When we do, we will revise the “Last Updated” date at the top of this page.',
      ],
    },
    contact: {
      eyebrow: '07 · Contact',
      title: 'Questions or Privacy Requests',
      body: `If you have questions about this Privacy Policy, how ${SITE_NAME} handles local storage, or compliance inquiries, please open an issue on our official GitHub repository.`,
      githubButton: 'Open Privacy Inquiry on GitHub',
      catalogButton: 'Return to Catalog',
    },
  },
  'zh-CN': {
    eyebrow: '合规与隐私说明',
    title: '隐私政策',
    description: `${SITE_NAME} 是一款本地优先的浏览器实用工具箱。本政策说明哪些数据始终留在您的设备上、网站收集哪些有限的技术统计信息，以及您如何管理自身隐私。`,
    lastUpdatedLabel: '最后更新',
    lastUpdatedValue: '2026 年 12 月 6 日',
    siteScopeBadge: 'panetool.com',
    highlights: [
      {
        label: '文件与文本处理',
        value: '100% 本地',
        sub: '仅在浏览器内存中运行，零文件上传',
      },
      {
        label: '账号体系',
        value: '无需注册',
        sub: '无登录表单、无个人资料库',
      },
      {
        label: '本地偏好存储',
        value: '仅存本机',
        sub: '主题、语言、收藏与工具配置',
      },
      {
        label: '访问统计范围',
        value: '聚合浏览量',
        sub: '仅统计页面路径，不采集工具输入',
      },
    ],
    localProcessing: {
      id: 'local-processing',
      eyebrow: '01 · 零上传本地架构',
      title: '您在工具中处理的数据',
      paragraphs: [
        `当您使用 ${SITE_NAME}（${SITE_URL}）上的任何工具——包括图片压缩与格式转换、EXIF 检查与清除、视频转码、哈希计算、密码生成、JWT 解析、JSON/YAML/CSV 转换、文本对比或计时器等——所有计算均严格在您的浏览器本地完成。`,
        '您导入的文件、图片、视频、文本内容、令牌、密钥及生成结果绝不会被上传、传输或保存到 PaneTool 服务器。',
      ],
      bullets: [
        '关闭或刷新浏览器标签页后，内存中的临时文件和处理缓存会随即释放。',
        '视频工具基于浏览器原生 WebCodecs 或本地 WebAssembly（FFmpeg.wasm）执行，不会将视频文件发送到远程服务器。',
        '本网站不要求注册账号，不收集电子邮箱、手机号或任何身份识别信息。',
      ],
    },
    localStorage: {
      eyebrow: '02 · 本机偏好存储',
      title: '浏览器本地存储（localStorage）',
      intro:
        '为了在无需账号和云端数据库的情况下记住您的工作台偏好，PaneTool 会在您浏览器的 localStorage 中保存少量配置项。这些数据仅保存在当前设备中，不会主动同步或上传至我们的服务器。',
      keyColumn: '存储键名',
      purposeColumn: '用途说明',
      items: [
        {
          key: 'panetool:theme:v1',
          purpose: '记住您选择的视觉风格（Nudge / E-Ink 墨水屏 / 浮世版画 / 同人目录 / 夜猫终端）。',
        },
        {
          key: 'panetool:color-mode:v1',
          purpose: '记住深浅色模式（浅色 / 深色 / 跟随系统）。',
        },
        {
          key: 'panetool:locale:v1',
          purpose: '记住界面显示语言（英文 / 简体中文 / 日文）。',
        },
        {
          key: 'panetool:favorites:v1',
          purpose: '保存您收藏的常用工具列表。',
        },
        {
          key: 'panetool:recent:v1',
          purpose: '记录最近访问的工具 ID（最多 8 条）以便快速返回。',
        },
        {
          key: 'panetool:hidden-tools:v1 / hidden-categories:v1',
          purpose: '保存在设置页面中自定义的工具与分类显示/隐藏状态。',
        },
        {
          key: 'panetool:active-pack:v1 / custom-packs:v1',
          purpose: '保存当前启用的场景工具包以及您创建的自定义工具包配置。',
        },
        {
          key: 'panetool:alarms:v1 / world-clock / pomodoro / date-calc / hero-clock-24h',
          purpose: '时间类工具的可选本地配置（如世界时钟城市、闹钟、番茄钟任务与统计、日期事件及 24 小时制偏好）。',
        },
      ],
      clearButton: '清除 PaneTool 本地数据',
      clearedNotice: '已清除本地存储数据',
      clearHint:
        '点击后将删除当前浏览器中以 panetool: 开头的 localStorage 条目；您也可以随时在浏览器“清除站点数据”中彻底清除。',
      openSettings: '前往外观与设置',
    },
    analytics: {
      id: 'analytics',
      eyebrow: '03 · 统计与 Cookie',
      title: '访问统计与 Cookie 说明',
      paragraphs: [
        'PaneTool 使用 Google Tag Manager（GTM）及（在配置时）Google Analytics 来了解网站整体访问情况以及哪些工具页面更受用户欢迎。',
        '页面访问与匿名工具输出事件仅上报规范化后的路径（例如 /tools/json-formatter）、页面标题、工具 ID 以及高层次输出动作类型（如复制或下载），上报前会自动剔除查询参数（如 ?theme=、?lang=），且绝不会采集您在工具中输入的内容、输出结果、剪贴板数据或本地文件名。',
        'Google Tag Manager 和 Google Analytics 可能会依据 Google 隐私政策设置 Cookie 或读取标准技术信息（如浏览器类型、设备类别、来源页面和大致地理区域）。您随时可以通过浏览器隐私设置、广告/追踪拦截插件或 Google 官方停用插件来阻止统计。',
      ],
      optOutLinkLabel: 'Google Analytics 停用浏览器插件',
      googlePrivacyLinkLabel: 'Google 隐私权政策',
    },
    thirdParty: {
      eyebrow: '04 · 基础设施与外部资源',
      title: '第三方服务披露',
      intro:
        '尽管工具运算完全在本地执行，但您的浏览器在加载网页与可选资源时会向以下基础设施服务发起标准 HTTPS 请求。这些服务商会接收完成网络传输所必需的标准元数据（例如 IP 地址与 User-Agent）：',
      policyLinkLabel: '查看政策',
      items: [
        {
          name: 'Cloudflare CDN 与托管服务器',
          role: '全球边缘代理与托管分发',
          detail:
            '负责托管与分发 PaneTool 网页内容，并处理网络路由、TLS 加密传输、静态缓存与基础安全防护。',
          url: 'https://www.cloudflare.com/privacypolicy/',
        },
        {
          name: 'Google Fonts',
          role: '网页字体加载',
          detail:
            '按当前视觉主题按需加载字体样式与字体文件（Plus Jakarta Sans、Shantell Sans、Noto Sans、Inter、JetBrains Mono、Oswald、Playfair Display 及中日文字体）。',
          url: 'https://developers.google.com/fonts/faq/privacy',
        },
        {
          name: 'jsDelivr / unpkg 及按需本地模型 CDN',
          role: '按需加载本地 WASM 内核与 AI 模型资源',
          detail:
            '仅在您打开对应工具时按需下载 FFmpeg.wasm 兜底内核、本地 AI 抠图模型（@imgly/background-removal）或 Tesseract OCR 语言包；您的图片与视频文件始终在本地处理，绝不上传。',
          url: 'https://www.jsdelivr.com/terms/privacy-policy-jsdelivr-net',
        },
        {
          name: '外部链接（如 OpenStreetMap）',
          role: '可选外链跳转',
          detail:
            '部分工具提供可选外部链接（例如在随机坐标工具中跳转 OpenStreetMap 查看地图），访问外部网站受对应网站的隐私政策约束。',
          url: 'https://osmfoundation.org/wiki/Privacy_Policy',
        },
      ],
    },
    rights: {
      id: 'your-rights',
      eyebrow: '05 · 用户权利与合规',
      title: '您的隐私权利（GDPR / CCPA 等）',
      paragraphs: [
        'PaneTool 不会出售、出租或交易任何个人数据，不会构建跨站广告画像，也不会在后端数据库中存储用户个人资料。',
        '依据您所在司法管辖区的适用法律（包括欧盟/英国 GDPR、美国加州 CCPA/CPRA 及其他地区隐私法规），您享有知情、删除与限制处理的权利：',
      ],
      bullets: [
        '本地数据自主管理：您可以随时在浏览器开发者工具、站点设置中查看或删除所有本地存储，或直接使用上方按钮一键清除。',
        '选择退出统计：您可通过浏览器 Cookie 控制、内容拦截器、Global Privacy Control（GPC）信号或 Google Analytics 停用插件退出访问统计。',
        '隐私咨询支持：由于我们不设账号系统，无法仅凭聚合统计识别单个访客，但欢迎随时就任何隐私或合规问题联系我们。',
      ],
    },
    childrenAndUpdates: {
      id: 'children-and-changes',
      eyebrow: '06 · 未成年人与政策变更',
      title: '儿童隐私与政策更新',
      paragraphs: [
        'PaneTool 面向一般大众提供效率工具，并非专门面向 13 周岁以下儿童（或您所在地区法律规定的最低数字同意年龄）。我们不会有意收集儿童的个人信息。',
        '随着功能迭代、基础设施调整或法规变化，我们可能会不定期更新本隐私政策，并在页面顶部更新“最后更新”日期。',
      ],
    },
    contact: {
      eyebrow: '07 · 联系方式',
      title: '隐私疑问与合规反馈',
      body: `如果您对本隐私政策、${SITE_NAME} 的本地存储机制或合规事宜有任何疑问或建议，欢迎通过官方 GitHub 仓库提交 Issue 与我们联系。`,
      githubButton: '前往 GitHub 提交反馈',
      catalogButton: '返回工具目录',
    },
  },
  ja: {
    eyebrow: '法務・コンプライアンス',
    title: 'プライバシーポリシー',
    description: `${SITE_NAME} はローカル完結型のブラウザ実用ツール箱です。本ポリシーでは、端末内に留まるデータ、最小限の技術的計測、およびユーザーご自身による管理方法について説明します。`,
    lastUpdatedLabel: '最終更新日',
    lastUpdatedValue: '2026年12月6日',
    siteScopeBadge: 'panetool.com',
    highlights: [
      {
        label: 'ファイル・テキスト処理',
        value: '100% ローカル',
        sub: 'ブラウザ内で完結・アップロードなし',
      },
      {
        label: 'アカウント登録',
        value: '不要',
        sub: 'ログイン・個人プロフィールなし',
      },
      {
        label: 'ブラウザ保存',
        value: '端末内のみ',
        sub: 'テーマ・言語・保存済み設定',
      },
      {
        label: 'アクセス解析',
        value: 'PV 集計のみ',
        sub: 'ツール入力内容は一切送信しません',
      },
    ],
    localProcessing: {
      id: 'local-processing',
      eyebrow: '01 · ゼロアップロード設計',
      title: 'ツール内で処理されるデータ',
      paragraphs: [
        `${SITE_NAME}（${SITE_URL}）が提供するすべてのツール（画像圧縮・変換、EXIF 確認・削除、動画変換、ハッシュ生成、パスワード作成、JWT デコード、JSON/YAML/CSV 変換、差分比較、タイマー等）は、すべてお使いの Web ブラウザ内で実行されます。`,
        'ファイル、画像、動画、テキスト、トークン、鍵、および生成結果が PaneTool のサーバーへ送信・保存されることはありません。',
      ],
      bullets: [
        'ブラウザのタブを閉じるか再読み込みすると、メモリ上の一時ファイルや処理バッファは解放されます。',
        '動画ツールはブラウザ標準の WebCodecs またはローカル実行の WebAssembly（FFmpeg.wasm）を利用し、動画データを外部へ送信しません。',
        'アカウント作成、メールアドレス登録、ログイン機能は設けていません。',
      ],
    },
    localStorage: {
      eyebrow: '02 · 端末内の設定保存',
      title: 'ブラウザのローカルストレージ（localStorage）',
      intro:
        'アカウントやサーバー側データベースを使わずに作業環境の設定を保持するため、PaneTool はブラウザの localStorage に少量の設定情報を保存します。このデータは端末内に留まり、当方サーバーへ送信されません。',
      keyColumn: '保存キー',
      purposeColumn: '用途',
      items: [
        {
          key: 'panetool:theme:v1',
          purpose: '選択した視覚スタイル（Nudge・E-Ink・浮世版画・同人カタログ・ANSI BBS）。',
        },
        {
          key: 'panetool:color-mode:v1',
          purpose: 'カラーモード設定（ライト・ダーク・システム）。',
        },
        {
          key: 'panetool:locale:v1',
          purpose: '表示言語設定（英語・簡体字中国語・日本語）。',
        },
        {
          key: 'panetool:favorites:v1',
          purpose: 'ブックマーク（保存済み）ツール一覧。',
        },
        {
          key: 'panetool:recent:v1',
          purpose: '最近使用したツール ID（最大 8 件）。',
        },
        {
          key: 'panetool:hidden-tools:v1 / hidden-categories:v1',
          purpose: '設定画面でカスタマイズしたツールおよびカテゴリの表示・非表示状態。',
        },
        {
          key: 'panetool:active-pack:v1 / custom-packs:v1',
          purpose: '選択中のワークスペースパックおよび作成したカスタムパック構成。',
        },
        {
          key: 'panetool:alarms:v1 / world-clock / pomodoro / date-calc / hero-clock-24h',
          purpose: '時計・タイマー系ツールの任意プリセット（世界時計・アラーム・ポモドーロ履歴・日付イベント・24時間表示等）。',
        },
      ],
      clearButton: 'PaneTool のローカルデータを削除',
      clearedNotice: 'ローカルデータを削除しました',
      clearHint:
        'このブラウザ内の panetool: 関連 localStorage 項目を削除します。ブラウザのサイトデータ削除機能からもいつでも消去できます。',
      openSettings: '設定ページを開く',
    },
    analytics: {
      id: 'analytics',
      eyebrow: '03 · アクセス解析と Cookie',
      title: 'アナリティクスおよび Cookie について',
      paragraphs: [
        'PaneTool では、全体の利用状況や利用頻度の高いページを把握するため、Google Tag Manager（GTM）および（設定時に）Google Analytics を使用しています。',
        'ページビューおよび匿名のツール出力イベントでは、正規化されたパス（例: /tools/json-formatter）、ページタイトル、ツール ID、および出力アクション種別（コピー・ダウンロード等）のみを送信します。クエリ文字列（?theme= や ?lang= 等）は除外され、ツールの入力内容・出力内容・クリップボードデータ・ローカルファイル名が送信されることはありません。',
        'Google Tag Manager および Google Analytics は、Google のプライバシーポリシーに基づき Cookie や一般的な技術情報（ブラウザ種別、端末区分、参照元、おおよその地域等）を利用する場合があります。ブラウザの Cookie 設定、コンテンツブロッカー、または Google 公式オプトアウトアドオンによりいつでも計測を無効化できます。',
      ],
      optOutLinkLabel: 'Google アナリティクス オプトアウト アドオン',
      googlePrivacyLinkLabel: 'Google プライバシーポリシー',
    },
    thirdParty: {
      eyebrow: '04 · インフラおよび外部リソース',
      title: '第三者サービスについて',
      intro:
        'ツール処理は端末内で完結しますが、Web サイトや必要なアセットを読み込むため、ブラウザは以下のインフラ提供元へ標準的な HTTPS リクエストを行います。通信の性質上、IP アドレスや User-Agent 等の一般的なネットワーク情報が提供元へ伝達されます。',
      policyLinkLabel: 'ポリシー',
      items: [
        {
          name: 'Cloudflare CDN・ホスティングサーバー',
          role: 'エッジプロキシ・ホスティング配信',
          detail:
            'PaneTool 本体の配信、ルーティング、TLS 暗号化、静的キャッシュおよび不正アクセス対策を担います。',
          url: 'https://www.cloudflare.com/privacypolicy/',
        },
        {
          name: 'Google Fonts',
          role: 'Web フォント配信',
          detail:
            '選択中のビジュアルテーマに応じてフォントファイル（Plus Jakarta Sans、Shantell Sans、Noto Sans、Inter、JetBrains Mono、Oswald、Playfair Display、および必要時の CJK フォント）を配信します。',
          url: 'https://developers.google.com/fonts/faq/privacy',
        },
        {
          name: 'jsDelivr / unpkg・オンデマンドモデル CDN',
          role: 'ローカル WASM・AI モデルのオンデマンド取得',
          detail:
            'FFmpeg.wasm フォールバック、ローカル AI 背景透過モデル（@imgly/background-removal）、または Tesseract OCR 言語データを必要とするツール利用時のみ取得します。ファイル処理はすべて端末内で完結します。',
          url: 'https://www.jsdelivr.com/terms/privacy-policy-jsdelivr-net',
        },
        {
          name: '外部リンク（OpenStreetMap 等）',
          role: '任意の外部サイト遷移',
          detail:
            '一部ツールでは外部サイトへのリンク（ランダム座標ツールでの地図表示等）を提供しています。遷移先サイトの利用は各サイトのプライバシーポリシーに従います。',
          url: 'https://osmfoundation.org/wiki/Privacy_Policy',
        },
      ],
    },
    rights: {
      id: 'your-rights',
      eyebrow: '05 · コンプライアンスとユーザーの権利',
      title: 'プライバシーに関する権利（GDPR / CCPA 等）',
      paragraphs: [
        'PaneTool は個人情報を販売・貸与・取引せず、サイト横断型の広告プロファイリングやバックエンドでの個人データ蓄積を行いません。',
        'お住まいの地域の法令（GDPR、CCPA/CPRA、日本の個人情報保護法等）に基づき、以下の管理・選択が可能です。',
      ],
      bullets: [
        'ローカルデータの管理：ブラウザ設定または上記の削除ボタンから、PaneTool のローカル保存データをいつでも確認・削除できます。',
        '計測のオプトアウト：ブラウザの Cookie 制限、トラッカーブロッカー、Global Privacy Control（GPC）、または Google オプトアウトアドオンで解析を停止できます。',
        'お問い合わせ対応：アカウントを持たない構造上、集計データのみから個人を特定することはできませんが、プライバシーに関するご質問には誠実に対応します。',
      ],
    },
    childrenAndUpdates: {
      id: 'children-and-changes',
      eyebrow: '06 · お子様のプライバシーと改定',
      title: '児童のプライバシーおよび本ポリシーの変更',
      paragraphs: [
        'PaneTool は一般向けユーティリティサイトであり、13 歳未満（または各地域の法令で定めるデジタル同意の最低年齢未満）のお子様を対象としていません。児童の個人情報を意図的に収集することはありません。',
        '機能追加、インフラ変更、または法令改正に伴い、本ポリシーを予告なく改定することがあります。重要な変更を行った場合は、ページ上部の「最終更新日」を更新します。',
      ],
    },
    contact: {
      eyebrow: '07 · お問い合わせ',
      title: 'プライバシーに関するご連絡',
      body: `本プライバシーポリシーや ${SITE_NAME} のデータ取り扱い・コンプライアンスに関するご質問は、公式 GitHub リポジトリの Issue よりご連絡ください。`,
      githubButton: 'GitHub で問い合わせる',
      catalogButton: 'カタログへ戻る',
    },
  },
}

export function PrivacyView() {
  const { messages } = useI18n()
  const copy = useLocalizedCopy(PRIVACY_COPY)
  const [cleared, setCleared] = useState(false)

  const handleClearLocalData = () => {
    if (typeof window === 'undefined') return
    try {
      const keysToRemove: string[] = []
      for (let i = 0; i < window.localStorage.length; i += 1) {
        const key = window.localStorage.key(i)
        if (key && key.startsWith('panetool:')) {
          keysToRemove.push(key)
        }
      }
      for (const key of keysToRemove) {
        window.localStorage.removeItem(key)
      }
      setCleared(true)
      window.setTimeout(() => setCleared(false), 2400)
    } catch {
      // ignore storage errors
    }
  }

  return (
    <div className="space-y-6">
      {/* Theme-styled Top Rule */}
      <div className="pt-top-rule" />

      {/* Header Banner */}
      <header data-pt-tool-panel="true" className="pt-panel px-3 py-3.5 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="pt-icon-box flex h-12 w-12 shrink-0 items-center justify-center">
              <ShieldCheck className="h-6 w-6 stroke-[1.6]" />
            </div>

            <div>
              <nav aria-label="Breadcrumb">
                <ol className="flex flex-wrap items-center gap-2">
                  <li>
                    <Link
                      to="/"
                      className="inline-flex items-center gap-1 pt-mono text-xs font-semibold text-[var(--pt-ink-muted)] uppercase hover:text-[var(--pt-accent)]"
                    >
                      <ArrowLeft className="h-3 w-3" />
                      <span>{messages.nav.catalog}</span>
                    </Link>
                  </li>
                  <li aria-hidden="true" className="text-[var(--pt-ink-muted)]">
                    /
                  </li>
                  <li>
                    <ToolBadge tone="accent">{copy.eyebrow}</ToolBadge>
                  </li>
                </ol>
              </nav>

              <h1 className="pt-display mt-1.5 text-2xl font-bold leading-tight text-[var(--pt-ink)] sm:text-3xl">
                {copy.title}
              </h1>
              <p className="mt-1 max-w-3xl text-sm leading-relaxed text-[var(--pt-ink-soft)]">
                {copy.description}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <ToolBadge tone="accent2">{copy.siteScopeBadge}</ToolBadge>
            <ToolBadge tone="neutral">
              <time dateTime={EFFECTIVE_DATE_ISO}>
                {copy.lastUpdatedLabel}: {copy.lastUpdatedValue}
              </time>
            </ToolBadge>
          </div>
        </div>
      </header>

      {/* At-a-Glance Summary Tiles */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {copy.highlights.map((item) => (
          <StatTile
            key={item.label}
            label={item.label}
            value={item.value}
            sub={item.sub}
          />
        ))}
      </div>

      {/* 01. Zero-Upload Architecture */}
      <ToolPanel
        eyebrow={copy.localProcessing.eyebrow}
        title={copy.localProcessing.title}
        actions={<Lock className="h-4 w-4 text-[var(--pt-accent)]" />}
      >
        <div className="space-y-3 text-sm leading-relaxed text-[var(--pt-ink-soft)]">
          {copy.localProcessing.paragraphs.map((p) => (
            <p key={p}>{p}</p>
          ))}
          {copy.localProcessing.bullets && (
            <ul className="space-y-2 border-t border-[var(--pt-border-subtle)] pt-3">
              {copy.localProcessing.bullets.map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <span className="mt-2 inline-block h-1.5 w-1.5 shrink-0 bg-[var(--pt-accent)]" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </ToolPanel>

      {/* 02. Local Storage */}
      <ToolPanel
        eyebrow={copy.localStorage.eyebrow}
        title={copy.localStorage.title}
        actions={<HardDrive className="h-4 w-4 text-[var(--pt-accent-2)]" />}
      >
        <div className="space-y-4">
          <p className="text-sm leading-relaxed text-[var(--pt-ink-soft)]">
            {copy.localStorage.intro}
          </p>

          <div className="overflow-x-auto border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)]">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--pt-border)] bg-[var(--pt-surface-alt)]">
                  <th className="px-3.5 py-2.5 pt-mono text-xs font-semibold tracking-wider text-[var(--pt-ink-muted)] uppercase">
                    {copy.localStorage.keyColumn}
                  </th>
                  <th className="px-3.5 py-2.5 pt-mono text-xs font-semibold tracking-wider text-[var(--pt-ink-muted)] uppercase">
                    {copy.localStorage.purposeColumn}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--pt-border-subtle)]">
                {copy.localStorage.items.map((row) => (
                  <tr key={row.key}>
                    <td className="px-3.5 py-2.5 align-top pt-mono font-semibold whitespace-nowrap text-[var(--pt-ink)]">
                      {row.key}
                    </td>
                    <td className="px-3.5 py-2.5 align-top leading-relaxed text-[var(--pt-ink-soft)]">
                      {row.purpose}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--pt-border-subtle)] pt-3">
            <p className="max-w-2xl text-xs leading-relaxed text-[var(--pt-ink-muted)]">
              {copy.localStorage.clearHint}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <ToolButton
                variant={cleared ? 'primary' : 'ghost'}
                size="sm"
                onClick={handleClearLocalData}
              >
                {cleared ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <Trash2 className="h-3.5 w-3.5" />
                )}
                <span>
                  {cleared ? copy.localStorage.clearedNotice : copy.localStorage.clearButton}
                </span>
              </ToolButton>

              <Link to="/settings" className="pt-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs">
                <Settings className="h-3.5 w-3.5" />
                <span>{copy.localStorage.openSettings}</span>
              </Link>
            </div>
          </div>
        </div>
      </ToolPanel>

      {/* 03. Analytics & Cookies + 04. Third-Party Services */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <ToolPanel
          eyebrow={copy.analytics.eyebrow}
          title={copy.analytics.title}
          actions={<Database className="h-4 w-4 text-[var(--pt-accent)]" />}
        >
          <div className="space-y-3 text-sm leading-relaxed text-[var(--pt-ink-soft)]">
            {copy.analytics.paragraphs.map((p) => (
              <p key={p}>{p}</p>
            ))}

            <div className="flex flex-wrap items-center gap-2 border-t border-[var(--pt-border-subtle)] pt-3">
              <a
                href="https://tools.google.com/dlpage/gaoptout"
                target="_blank"
                rel="noopener noreferrer"
                className="pt-btn-ghost inline-flex items-center gap-1.5 px-3 py-1.5 text-xs"
              >
                <span>{copy.analytics.optOutLinkLabel}</span>
                <ExternalLink className="h-3 w-3" />
              </a>
              <a
                href="https://policies.google.com/privacy"
                target="_blank"
                rel="noopener noreferrer"
                className="pt-btn-ghost inline-flex items-center gap-1.5 px-3 py-1.5 text-xs"
              >
                <span>{copy.analytics.googlePrivacyLinkLabel}</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </div>
        </ToolPanel>

        <ToolPanel
          eyebrow={copy.thirdParty.eyebrow}
          title={copy.thirdParty.title}
          actions={<Globe className="h-4 w-4 text-[var(--pt-accent-2)]" />}
        >
          <div className="space-y-3">
            <p className="text-sm leading-relaxed text-[var(--pt-ink-soft)]">
              {copy.thirdParty.intro}
            </p>
            <div className="divide-y divide-[var(--pt-border-subtle)] border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)]">
              {copy.thirdParty.items.map((svc) => (
                <div key={svc.name} className="space-y-1 px-3.5 py-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="pt-display text-sm font-bold text-[var(--pt-ink)]">
                        {svc.name}
                      </span>
                      <ToolBadge tone="neutral">{svc.role}</ToolBadge>
                    </div>
                    <a
                      href={svc.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 pt-mono text-xs font-semibold text-[var(--pt-accent)] hover:underline"
                    >
                      <span>{copy.thirdParty.policyLinkLabel}</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                  <p className="text-xs leading-relaxed text-[var(--pt-ink-soft)]">
                    {svc.detail}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </ToolPanel>
      </div>

      {/* 05. Rights + 06. Children & Updates */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <ToolPanel eyebrow={copy.rights.eyebrow} title={copy.rights.title}>
          <div className="space-y-3 text-sm leading-relaxed text-[var(--pt-ink-soft)]">
            {copy.rights.paragraphs.map((p) => (
              <p key={p}>{p}</p>
            ))}
            {copy.rights.bullets && (
              <ul className="space-y-2 border-t border-[var(--pt-border-subtle)] pt-3">
                {copy.rights.bullets.map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <span className="mt-2 inline-block h-1.5 w-1.5 shrink-0 bg-[var(--pt-accent-2)]" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </ToolPanel>

        <ToolPanel
          eyebrow={copy.childrenAndUpdates.eyebrow}
          title={copy.childrenAndUpdates.title}
        >
          <div className="space-y-3 text-sm leading-relaxed text-[var(--pt-ink-soft)]">
            {copy.childrenAndUpdates.paragraphs.map((p) => (
              <p key={p}>{p}</p>
            ))}
          </div>
        </ToolPanel>
      </div>

      {/* 07. Contact */}
      <ToolPanel
        eyebrow={copy.contact.eyebrow}
        title={copy.contact.title}
        actions={<Mail className="h-4 w-4 text-[var(--pt-accent)]" />}
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className="max-w-2xl text-sm leading-relaxed text-[var(--pt-ink-soft)]">
            {copy.contact.body}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={GITHUB_ISSUES_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="pt-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs"
            >
              <span>{copy.contact.githubButton}</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <Link
              to="/"
              className="pt-btn-secondary inline-flex items-center gap-1.5 px-4 py-2 text-xs"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>{copy.contact.catalogButton}</span>
            </Link>
          </div>
        </div>
      </ToolPanel>
    </div>
  )
}
