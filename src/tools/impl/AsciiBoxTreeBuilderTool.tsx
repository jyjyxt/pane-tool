import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Download,
  FolderTree,
  Sparkles,
  Square,
  Table2,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  CodeOutput,
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
  ToolTextarea,
  ToolToggle,
  cn,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type BuilderMode = 'tree' | 'box' | 'table'
type TreeStyle = 'unicode' | 'ascii' | 'rounded' | 'markdown'
type BoxBorderStyle = 'single' | 'double' | 'rounded' | 'heavy' | 'ascii' | 'dashed' | 'stars'
type CommentWrapper = 'none' | 'slash' | 'hash' | 'dash' | 'cblock' | 'html'
type TableStyle = 'unicode' | 'double' | 'rounded' | 'mysql' | 'markdown' | 'compact'
type TextAlign = 'left' | 'center' | 'right'

interface TreeNode {
  name: string
  isDir: boolean
  comment: string
  children: TreeNode[]
}

const TREE_PRESETS = {
  frontend: `src/ # Frontend source 源码目录
  components/ # Reusable UI 组件库
    Button.tsx # Primary action button
    Modal.tsx # Dialog overlay 弹窗
  hooks/
    useTheme.ts # Theme state 主题状态
  pages/
    Home.tsx # Landing view 首页
  main.tsx # App bootstrap 入口文件
package.json # Dependencies & scripts`,
  nodeApi: `api/src/index.ts # HTTP entrypoint 服务入口
api/src/routes/users.ts # User CRUD endpoints
api/src/routes/auth.ts # JWT & OAuth login 鉴权
api/src/middleware/rateLimit.ts # Token bucket limiter
api/src/db/schema.sql # PostgreSQL DDL
api/tests/auth.spec.ts # Integration tests
api/Dockerfile # Production container`,
  monorepo: `workspace/ # Monorepo root
  apps/
    web/ # Next.js storefront
      src/app/page.tsx
    docs/ # VitePress guide 文档站
      zh/getting-started.md # 中文快速上手
  packages/
    ui/ # Shared design system
    sdk/ # TypeScript API client
  turbo.json # Build pipeline 构建编排
  pnpm-workspace.yaml`,
} as const

const DEFAULT_BOX_TITLE = 'Deployment Checklist · 发布清单'
const DEFAULT_BOX_TEXT = `1. Run unit & type checks (pnpm typecheck)
2. Verify CJK 宽字符与 Emoji ✨ border alignment
3. Tag release v2.4.0 & publish artifacts`

const DEFAULT_TABLE_TEXT = `Service,Owner,Region,Latency (ms),Status
Auth Gateway,林默 / Lin,ap-northeast-1,18,Healthy
Billing API,佐藤 健,us-east-1,42,Healthy
Search Index,Alex Chen,eu-central-1,115,Degraded
CDN Edge,王小明,global,9,Healthy`

const COPY: Record<
  LocaleId,
  {
    tabTree: string
    tabBox: string
    tabTable: string
    statLines: string
    statMaxWidth: string
    statMaxWidthSub: string
    statChars: string
    statMode: string
    eyebrowInput: string
    eyebrowOutput: string
    titleOutput: string
    copyMarkdown: string
    downloadTxt: string
    cjkBadge: string
    treeTitle: string
    treeStyleLabel: string
    treeStyleUnicode: string
    treeStyleAscii: string
    treeStyleRounded: string
    treeStyleMarkdown: string
    treeRootLabel: string
    treeAlignComments: string
    treeAutoSlash: string
    treeShowRoot: string
    treeEmojiIcons: string
    treeInputLabel: string
    treeInputHint: string
    presetFrontend: string
    presetNodeApi: string
    presetMonorepo: string
    boxTitle: string
    boxHeaderLabel: string
    boxHeaderPlaceholder: string
    boxBorderLabel: string
    boxBorderSingle: string
    boxBorderDouble: string
    boxBorderRounded: string
    boxBorderHeavy: string
    boxBorderAscii: string
    boxBorderDashed: string
    boxBorderStars: string
    boxAlignLabel: string
    boxPaddingLabel: string
    boxMinWidthLabel: string
    boxMinWidthHint: string
    boxCommentLabel: string
    boxCommentNone: string
    boxCommentSlash: string
    boxCommentHash: string
    boxCommentDash: string
    boxCommentCblock: string
    boxCommentHtml: string
    boxContentLabel: string
    tableTitle: string
    tableStyleLabel: string
    tableStyleUnicode: string
    tableStyleDouble: string
    tableStyleRounded: string
    tableStyleMysql: string
    tableStyleMarkdown: string
    tableStyleCompact: string
    tableAlignLabel: string
    tableHeaderToggle: string
    tableColAlignLabel: string
    tableColAlignHint: string
    tableResetCols: string
    tableInputLabel: string
    tableInputHint: string
    tableLoadSample: string
    boxLoadSample: string
    alignLeft: string
    alignCenter: string
    alignRight: string
  }
