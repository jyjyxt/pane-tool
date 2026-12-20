import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Plan project roadmaps, engineering sprints, and event schedules completely locally in your browser with an interactive SVG Gantt chart. Switch between Mon–Fri Workday Mode and Calendar Days, auto-cascade task dependencies with cycle protection, run a true forward/backward Critical Path Method (CPM) analysis, and export crisp Light/Dark SVG, 2× PNG, Markdown tables, Mermaid gantt code, RFC 5545 iCalendar (.ics), or JSON snapshots.',
    specs: [
      {
        label: 'Workday Engine & CPM Critical Path',
        value: 'Toggle Mon–Fri Workday Mode vs Calendar Days with UTC-safe date math, cycle-guarded dependency auto-cascading, and a true forward/backward pass highlighting zero-slack critical tasks and connectors',
      },
      {
        label: 'Interactive Multi-Zoom SVG Gantt Chart',
        value: 'Switch across Day, Week, and Month zoom scales with weekend shading, optional Today indicator, progress-filled group-colored bars, Milestone diamonds, orthogonal dependency arrows, and click-to-nudge bar inspection',
      },
      {
        label: '4 Ready Templates & Inline Task Studio',
        value: 'Start from Product Launch, Website Redesign, Two-Week Engineering Sprint, or Conference & Event Plan, shift the entire schedule to today in one click, and add, duplicate, reorder, or edit tasks inline',
      },
      {
        label: 'Multi-Format Local Exports & JSON Backup',
        value: 'Export standalone Light or Dark SVG, high-resolution 2× PNG via Canvas, Markdown schedule tables, Mermaid gantt snippets, standard .ics calendar files, and reusable .json project snapshots offline',
      },
    ],
  },
  'zh-CN': {
    summary:
      '纯浏览器本地运行的交互式 SVG 甘特图与项目排期规划工坊。支持周一至周五工作日模式与自然日切换、带防环保护的依赖自动级联排期、真前向/后向关键路径法（CPM）零浮动高亮，并可一键本地导出浅色/深色矢量 SVG、2× 高清 PNG、Markdown 排期表、Mermaid 甘特图代码、iCalendar (.ics) 日历文件及 JSON 项目快照。',
    specs: [
      {
        label: '工作日排期引擎与真 CPM 关键路径',
        value: '支持周一至周五工作日模式与自然日切换，自动跳过周末计算截止日期；内置循环依赖防护、前序依赖自动级联顺延，以及完整的前向/后向关键路径与浮动天数计算',
      },
      {
        label: '多尺度交互式 SVG 甘特图',
        value: '支持按日、按周、按月三档缩放，呈现周末底纹、可选今日虚线、分组配色进度条、里程碑菱形标记与正交依赖连线；点击任意任务条即可在检视条中直接 ±1 天微调日期与工期',
      },
      {
        label: '4 套精选模板与行内任务编辑器',
        value: '内置产品发布路线图、网站改版、双周研发冲刺、大会活动策划四套中英日模板，支持一键平移至今日，并可随时新增、复制、上下排序、编辑或删除任务与里程碑',
      },
      {
        label: '多格式本地导出与 JSON 存档',
        value: '完全离线导出独立浅色/深色 SVG、2× 高清 PNG、Markdown 排期表、Mermaid gantt 代码片段、标准 RFC 5545 .ics 日历文件及可随时恢复的 .json 项目快照',
      },
    ],
  },
  ja: {
    summary:
      'ブラウザ内だけでプロジェクト計画・開発スプリント・イベント工程表を設計できるローカル SVG ガントチャート工房です。平日（月〜金）営業日モードと暦日モードの切替、循環検出付きの依存関係オートスケジュール、前進／後退パスによる真のクリティカルパス（CPM）解析を備え、ライト／ダーク SVG・2倍解像度 PNG・Markdown 表・Mermaid gantt・iCalendar (.ics)・JSON をオフラインで書き出せます。',
    specs: [
      {
        label: '営業日カレンダー計算＆真の CPM 解析',
        value: '月〜金の営業日モードと暦日モードを切り替え可能。循環依存ガード付きの自動カスケード調整と、前進／後退計算によるゼロスラック（クリティカルパス）の強調表示に対応',
      },
      {
        label: '日／週／月ズーム対応インタラクティブ SVG チャート',
        value: '土日シェーディング、任意の「今日」破線インジケーター、進捗バー付きグループカラー帯、マイルストーン菱形、直交依存矢印を描画。バーをクリックして開始日・期間を ±1 日即座に微調整可能',
      },
      {
        label: '4種のテンプレート＆インライン編集スタジオ',
        value: '製品ローンチ、Webサイト刷新、2週間スプリント、カンファレンス企画の4テンプレートを収録。ワンクリックで今日基準へ一括シフトし、タスクの追加・複製・並び替え・削除を直感的に編集',
      },
      {
        label: '多彩なローカル書き出し＆ JSON 保存・復元',
        value: 'ライト／ダーク独立 SVG、高解像度 2× PNG、Markdown 工程表、Mermaid gantt スニペット、RFC 5545 準拠の .ics カレンダー、および .json プロジェクト保存／読込を完全ローカル実行',
      },
    ],
  },
}

export default guide