> = {
  en: {
    tabTree: 'Directory Tree',
    tabBox: 'Box & Banner',
    tabTable: 'ASCII Table',
    statLines: 'Lines',
    statMaxWidth: 'Max Width',
    statMaxWidthSub: 'display cols',
    statChars: 'Characters',
    statMode: 'Active Mode',
    eyebrowInput: 'Configuration & Source',
    eyebrowOutput: 'Live Monospace Output',
    titleOutput: 'CJK-Aligned Diagram Preview',
    copyMarkdown: 'Copy ```text',
    downloadTxt: 'Download .txt',
    cjkBadge: 'CJK Wide-Char Aware',
    treeTitle: 'Directory Tree Builder',
    treeStyleLabel: 'Tree Style',
    treeStyleUnicode: 'Unicode Box (├── └── │)',
    treeStyleAscii: 'Classic ASCII (+-- \\-- |)',
    treeStyleRounded: 'Rounded (├── ╰── │)',
    treeStyleMarkdown: 'Markdown List (- )',
    treeRootLabel: 'Root Node Label',
    treeAlignComments: 'Align # Comments',
    treeAutoSlash: 'Auto / on Folders',
    treeShowRoot: 'Show Root Node',
    treeEmojiIcons: 'Emoji Icons (📁/📄)',
    treeInputLabel: 'Indented Lines or Slash Paths',
    treeInputHint: 'Supports # inline comments',
    presetFrontend: 'Frontend App',
    presetNodeApi: 'Node API',
    presetMonorepo: 'Monorepo Docs',
    boxTitle: 'Framed Box & Code Comment Banner',
    boxHeaderLabel: 'Optional Header Title',
    boxHeaderPlaceholder: 'e.g. Module Architecture',
    boxBorderLabel: 'Border Style',
    boxBorderSingle: 'Single (┌─┐)',
    boxBorderDouble: 'Double (╔═╗)',
    boxBorderRounded: 'Rounded (╭─╮)',
    boxBorderHeavy: 'Heavy (┏━┓)',
    boxBorderAscii: 'Classic ASCII (+-+)',
    boxBorderDashed: 'Dashed (┌┄┐)',
    boxBorderStars: 'Stars (***)',
    boxAlignLabel: 'Text Alignment',
    boxPaddingLabel: 'Horizontal Padding',
    boxMinWidthLabel: 'Min Width (cols)',
    boxMinWidthHint: '0 = auto fit',
    boxCommentLabel: 'Code Comment Wrapper',
    boxCommentNone: 'None (Plain Box)',
    boxCommentSlash: '// JS / TS / Go / Rust',
    boxCommentHash: '# Python / Shell / YAML',
    boxCommentDash: '-- SQL / Lua',
    boxCommentCblock: '/* ... */ CSS / C / Java',
    boxCommentHtml: '<!-- ... --> HTML / MD',
    boxContentLabel: 'Banner Body Text',
    tableTitle: 'ASCII / Unicode Table Formatter',
    tableStyleLabel: 'Table Style',
    tableStyleUnicode: 'Unicode Box (┌─┬─┐)',
    tableStyleDouble: 'Double (╔═╦═╗)',
    tableStyleRounded: 'Rounded (╭─┬─╮)',
    tableStyleMysql: 'MySQL / Postgres (+---+)',
    tableStyleMarkdown: 'GitHub Markdown (| --- |)',
    tableStyleCompact: 'Compact Minimal',
    tableAlignLabel: 'Global Alignment',
    tableHeaderToggle: 'First Row as Header',
    tableColAlignLabel: 'Per-Column Overrides',
    tableColAlignHint: 'Click column chip to cycle L / C / R',
    tableResetCols: 'Reset',
    tableInputLabel: 'Paste CSV, TSV, or Markdown Table',
    tableInputHint: 'Auto-detects delimiter & aligns CJK columns',
    tableLoadSample: 'Load Sample',
    boxLoadSample: 'Sample',
    alignLeft: 'Left',
    alignCenter: 'Center',
    alignRight: 'Right',
  },
  'zh-CN': {
    tabTree: '目录树生成',
    tabBox: '边框与注释横幅',
    tabTable: 'ASCII 表格格式化',
    statLines: '总行数',
    statMaxWidth: '最大列宽',
    statMaxWidthSub: '显示列数',
    statChars: '字符总数',
    statMode: '当前模式',
    eyebrowInput: '参数配置与输入源',
    eyebrowOutput: '实时等宽预览',
    titleOutput: '中英文宽字符精准对齐输出',
    copyMarkdown: '复制 ```text 块',
    downloadTxt: '下载 .txt',
    cjkBadge: '支持 CJK / Emoji 宽字符对齐',
    treeTitle: '目录树生成器',
    treeStyleLabel: '树形样式',
    treeStyleUnicode: 'Unicode 线框 (├── └── │)',
    treeStyleAscii: '经典 ASCII (+-- \\-- |)',
    treeStyleRounded: '圆角树形 (├── ╰── │)',
    treeStyleMarkdown: 'Markdown 嵌套列表 (- )',
    treeRootLabel: '根节点名称',
    treeAlignComments: '对齐行尾 # 注释',
    treeAutoSlash: '目录自动补 /',
    treeShowRoot: '显示根节点',
    treeEmojiIcons: 'Emoji 图标 (📁/📄)',
    treeInputLabel: '输入缩进列表或斜杠路径',
    treeInputHint: '支持行尾 # 注释说明',
    presetFrontend: '前端应用',
    presetNodeApi: 'Node 接口',
    presetMonorepo: 'Monorepo 文档',
    boxTitle: '文本边框与代码注释横幅',
    boxHeaderLabel: '顶部标题（可选）',
    boxHeaderPlaceholder: '例如：模块架构说明',
    boxBorderLabel: '边框样式',
    boxBorderSingle: '单线框 (┌─┐)',
    boxBorderDouble: '双线框 (╔═╗)',
    boxBorderRounded: '圆角框 (╭─╮)',
    boxBorderHeavy: '粗线框 (┏━┓)',
    boxBorderAscii: '经典 ASCII (+-+)',
    boxBorderDashed: '虚线框 (┌┄┐)',
    boxBorderStars: '星号框 (***)',
    boxAlignLabel: '文字对齐',
    boxPaddingLabel: '左右内边距',
    boxMinWidthLabel: '最小固定宽度',
    boxMinWidthHint: '0 为自适应',
    boxCommentLabel: '代码注释包裹',
    boxCommentNone: '无（纯文本框）',
    boxCommentSlash: '// JS / TS / Go / Rust',
    boxCommentHash: '# Python / Shell / YAML',
    boxCommentDash: '-- SQL / Lua',
    boxCommentCblock: '/* ... */ CSS / C / Java',
    boxCommentHtml: '<!-- ... --> HTML / MD',
    boxContentLabel: '横幅正文内容',
    tableTitle: 'ASCII / Unicode 表格对齐',
    tableStyleLabel: '表格边框风格',
    tableStyleUnicode: 'Unicode 线框 (┌─┬─┐)',
    tableStyleDouble: '双线框 (╔═╦═╗)',
    tableStyleRounded: '圆角框 (╭─┬─╮)',
    tableStyleMysql: 'MySQL / Postgres (+---+)',
    tableStyleMarkdown: 'GitHub Markdown (| --- |)',
    tableStyleCompact: '极简无外框',
    tableAlignLabel: '全局列对齐',
    tableHeaderToggle: '首行作为表头',
    tableColAlignLabel: '单列独立对齐覆盖',
    tableColAlignHint: '点击列标签切换 左 / 中 / 右',
    tableResetCols: '重置',
    tableInputLabel: '粘贴 CSV、TSV 或凌乱的 Markdown 表格',
    tableInputHint: '自动识别分隔符并精准计算中文宽度',
    tableLoadSample: '加载示例',
    boxLoadSample: '示例',
    alignLeft: '左对齐',
    alignCenter: '居中',
    alignRight: '右对齐',
  },
  ja: {
    tabTree: 'ディレクトリツリー',
    tabBox: '枠線＆コメントバナー',
    tabTable: 'ASCII テーブル整形',
    statLines: '行数',
    statMaxWidth: '最大幅',
    statMaxWidthSub: '表示カラム',
    statChars: '文字数',
    statMode: '選択モード',
    eyebrowInput: '設定＆入力データ',
    eyebrowOutput: '等幅プレビュー',
    titleOutput: '全角・絵文字対応アライメント出力',
    copyMarkdown: '```text コピー',
    downloadTxt: '.txt 保存',
    cjkBadge: '全角 CJK・絵文字幅計算対応',
    treeTitle: 'ディレクトリツリー生成',
    treeStyleLabel: 'ツリー形式',
    treeStyleUnicode: 'Unicode 罫線 (├── └── │)',
    treeStyleAscii: 'クラシック ASCII (+-- \\-- |)',
    treeStyleRounded: '角丸罫線 (├── ╰── │)',
    treeStyleMarkdown: 'Markdown リスト (- )',
    treeRootLabel: 'ルートノード名',
    treeAlignComments: '# コメントを列揃え',
    treeAutoSlash: 'フォルダ末尾に /',
    treeShowRoot: 'ルートを表示',
    treeEmojiIcons: '絵文字アイコン (📁/📄)',
    treeInputLabel: 'インデント行またはスラッシュパス',
    treeInputHint: '行末の # コメントに対応',
    presetFrontend: 'フロントエンド',
    presetNodeApi: 'Node API',
    presetMonorepo: 'モノレポ構成',
    boxTitle: '枠線ボックス＆コードコメントバナー',
    boxHeaderLabel: 'ヘッダータイトル（任意）',
    boxHeaderPlaceholder: '例: モジュール設計メモ',
    boxBorderLabel: '枠線スタイル',
    boxBorderSingle: '細線 (┌─┐)',
    boxBorderDouble: '二重線 (╔═╗)',
    boxBorderRounded: '角丸 (╭─╮)',
    boxBorderHeavy: '太線 (┏━┓)',
    boxBorderAscii: 'ASCII (+-+)',
    boxBorderDashed: '破線 (┌┄┐)',
    boxBorderStars: 'アスタリスク (***)',
    boxAlignLabel: '文字揃え',
    boxPaddingLabel: '左右余白',
    boxMinWidthLabel: '最小幅 (列)',
    boxMinWidthHint: '0 = 自動',
    boxCommentLabel: 'コメントラッパー',
    boxCommentNone: 'なし（プレーン）',
    boxCommentSlash: '// JS / TS / Go / Rust',
    boxCommentHash: '# Python / Shell / YAML',
    boxCommentDash: '-- SQL / Lua',
    boxCommentCblock: '/* ... */ CSS / C / Java',
    boxCommentHtml: '<!-- ... --> HTML / MD',
    boxContentLabel: 'バナー本文',
    tableTitle: 'ASCII / Unicode テーブル整形',
    tableStyleLabel: 'テーブル形式',
    tableStyleUnicode: 'Unicode 罫線 (┌─┬─┐)',
    tableStyleDouble: '二重線 (╔═╦═╗)',
    tableStyleRounded: '角丸 (╭─┬─╮)',
    tableStyleMysql: 'MySQL / Postgres (+---+)',
    tableStyleMarkdown: 'GitHub Markdown (| --- |)',
    tableStyleCompact: 'コンパクト最小',
    tableAlignLabel: '全体アライメント',
    tableHeaderToggle: '1行目をヘッダー扱い',
    tableColAlignLabel: '列ごとの個別揃え',
    tableColAlignHint: 'クリックで 左 / 中央 / 右 を切替',
    tableResetCols: 'リセット',
    tableInputLabel: 'CSV・TSV・Markdown 表を貼り付け',
    tableInputHint: '区切り文字を自動判別し全角幅を整列',
    tableLoadSample: 'サンプル読込',
    boxLoadSample: 'サンプル',
    alignLeft: '左揃え',
    alignCenter: '中央揃え',
    alignRight: '右揃え',
  },
}

function isZeroWidthCodePoint(cp: number): boolean {
  return (
    cp < 0x20 ||
    (cp >= 0x7f && cp <= 0x9f) ||
    cp === 0x200b ||
    cp === 0x200c ||
    cp === 0x200d ||
    cp === 0xfeff ||
    (cp >= 0x0300 && cp <= 0x036f) ||
    (cp >= 0x1ab0 && cp <= 0x1aff) ||
    (cp >= 0x1dc0 && cp <= 0x1dff) ||
    (cp >= 0x20d0 && cp <= 0x20ff) ||
    (cp >= 0xfe00 && cp <= 0xfe0f) ||
    (cp >= 0xfe20 && cp <= 0xfe2f) ||
    (cp >= 0x1f3fb && cp <= 0x1f3ff) ||
    (cp >= 0xe0100 && cp <= 0xe01ef)
  )
}

function isWideCodePoint(cp: number): boolean {
  return (
    (cp >= 0x1100 && cp <= 0x115f) ||
    cp === 0x231a ||
    cp === 0x231b ||
    (cp >= 0x23e9 && cp <= 0x23fa) ||
    cp === 0x25fd ||
    cp === 0x25fe ||
    (cp >= 0x2600 && cp <= 0x27bf) ||
    cp === 0x2934 ||
    cp === 0x2935 ||
    cp === 0x2b50 ||
    cp === 0x2b55 ||
    (cp >= 0x2e80 && cp <= 0x303e) ||
    (cp >= 0x3041 && cp <= 0x33ff) ||
    (cp >= 0x3400 && cp <= 0x4dbf) ||
    (cp >= 0x4e00 && cp <= 0x9fff) ||
    (cp >= 0xa000 && cp <= 0xa4cf) ||
    (cp >= 0xa960 && cp <= 0xa97f) ||
    (cp >= 0xac00 && cp <= 0xd7a3) ||
    (cp >= 0xf900 && cp <= 0xfaff) ||
    (cp >= 0xfe10 && cp <= 0xfe19) ||
    (cp >= 0xfe30 && cp <= 0xfe6f) ||
    (cp >= 0xff01 && cp <= 0xff60) ||
    (cp >= 0xffe0 && cp <= 0xffe6) ||
    (cp >= 0x1f300 && cp <= 0x1faff) ||
    (cp >= 0x20000 && cp <= 0x3fffd)
  )
}

function displayWidth(str: string): number {
  let width = 0
  let prevWasZwj = false
  for (const ch of str) {
    const cp = ch.codePointAt(0)
    if (cp === undefined) continue
    if (cp === 0x200d) {
      prevWasZwj = true
      continue
    }
    if (isZeroWidthCodePoint(cp)) continue
    if (prevWasZwj) {
      prevWasZwj = false
      continue
    }
    width += isWideCodePoint(cp) ? 2 : 1
  }
  return width
}

function padToWidth(text: string, targetWidth: number, align: TextAlign): string {
  const diff = Math.max(0, targetWidth - displayWidth(text))
  if (diff === 0) return text
  if (align === 'right') return ' '.repeat(diff) + text
  if (align === 'center') {
    const left = Math.floor(diff / 2)
    return ' '.repeat(left) + text + ' '.repeat(diff - left)
  }
  return text + ' '.repeat(diff)
}

function parseTreeInput(raw: string): TreeNode {
  const root: TreeNode = { name: '.', isDir: true, comment: '', children: [] }
  const stack: Array<{ indent: number; node: TreeNode }> = [{ indent: -1, node: root }]

  for (const rawLine of raw.split(/\r?\n/)) {
    if (!rawLine.trim()) continue
    const expanded = rawLine.replace(/\t/g, '  ')
    const indentMatch = expanded.match(/^(\s*)(.*)$/)
    const indent = indentMatch ? indentMatch[1].length : 0
    const body = (indentMatch ? indentMatch[2] : expanded).trim()
    if (!body) continue

    let pathPart = body
    let comment = ''
    const commentMatch = body.match(/^(.*?)\s+#\s*(.+)$/)
    if (commentMatch && commentMatch[1].trim()) {
      pathPart = commentMatch[1].trim()
      comment = commentMatch[2].trim()
    }

    while (stack.length > 1 && stack[stack.length - 1].indent >= indent) {
      stack.pop()
    }
    let parent = stack[stack.length - 1].node

    const hasTrailingSlash = pathPart.endsWith('/')
    const segments = pathPart.split('/').filter(Boolean)
    if (segments.length === 0) continue

    let current: TreeNode = parent
    for (let i = 0; i < segments.length; i++) {
      const seg = segments[i]
      const isLast = i === segments.length - 1
      const isDir = !isLast || hasTrailingSlash
      let child = current.children.find((c) => c.name === seg)
      if (!child) {
        child = {
          name: seg,
          isDir,
          comment: isLast ? comment : '',
          children: [],
        }
        current.children.push(child)
      } else {
        if (isDir) child.isDir = true
        if (isLast && comment) child.comment = comment
      }
      current = child
    }

    stack.push({ indent, node: current })
  }

  return root
}

function renderTree(
  raw: string,
  opts: {
    style: TreeStyle
    alignComments: boolean
    autoSlash: boolean
    showRoot: boolean
    rootLabel: string
    emojiIcons: boolean
  },
): string {
  const root = parseTreeInput(raw)
  if (root.children.length === 0) return ''

  const rows: Array<{ left: string; comment: string }> = []
  const formatName = (node: TreeNode): string => {
    const dir = node.isDir || node.children.length > 0
    const icon = opts.emojiIcons ? (dir ? '📁 ' : '📄 ') : ''
    const suffix = opts.autoSlash && dir ? '/' : ''
    return `${icon}${node.name}${suffix}`
  }

  const branchGlyphs = {
    unicode: { mid: '├── ', last: '└── ', bar: '│   ', empty: '    ' },
    ascii: { mid: '+-- ', last: '\\-- ', bar: '|   ', empty: '    ' },
    rounded: { mid: '├── ', last: '╰── ', bar: '│   ', empty: '    ' },
  } as const

  const walk = (nodes: TreeNode[], prefix: string, depth: number) => {
    nodes.forEach((node, idx) => {
      const isLast = idx === nodes.length - 1
      if (opts.style === 'markdown') {
        rows.push({
          left: `${'  '.repeat(depth)}- ${formatName(node)}`,
          comment: node.comment,
        })
        if (node.children.length > 0) {
          walk(node.children, '', depth + 1)
        }
      } else {
        const g = branchGlyphs[opts.style]
        rows.push({
          left: `${prefix}${isLast ? g.last : g.mid}${formatName(node)}`,
          comment: node.comment,
        })
        if (node.children.length > 0) {
          walk(node.children, `${prefix}${isLast ? g.empty : g.bar}`, depth + 1)
        }
      }
    })
  }

  if (opts.showRoot) {
    const label = opts.rootLabel.trim() || '.'
    const formattedRoot =
      opts.style === 'markdown'
        ? `- ${opts.emojiIcons ? '📁 ' : ''}${label}`
        : `${opts.emojiIcons ? '📁 ' : ''}${label}`
    rows.push({ left: formattedRoot, comment: '' })
    walk(root.children, '', opts.style === 'markdown' ? 1 : 0)
  } else {
    walk(root.children, '', 0)
  }

  const maxLeftWidth = rows.reduce((max, r) => Math.max(max, displayWidth(r.left)), 0)
  return rows
    .map((r) => {
      if (!r.comment) return r.left
      if (opts.alignComments) {
        return `${padToWidth(r.left, maxLeftWidth + 2, 'left')}# ${r.comment}`
      }
      return `${r.left}  # ${r.comment}`
    })
    .join('\n')
}

const BOX_CHARS: Record<
  BoxBorderStyle,
  { tl: string; h: string; tr: string; v: string; bl: string; br: string }
> = {
  single: { tl: '┌', h: '─', tr: '┐', v: '│', bl: '└', br: '┘' },
  double: { tl: '╔', h: '═', tr: '╗', v: '║', bl: '╚', br: '╝' },
  rounded: { tl: '╭', h: '─', tr: '╮', v: '│', bl: '╰', br: '╯' },
  heavy: { tl: '┏', h: '━', tr: '┓', v: '┃', bl: '┗', br: '┛' },
  ascii: { tl: '+', h: '-', tr: '+', v: '|', bl: '+', br: '+' },
  dashed: { tl: '┌', h: '┄', tr: '┐', v: '┆', bl: '└', br: '┘' },
  stars: { tl: '*', h: '*', tr: '*', v: '*', bl: '*', br: '*' },
}

function renderBox(
  body: string,
  opts: {
    title: string
    border: BoxBorderStyle
    align: TextAlign
    padding: number
    minWidth: number
    wrapper: CommentWrapper
  },
): string {
  const title = opts.title.replace(/\t/g, '    ').trim()
  if (!body.trim() && !title) return ''
  const lines = body.replace(/\r\n?/g, '\n').replace(/\t/g, '    ').split('\n')
  const pad = Number.isFinite(opts.padding) ? Math.min(6, Math.max(1, Math.floor(opts.padding))) : 1
  const c = BOX_CHARS[opts.border]

  const maxLineWidth = lines.reduce((m, l) => Math.max(m, displayWidth(l)), 0)
  const titleWidth = title ? displayWidth(title) : 0
  const safeMinWidth = Number.isFinite(opts.minWidth)
    ? Math.min(500, Math.max(0, Math.floor(opts.minWidth)))
    : 0
  const minInner = Math.max(0, safeMinWidth - 2)
  const innerWidth = Math.max(
    maxLineWidth + pad * 2,
    title ? titleWidth + 4 : 2,
    minInner,
  )
  const contentTarget = Math.max(0, innerWidth - pad * 2)

  const top = title
    ? `${c.tl}${c.h} ${title} ${c.h.repeat(Math.max(1, innerWidth - titleWidth - 3))}${c.tr}`
    : `${c.tl}${c.h.repeat(innerWidth)}${c.tr}`
  const bottom = `${c.bl}${c.h.repeat(innerWidth)}${c.br}`
  const middle = lines.map(
    (line) =>
      `${c.v}${' '.repeat(pad)}${padToWidth(line, contentTarget, opts.align)}${' '.repeat(pad)}${c.v}`,
  )
  const boxLines = [top, ...middle, bottom]

  if (opts.wrapper === 'slash') return boxLines.map((l) => `// ${l}`).join('\n')
  if (opts.wrapper === 'hash') return boxLines.map((l) => `# ${l}`).join('\n')
  if (opts.wrapper === 'dash') return boxLines.map((l) => `-- ${l}`).join('\n')
  if (opts.wrapper === 'cblock') {
    return ['/*', ...boxLines.map((l) => ` * ${l}`), ' */'].join('\n')
  }
  if (opts.wrapper === 'html') {
    return ['<!--', ...boxLines, '-->'].join('\n')
  }
  return boxLines.join('\n')
}

function parseCsvLine(line: string): string[] {
  const cells: string[] = []
  let cur = ''
  let inQuotes = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"'
        i++
      } else if (ch === '"') {
        inQuotes = false
      } else {
        cur += ch
      }
    } else if (ch === '"') {
      inQuotes = true
    } else if (ch === ',') {
      cells.push(cur.trim())
      cur = ''
    } else {
      cur += ch
    }
  }
  cells.push(cur.trim())
  return cells
}

function parseTableData(raw: string): string[][] {
  const rawLines = raw
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .filter((l) => l.trim().length > 0)
  if (rawLines.length === 0) return []

  const isMarkdown =
    rawLines.filter((l) => l.includes('|')).length >= Math.ceil(rawLines.length / 2)
  const isTsv = !isMarkdown && rawLines.some((l) => l.includes('\t'))

  const parsed: string[][] = []
  for (const rawLine of rawLines) {
    if (isMarkdown) {
      const line = rawLine.trim()
      if (/^\|?[\s:|-]+\|?$/.test(line) && line.includes('-')) continue
      const stripped = line.replace(/^\|/, '').replace(/\|$/, '')
      parsed.push(stripped.split('|').map((c) => c.trim()))
    } else if (isTsv) {
      parsed.push(rawLine.split('\t').map((c) => c.trim()))
    } else {
      parsed.push(parseCsvLine(rawLine.trim()))
    }
  }

  const colCount = parsed.reduce((m, row) => Math.max(m, row.length), 0)
  return parsed.map((row) =>
    Array.from({ length: colCount }, (_, i) => row[i] ?? ''),
  )
}

function renderTable(
  rows: string[][],
  opts: {
    style: TableStyle
    globalAlign: TextAlign
    colAligns: Array<TextAlign | undefined>
    hasHeader: boolean
  },
): string {
  if (rows.length === 0 || rows[0].length === 0) return ''
  const colCount = rows[0].length
  const widths = Array.from({ length: colCount }, (_, c) => {
    const maxCell = rows.reduce((m, row) => Math.max(m, displayWidth(row[c] ?? '')), 0)
    return Math.max(opts.style === 'markdown' ? 3 : 1, maxCell)
  })
  const alignOf = (col: number): TextAlign => opts.colAligns[col] ?? opts.globalAlign

  if (opts.style === 'markdown') {
    const formatRow = (row: string[]) =>
      `| ${row.map((cell, c) => padToWidth(cell, widths[c], alignOf(c))).join(' | ')} |`
    const sep = `| ${widths
      .map((w, c) => {
        const a = alignOf(c)
        if (a === 'center') return `:${'-'.repeat(Math.max(1, w - 2))}:`
        if (a === 'right') return `${'-'.repeat(Math.max(2, w - 1))}:`
        return `:${'-'.repeat(Math.max(2, w - 1))}`
      })
      .join(' | ')} |`
    if (opts.hasHeader) {
      return [formatRow(rows[0]), sep, ...rows.slice(1).map(formatRow)].join('\n')
    }
    return rows.map(formatRow).join('\n')
  }

  if (opts.style === 'compact') {
    const formatRow = (row: string[]) =>
      row.map((cell, c) => padToWidth(cell, widths[c], alignOf(c))).join('  ')
    if (opts.hasHeader) {
      const divider = widths.map((w) => '─'.repeat(w)).join('  ')
      return [formatRow(rows[0]), divider, ...rows.slice(1).map(formatRow)].join('\n')
    }
    return rows.map(formatRow).join('\n')
  }

  const glyphs: Record<
    Exclude<TableStyle, 'markdown' | 'compact'>,
    {
      tl: string
      tm: string
      tr: string
      ml: string
      mm: string
      mr: string
      bl: string
      bm: string
      br: string
      h: string
      v: string
    }
  > = {
    unicode: {
      tl: '┌', tm: '┬', tr: '┐',
      ml: '├', mm: '┼', mr: '┤',
      bl: '└', bm: '┴', br: '┘',
      h: '─', v: '│',
    },
    double: {
      tl: '╔', tm: '╦', tr: '╗',
      ml: '╠', mm: '╬', mr: '╣',
      bl: '╚', bm: '╩', br: '╝',
      h: '═', v: '║',
    },
    rounded: {
      tl: '╭', tm: '┬', tr: '╮',
      ml: '├', mm: '┼', mr: '┤',
      bl: '╰', bm: '┴', br: '╯',
      h: '─', v: '│',
    },
    mysql: {
      tl: '+', tm: '+', tr: '+',
      ml: '+', mm: '+', mr: '+',
      bl: '+', bm: '+', br: '+',
      h: '-', v: '|',
    },
  }

  const g = glyphs[opts.style]
  const rule = (l: string, m: string, r: string) =>
    `${l}${widths.map((w) => g.h.repeat(w + 2)).join(m)}${r}`
  const formatRow = (row: string[]) =>
    `${g.v}${row.map((cell, c) => ` ${padToWidth(cell, widths[c], alignOf(c))} `).join(g.v)}${g.v}`

  const out: string[] = [rule(g.tl, g.tm, g.tr)]
  if (opts.hasHeader) {
    out.push(formatRow(rows[0]))
    if (rows.length > 1) {
      out.push(rule(g.ml, g.mm, g.mr))
      for (const row of rows.slice(1)) out.push(formatRow(row))
    }
  } else {
    for (const row of rows) out.push(formatRow(row))
  }
  out.push(rule(g.bl, g.bm, g.br))
  return out.join('\n')
}

export function AsciiBoxTreeBuilderTool() {
  const t = useLocalizedCopy(COPY)
  const [mode, setMode] = useState<BuilderMode>('tree')

  // Tree mode state
  const [treeInput, setTreeInput] = useState<string>('')
  const [treeStyle, setTreeStyle] = useState<TreeStyle>('unicode')
  const [alignComments, setAlignComments] = useState(true)
  const [autoSlash, setAutoSlash] = useState(true)
  const [showRoot, setShowRoot] = useState(false)
  const [rootLabel, setRootLabel] = useState('my-project/')
  const [emojiIcons, setEmojiIcons] = useState(false)

  // Box mode state
  const [boxTitle, setBoxTitle] = useState('')
  const [boxBody, setBoxBody] = useState('')
  const [boxBorder, setBoxBorder] = useState<BoxBorderStyle>('rounded')
  const [boxAlign, setBoxAlign] = useState<TextAlign>('left')
  const [boxPadding, setBoxPadding] = useState(2)
  const [boxMinWidth, setBoxMinWidth] = useState(0)
  const [boxWrapper, setBoxWrapper] = useState<CommentWrapper>('none')

  // Table mode state
  const [tableInput, setTableInput] = useState('')
  const [tableStyle, setTableStyle] = useState<TableStyle>('unicode')
  const [tableAlign, setTableAlign] = useState<TextAlign>('left')
  const [tableColAligns, setTableColAligns] = useState<Array<TextAlign | undefined>>([])
  const [tableHasHeader, setTableHasHeader] = useState(true)

  const parsedTable = useMemo(() => parseTableData(tableInput), [tableInput])
  const tableColCount = parsedTable[0]?.length ?? 0

  const output = useMemo(() => {
    if (mode === 'tree') {
      return renderTree(treeInput, {
        style: treeStyle,
        alignComments,
        autoSlash,
        showRoot,
        rootLabel,
        emojiIcons,
      })
    }
    if (mode === 'box') {
      return renderBox(boxBody, {
        title: boxTitle,
        border: boxBorder,
        align: boxAlign,
        padding: boxPadding,
        minWidth: boxMinWidth,
        wrapper: boxWrapper,
      })
    }
    return renderTable(parsedTable, {
      style: tableStyle,
      globalAlign: tableAlign,
      colAligns: tableColAligns,
      hasHeader: tableHasHeader,
    })
  }, [
    mode,
    treeInput,
    treeStyle,
    alignComments,
    autoSlash,
    showRoot,
    rootLabel,
    emojiIcons,
    boxBody,
    boxTitle,
    boxBorder,
    boxAlign,
    boxPadding,
    boxMinWidth,
    boxWrapper,
    parsedTable,
    tableStyle,
    tableAlign,
    tableColAligns,
    tableHasHeader,
  ])

  const stats = useMemo(() => {
    const lines = output ? output.split('\n') : []
    const maxWidth = lines.reduce((m, l) => Math.max(m, displayWidth(l)), 0)
    return { lines: lines.length, maxWidth, chars: output.length }
  }, [output])

  const fencedOutput = output ? `\`\`\`text\n${output}\n\`\`\`` : ''
  const activeModeLabel =
    mode === 'tree' ? t.tabTree : mode === 'box' ? t.tabBox : t.tabTable

  const cycleColumnAlign = (colIndex: number) => {
    setTableColAligns((prev) => {
      const next = [...prev]
      const current = next[colIndex]
      next[colIndex] =
        current === undefined
          ? 'left'
          : current === 'left'
            ? 'center'
            : current === 'center'
              ? 'right'
              : undefined
      return next
    })
  }

  const downloadOutput = () => {
    if (!output || typeof window === 'undefined') return
    const blob = new Blob([output], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `ascii-${mode}.txt`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-4">
      {/* Mode selector tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'tree', label: t.tabTree, icon: FolderTree },
              { id: 'box', label: t.tabBox, icon: Square },
              { id: 'table', label: t.tabTable, icon: Table2 },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <ToolButton
              key={id}
              variant={mode === id ? 'primary' : 'secondary'}
              size="md"
              onClick={() => setMode(id)}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{label}</span>
            </ToolButton>
          ))}
        </div>
        <ToolBadge tone="accent2">{t.cjkBadge}</ToolBadge>
      </div>

      {/* Live metrics */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile label={t.statLines} value={stats.lines} />
        <StatTile label={t.statMaxWidth} value={stats.maxWidth} sub={t.statMaxWidthSub} />
        <StatTile label={t.statChars} value={stats.chars} />
        <StatTile label={t.statMode} value={activeModeLabel} />
      </div>

      {/* Two-column workspace */}
      <div className="grid gap-4 lg:grid-cols-2">
        <ToolPanel
          eyebrow={t.eyebrowInput}
          title={
            mode === 'tree'
              ? t.treeTitle
              : mode === 'box'
                ? t.boxTitle
                : t.tableTitle
          }
          actions={
            mode === 'tree' ? (
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    ['frontend', t.presetFrontend],
                    ['nodeApi', t.presetNodeApi],
                    ['monorepo', t.presetMonorepo],
                  ] as const
                ).map(([key, label]) => (
                  <ToolButton
                    key={key}
                    variant="ghost"
                    size="sm"
                    onClick={() => setTreeInput(TREE_PRESETS[key])}
                  >
                    <Sparkles className="h-3 w-3" />
                    <span>{label}</span>
                  </ToolButton>
                ))}
              </div>
            ) : mode === 'box' ? (
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => {
                  setBoxTitle(DEFAULT_BOX_TITLE)
                  setBoxBody(DEFAULT_BOX_TEXT)
                }}
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>{t.boxLoadSample}</span>
              </ToolButton>
            ) : mode === 'table' ? (
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => {
                  setTableInput(DEFAULT_TABLE_TEXT)
                  setTableColAligns([])
                }}
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>{t.tableLoadSample}</span>
              </ToolButton>
            ) : undefined
          }
        >
          {mode === 'tree' && (
            <div className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <ToolField label={t.treeStyleLabel}>
                  <ToolSelect
                    value={treeStyle}
                    onChange={(e) => setTreeStyle(e.target.value as TreeStyle)}
                  >
                    <option value="unicode">{t.treeStyleUnicode}</option>
                    <option value="ascii">{t.treeStyleAscii}</option>
                    <option value="rounded">{t.treeStyleRounded}</option>
                    <option value="markdown">{t.treeStyleMarkdown}</option>
                  </ToolSelect>
                </ToolField>

                <ToolField label={t.treeRootLabel}>
                  <ToolInput
                    value={rootLabel}
                    onChange={(e) => setRootLabel(e.target.value)}
                    disabled={!showRoot}
                    className="pt-mono text-xs"
                  />
                </ToolField>
              </div>

              <div className="flex flex-wrap gap-3 py-1">
                <ToolToggle
                  checked={alignComments}
                  onChange={setAlignComments}
                  label={t.treeAlignComments}
                />
                <ToolToggle
                  checked={autoSlash}
                  onChange={setAutoSlash}
                  label={t.treeAutoSlash}
                />
                <ToolToggle
                  checked={showRoot}
                  onChange={setShowRoot}
                  label={t.treeShowRoot}
                />
                <ToolToggle
                  checked={emojiIcons}
                  onChange={setEmojiIcons}
                  label={t.treeEmojiIcons}
                />
              </div>

              <ToolField label={t.treeInputLabel} hint={t.treeInputHint}>
                <ToolTextarea
                  rows={11}
                  value={treeInput}
                  onChange={(e) => setTreeInput(e.target.value)}
                  placeholder={TREE_PRESETS.frontend}
                  className="pt-mono text-xs"
                />
              </ToolField>
            </div>
          )}

          {mode === 'box' && (
            <div className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <ToolField label={t.boxHeaderLabel}>
                  <ToolInput
                    value={boxTitle}
                    onChange={(e) => setBoxTitle(e.target.value)}
                    placeholder={DEFAULT_BOX_TITLE}
                    className="text-xs"
                  />
                </ToolField>

                <ToolField label={t.boxBorderLabel}>
                  <ToolSelect
                    value={boxBorder}
                    onChange={(e) => setBoxBorder(e.target.value as BoxBorderStyle)}
                  >
                    <option value="single">{t.boxBorderSingle}</option>
                    <option value="double">{t.boxBorderDouble}</option>
                    <option value="rounded">{t.boxBorderRounded}</option>
                    <option value="heavy">{t.boxBorderHeavy}</option>
                    <option value="ascii">{t.boxBorderAscii}</option>
                    <option value="dashed">{t.boxBorderDashed}</option>
                    <option value="stars">{t.boxBorderStars}</option>
                  </ToolSelect>
                </ToolField>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <ToolField label={t.boxAlignLabel}>
                  <div className="flex gap-1">
                    {(
                      [
                        ['left', AlignLeft, t.alignLeft],
                        ['center', AlignCenter, t.alignCenter],
                        ['right', AlignRight, t.alignRight],
                      ] as const
                    ).map(([a, Icon, title]) => (
                      <ToolButton
                        key={a}
                        variant={boxAlign === a ? 'primary' : 'ghost'}
                        size="sm"
                        onClick={() => setBoxAlign(a)}
                        title={title}
                        className="flex-1"
                      >
                        <Icon className="h-3.5 w-3.5" />
                      </ToolButton>
                    ))}
                  </div>
                </ToolField>

                <ToolField label={`${t.boxPaddingLabel}: ${boxPadding}`}>
                  <input
                    type="range"
                    min={1}
                    max={6}
                    value={boxPadding}
                    onChange={(e) => setBoxPadding(Number(e.target.value))}
                    className="mt-2 w-full accent-[var(--pt-accent)]"
                  />
                </ToolField>

                <ToolField label={t.boxMinWidthLabel} hint={t.boxMinWidthHint}>
                  <ToolInput
                    type="number"
                    min={0}
                    max={140}
                    value={boxMinWidth}
                    onChange={(e) => {
                      const n = Number(e.target.value)
                      setBoxMinWidth(Number.isFinite(n) ? Math.min(140, Math.max(0, Math.floor(n))) : 0)
                    }}
                    className="pt-mono text-xs"
                  />
                </ToolField>
              </div>

              <ToolField label={t.boxCommentLabel}>
                <ToolSelect
                  value={boxWrapper}
                  onChange={(e) => setBoxWrapper(e.target.value as CommentWrapper)}
                >
                  <option value="none">{t.boxCommentNone}</option>
                  <option value="slash">{t.boxCommentSlash}</option>
                  <option value="hash">{t.boxCommentHash}</option>
                  <option value="dash">{t.boxCommentDash}</option>
                  <option value="cblock">{t.boxCommentCblock}</option>
                  <option value="html">{t.boxCommentHtml}</option>
                </ToolSelect>
              </ToolField>

              <ToolField label={t.boxContentLabel}>
                <ToolTextarea
                  rows={7}
                  value={boxBody}
                  onChange={(e) => setBoxBody(e.target.value)}
                  placeholder={DEFAULT_BOX_TEXT}
                  className="pt-mono text-xs"
                />
              </ToolField>
            </div>
          )}

          {mode === 'table' && (
            <div className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <ToolField label={t.tableStyleLabel}>
                  <ToolSelect
                    value={tableStyle}
                    onChange={(e) => setTableStyle(e.target.value as TableStyle)}
                  >
                    <option value="unicode">{t.tableStyleUnicode}</option>
                    <option value="double">{t.tableStyleDouble}</option>
                    <option value="rounded">{t.tableStyleRounded}</option>
                    <option value="mysql">{t.tableStyleMysql}</option>
                    <option value="markdown">{t.tableStyleMarkdown}</option>
                    <option value="compact">{t.tableStyleCompact}</option>
                  </ToolSelect>
                </ToolField>

                <ToolField label={t.tableAlignLabel}>
                  <div className="flex gap-1">
                    {(
                      [
                        ['left', AlignLeft, t.alignLeft],
                        ['center', AlignCenter, t.alignCenter],
                        ['right', AlignRight, t.alignRight],
                      ] as const
                    ).map(([a, Icon, label]) => (
                      <ToolButton
                        key={a}
                        variant={tableAlign === a ? 'primary' : 'ghost'}
                        size="sm"
                        onClick={() => setTableAlign(a)}
                        title={label}
                        className="flex-1"
                      >
                        <Icon className="h-3.5 w-3.5" />
                      </ToolButton>
                    ))}
                  </div>
                </ToolField>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 py-0.5">
                <ToolToggle
                  checked={tableHasHeader}
                  onChange={setTableHasHeader}
                  label={t.tableHeaderToggle}
                />
              </div>

              {tableColCount > 0 && (
                <ToolField
                  label={t.tableColAlignLabel}
                  hint={t.tableColAlignHint}
                  actions={
                    tableColAligns.some(Boolean) ? (
                      <ToolButton
                        variant="ghost"
                        size="sm"
                        onClick={() => setTableColAligns([])}
                      >
                        {t.tableResetCols}
                      </ToolButton>
                    ) : undefined
                  }
                >
                  <div className="flex flex-wrap gap-1.5">
                    {Array.from({ length: tableColCount }, (_, idx) => {
                      const override = tableColAligns[idx]
                      const effective = override ?? tableAlign
                      const code = effective === 'left' ? 'L' : effective === 'center' ? 'C' : 'R'
                      const headerName = parsedTable[0]?.[idx]?.slice(0, 10) || `C${idx + 1}`
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => cycleColumnAlign(idx)}
                          className={cn(
                            'cursor-pointer border px-2 py-1 pt-mono text-xs transition-colors',
                            override
                              ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                              : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink)]',
                          )}
                        >
                          {headerName}: {code}
                        </button>
                      )
                    })}
                  </div>
                </ToolField>
              )}

              <ToolField label={t.tableInputLabel} hint={t.tableInputHint}>
                <ToolTextarea
                  rows={8}
                  value={tableInput}
                  onChange={(e) => setTableInput(e.target.value)}
                  placeholder={DEFAULT_TABLE_TEXT}
                  className="pt-mono text-xs"
                />
              </ToolField>
            </div>
          )}
        </ToolPanel>

        <ToolPanel
          eyebrow={t.eyebrowOutput}
          title={t.titleOutput}
          actions={
            <div className="flex flex-wrap items-center gap-1.5">
              <CopyButton value={output} />
              <CopyButton value={fencedOutput} label={t.copyMarkdown} />
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={downloadOutput}
                disabled={!output}
              >
                <Download className="h-3.5 w-3.5" />
                <span>{t.downloadTxt}</span>
              </ToolButton>
            </div>
          }
        >
          <CodeOutput
            value={output}
            copyable={false}
            className="min-h-[340px] max-h-[540px] overflow-auto !whitespace-pre !break-normal"
          />
        </ToolPanel>
      </div>
    </div>
  )
}
