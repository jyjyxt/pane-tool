import { Check, Clipboard, Download, RotateCcw, Sparkles } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
  ToolTextarea,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { downloadDataUrl } from '#/lib/download'
import { canvasToBlob } from '#/tools/image/imageUtils'
import { ShareToXButton } from '#/tools/social/ShareToXButton'

type LanguageId =
  | 'typescript'
  | 'python'
  | 'json'
  | 'html'
  | 'css'
  | 'rust'
  | 'go'
  | 'sql'
  | 'bash'
  | 'plain'

type WindowStyle = 'macos' | 'minimal' | 'sharp' | 'none'

type TokenKind =
  | 'plain'
  | 'keyword'
  | 'string'
  | 'number'
  | 'comment'
  | 'fn'
  | 'type'
  | 'operator'
  | 'tag'
  | 'attr'

interface Token {
  kind: TokenKind
  text: string
}

interface EditorTheme {
  id: string
  label: string
  bg: string
  headerBg: string
  border: string
  text: string
  muted: string
  highlightBg: string
  tokens: Record<TokenKind, string>
}

interface BackdropPreset {
  id: string
  label: Record<LocaleId, string>
  kind: 'gradient' | 'solid' | 'transparent'
  stops?: [string, string]
  angle?: number
  color?: string
}

const EDITOR_THEMES: EditorTheme[] = [
  {
    id: 'tokyo-night',
    label: 'Tokyo Night',
    bg: '#1a1b26',
    headerBg: '#16161e',
    border: 'rgba(255,255,255,0.12)',
    text: '#c0caf5',
    muted: '#565f89',
    highlightBg: 'rgba(122, 162, 247, 0.16)',
    tokens: {
      plain: '#c0caf5',
      keyword: '#bb9af7',
      string: '#9ece6a',
      number: '#ff9e64',
      comment: '#565f89',
      fn: '#7aa2f7',
      type: '#2ac3de',
      operator: '#89ddff',
      tag: '#f7768e',
      attr: '#e0af68',
    },
  },
  {
    id: 'dracula',
    label: 'Dracula',
    bg: '#282a36',
    headerBg: '#21222c',
    border: 'rgba(255,255,255,0.12)',
    text: '#f8f8f2',
    muted: '#6272a4',
    highlightBg: 'rgba(189, 147, 249, 0.18)',
    tokens: {
      plain: '#f8f8f2',
      keyword: '#ff79c6',
      string: '#f1fa8c',
      number: '#bd93f9',
      comment: '#6272a4',
      fn: '#50fa7b',
      type: '#8be9fd',
      operator: '#ff79c6',
      tag: '#ff79c6',
      attr: '#50fa7b',
    },
  },
  {
    id: 'nord',
    label: 'Nord',
    bg: '#2e3440',
    headerBg: '#272c36',
    border: 'rgba(216,222,233,0.14)',
    text: '#eceff4',
    muted: '#616e88',
    highlightBg: 'rgba(136, 192, 208, 0.16)',
    tokens: {
      plain: '#eceff4',
      keyword: '#81a1c1',
      string: '#a3be8c',
      number: '#b48ead',
      comment: '#616e88',
      fn: '#88c0d0',
      type: '#8fbcbb',
      operator: '#81a1c1',
      tag: '#81a1c1',
      attr: '#d08770',
    },
  },
  {
    id: 'one-dark',
    label: 'One Dark Pro',
    bg: '#21252b',
    headerBg: '#1c1f24',
    border: 'rgba(255,255,255,0.1)',
    text: '#abb2bf',
    muted: '#5c6370',
    highlightBg: 'rgba(97, 175, 239, 0.16)',
    tokens: {
      plain: '#abb2bf',
      keyword: '#c678dd',
      string: '#98c379',
      number: '#d19a66',
      comment: '#5c6370',
      fn: '#61afef',
      type: '#e5c07b',
      operator: '#56b6c2',
      tag: '#e06c75',
      attr: '#d19a66',
    },
  },
  {
    id: 'github-light',
    label: 'GitHub Light',
    bg: '#ffffff',
    headerBg: '#f6f8fa',
    border: 'rgba(27,31,36,0.14)',
    text: '#24292f',
    muted: '#8c959f',
    highlightBg: 'rgba(9, 105, 218, 0.1)',
    tokens: {
      plain: '#24292f',
      keyword: '#cf222e',
      string: '#0a3069',
      number: '#0550ae',
      comment: '#6e7781',
      fn: '#8250df',
      type: '#953800',
      operator: '#cf222e',
      tag: '#116329',
      attr: '#0550ae',
    },
  },
  {
    id: 'solarized-dark',
    label: 'Solarized Dark',
    bg: '#002b36',
    headerBg: '#073642',
    border: 'rgba(147,161,161,0.18)',
    text: '#93a1a1',
    muted: '#586e75',
    highlightBg: 'rgba(42, 161, 152, 0.18)',
    tokens: {
      plain: '#93a1a1',
      keyword: '#859900',
      string: '#2aa198',
      number: '#d33682',
      comment: '#586e75',
      fn: '#268bd2',
      type: '#b58900',
      operator: '#859900',
      tag: '#268bd2',
      attr: '#b58900',
    },
  },
]

const BACKDROPS: BackdropPreset[] = [
  {
    id: 'sunset',
    label: { en: 'Sunset Glow', 'zh-CN': '日落暮光', ja: 'サンセット' },
    kind: 'gradient',
    stops: ['#ff6b6b', '#5f27cd'],
    angle: 135,
  },
  {
    id: 'ocean',
    label: { en: 'Deep Ocean', 'zh-CN': '深海极光', ja: 'ディープオーシャン' },
    kind: 'gradient',
    stops: ['#0ea5e9', '#1e3a8a'],
    angle: 135,
  },
  {
    id: 'mint',
    label: { en: 'Emerald Mist', 'zh-CN': '翡翠薄雾', ja: 'エメラルド' },
    kind: 'gradient',
    stops: ['#10b981', '#0f766e'],
    angle: 135,
  },
  {
    id: 'amber',
    label: { en: 'Warm Amber', 'zh-CN': '琥珀暖阳', ja: 'アンバー' },
    kind: 'gradient',
    stops: ['#f59e0b', '#dc2626'],
    angle: 135,
  },
  {
    id: 'candy',
    label: { en: 'Neon Candy', 'zh-CN': '霓虹粉蓝', ja: 'ネオンキャンディ' },
    kind: 'gradient',
    stops: ['#ec4899', '#6366f1'],
    angle: 135,
  },
  {
    id: 'slate',
    label: { en: 'Charcoal Slate', 'zh-CN': '炭黑质感', ja: 'スレート' },
    kind: 'solid',
    color: '#1e293b',
  },
  {
    id: 'paper',
    label: { en: 'Warm Paper', 'zh-CN': '暖白纸张', ja: 'ウォームペーパー' },
    kind: 'solid',
    color: '#f3f1ea',
  },
  {
    id: 'transparent',
    label: { en: 'Transparent', 'zh-CN': '透明背景', ja: '透過背景' },
    kind: 'transparent',
  },
]

const LANGUAGE_KEYWORDS: Record<LanguageId, Set<string>> = {
  typescript: new Set([
    'async', 'await', 'break', 'case', 'catch', 'class', 'const', 'continue', 'default', 'delete',
    'do', 'else', 'enum', 'export', 'extends', 'false', 'finally', 'for', 'from', 'function',
    'if', 'implements', 'import', 'in', 'instanceof', 'interface', 'let', 'new', 'null', 'of',
    'private', 'protected', 'public', 'readonly', 'return', 'static', 'super', 'switch', 'this',
    'throw', 'true', 'try', 'type', 'typeof', 'undefined', 'var', 'void', 'while', 'yield', 'as',
  ]),
  python: new Set([
    'and', 'as', 'assert', 'async', 'await', 'break', 'class', 'continue', 'def', 'del', 'elif',
    'else', 'except', 'False', 'finally', 'for', 'from', 'global', 'if', 'import', 'in', 'is',
    'lambda', 'None', 'nonlocal', 'not', 'or', 'pass', 'raise', 'return', 'True', 'try', 'while',
    'with', 'yield', 'match', 'case',
  ]),
  rust: new Set([
    'as', 'async', 'await', 'break', 'const', 'continue', 'crate', 'else', 'enum', 'extern',
    'false', 'fn', 'for', 'if', 'impl', 'in', 'let', 'loop', 'match', 'mod', 'move', 'mut', 'pub',
    'ref', 'return', 'self', 'Self', 'static', 'struct', 'super', 'trait', 'true', 'type', 'unsafe',
    'use', 'where', 'while',
  ]),
  go: new Set([
    'break', 'case', 'chan', 'const', 'continue', 'default', 'defer', 'else', 'fallthrough', 'false',
    'for', 'func', 'go', 'goto', 'if', 'import', 'interface', 'map', 'nil', 'package', 'range',
    'return', 'select', 'struct', 'switch', 'true', 'type', 'var',
  ]),
  sql: new Set([
    'SELECT', 'FROM', 'WHERE', 'INSERT', 'INTO', 'VALUES', 'UPDATE', 'SET', 'DELETE', 'CREATE',
    'TABLE', 'INDEX', 'JOIN', 'LEFT', 'RIGHT', 'INNER', 'OUTER', 'ON', 'AS', 'GROUP', 'BY',
    'ORDER', 'ASC', 'DESC', 'LIMIT', 'OFFSET', 'AND', 'OR', 'NOT', 'NULL', 'IS', 'IN', 'DISTINCT',
    'HAVING', 'UNION', 'ALL', 'CASE', 'WHEN', 'THEN', 'ELSE', 'END', 'WITH', 'PRIMARY', 'KEY',
  ]),
  bash: new Set([
    'if', 'then', 'else', 'elif', 'fi', 'for', 'in', 'do', 'done', 'while', 'case', 'esac',
    'function', 'local', 'export', 'return', 'echo', 'set', 'cd', 'exit', 'true', 'false',
  ]),
  css: new Set([
    'display', 'grid', 'flex', 'position', 'color', 'background', 'border', 'padding', 'margin',
    'font', 'width', 'height', 'transform', 'transition', 'animation', 'var', 'calc', 'clamp',
    'important', 'media', 'keyframes', 'supports', 'root',
  ]),
  json: new Set(['true', 'false', 'null']),
  html: new Set([]),
  plain: new Set([]),
}

const SAMPLE_SNIPPETS: Record<LanguageId, { title: string; code: string }> = {
  typescript: {
    title: 'debounce.ts',
    code: `// Lightweight typed debounce helper
export function debounce<T extends (...args: never[]) => void>(
  fn: T,
  waitMs = 200,
): (...args: Parameters<T>) => void {
  let timer: ReturnType<typeof setTimeout> | undefined

  return (...args) => {
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => fn(...args), waitMs)
  }
}`,
  },
  python: {
    title: 'pipeline.py',
    code: `from dataclasses import dataclass
from typing import Iterable

@dataclass(frozen=True)
class Metric:
    name: str
    value: float

def summarize(items: Iterable[Metric]) -> dict[str, float]:
    """Compute averages grouped by metric name."""
    totals: dict[str, list[float]] = {}
    for item in items:
        totals.setdefault(item.name, []).append(item.value)
    return {k: round(sum(v) / len(v), 2) for k, v in totals.items()}`,
  },
  json: {
    title: 'panetool.config.json',
    code: `{
  "name": "panetool",
  "privacy": "100% local",
  "features": ["zero-upload", "offline-ready", "retina-export"],
  "export": {
    "scale": 2,
    "format": "png",
    "shadow": true
  }
}`,
  },
  html: {
    title: 'card.html',
    code: `<article class="card" data-featured="true">
  <header class="card-header">
    <h2>Privacy-First Local Tools</h2>
    <span class="badge">Offline</span>
  </header>
  <p>Process images, code, and data directly in your browser.</p>
</article>`,
  },
  css: {
    title: 'glass.css',
    code: `/* Frosted glass card surface */
.glass-panel {
  background: rgba(255, 255, 255, 0.14);
  backdrop-filter: blur(18px) saturate(160%);
  border: 1px solid rgba(255, 255, 255, 0.24);
  border-radius: 16px;
  box-shadow: 0 20px 50px rgba(15, 23, 42, 0.25);
}`,
  },
  rust: {
    title: 'stats.rs',
    code: `/// Compute arithmetic mean of a non-empty slice
pub fn mean(values: &[f64]) -> Option<f64> {
    if values.is_empty() {
        return None;
    }
    let sum: f64 = values.iter().copied().sum();
    Some(sum / values.len() as f64)
}`,
  },
  go: {
    title: 'worker.go',
    code: `package pool

import "context"

func Run(ctx context.Context, jobs <-chan func()) {
	for {
		select {
		case <-ctx.Done():
			return
		case job, ok := <-jobs:
			if !ok {
				return
			}
			job()
		}
	}
}`,
  },
  sql: {
    title: 'retention.sql',
    code: `-- Daily active users over the past 7 days
SELECT
  DATE(created_at) AS active_day,
  COUNT(DISTINCT user_id) AS dau
FROM events
WHERE created_at >= CURRENT_DATE - INTERVAL '7 days'
GROUP BY active_day
ORDER BY active_day DESC;`,
  },
  bash: {
    title: 'release.sh',
    code: `#!/usr/bin/env bash
set -euo pipefail

echo "Building production bundle..."
pnpm build
pnpm validate:catalog
echo "All checks passed."`,
  },
  plain: {
    title: 'notes.txt',
    code: `PaneTool Local Code Card
------------------------
Paste any plain text, logs, or ASCII diagrams here
and export a crisp 1x / 2x / 3x PNG image locally.`,
  },
}

function tokenizeLine(line: string, lang: LanguageId): Token[] {
  if (lang === 'plain' || !line) {
    return [{ kind: 'plain', text: line }]
  }

  const tokens: Token[] = []
  let i = 0
  const len = line.length
  const keywords = LANGUAGE_KEYWORDS[lang]

  const push = (kind: TokenKind, text: string) => {
    if (!text) return
    const prev = tokens[tokens.length - 1]
    if (prev && prev.kind === kind) {
      prev.text += text
    } else {
      tokens.push({ kind, text })
    }
  }

  while (i < len) {
    const ch = line[i]
    const next = line[i + 1]

    // Comments
    if (
      ((lang === 'typescript' || lang === 'rust' || lang === 'go' || lang === 'css') && ch === '/' && next === '/') ||
      ((lang === 'python' || lang === 'bash') && ch === '#') ||
      (lang === 'sql' && ch === '-' && next === '-')
    ) {
      push('comment', line.slice(i))
      break
    }

    if ((lang === 'typescript' || lang === 'rust' || lang === 'go' || lang === 'css') && ch === '/' && next === '*') {
      const end = line.indexOf('*/', i + 2)
      const slice = end === -1 ? line.slice(i) : line.slice(i, end + 2)
      push('comment', slice)
      i += slice.length
      continue
    }

    if (lang === 'html' && line.startsWith('<!--', i)) {
      const end = line.indexOf('-->', i + 4)
      const slice = end === -1 ? line.slice(i) : line.slice(i, end + 3)
      push('comment', slice)
      i += slice.length
      continue
    }

    // HTML tags
    if (lang === 'html' && ch === '<') {
      const match = line.slice(i).match(/^<\/?[a-zA-Z][a-zA-Z0-9-]*/)
      if (match) {
        push('tag', match[0])
        i += match[0].length
        continue
      }
    }
    if (lang === 'html' && (ch === '>' || (ch === '/' && next === '>'))) {
      const s = ch === '/' ? '/>' : '>'
      push('tag', s)
      i += s.length
      continue
    }

    // Strings
    if (ch === '"' || ch === "'" || ch === '`') {
      const quote = ch
      let j = i + 1
      while (j < len) {
        if (line[j] === '\\') {
          j += 2
          continue
        }
        if (line[j] === quote) {
          j += 1
          break
        }
        j += 1
      }
      const raw = line.slice(i, j)
      if (lang === 'json' && quote === '"') {
        const after = line.slice(j).trimStart()
        push(after.startsWith(':') ? 'attr' : 'string', raw)
      } else {
        push('string', raw)
      }
      i = j
      continue
    }

    // Numbers
    if (/[0-9]/.test(ch) && (i === 0 || !/[a-zA-Z0-9_$]/.test(line[i - 1]))) {
      const m = line.slice(i).match(/^(?:0x[0-9a-fA-F_]+|\d[\d_]*(?:\.[\d_]+)?(?:[eE][+-]?\d+)?(?:px|rem|em|%|ms|s)?)/)
      if (m) {
        push('number', m[0])
        i += m[0].length
        continue
      }
    }

    // Decorators / CSS selectors / at-rules
    if ((lang === 'python' || lang === 'css') && ch === '@') {
      const m = line.slice(i).match(/^@[a-zA-Z_-][a-zA-Z0-9_-]*/)
      if (m) {
        push('keyword', m[0])
        i += m[0].length
        continue
      }
    }

    // Identifiers
    if (/[a-zA-Z_$]/.test(ch)) {
      const m = line.slice(i).match(/^[a-zA-Z_$][a-zA-Z0-9_$-]*/)
      if (m) {
        const word = m[0]
        const lookup = lang === 'sql' ? word.toUpperCase() : word
        const afterChar = line[i + word.length]
        if (lang === 'html' && afterChar === '=') {
          push('attr', word)
        } else if (lang === 'css' && afterChar === ':') {
          push('attr', word)
        } else if (keywords.has(lookup)) {
          push('keyword', word)
        } else if (afterChar === '(') {
          push('fn', word)
        } else if (/^[A-Z][a-zA-Z0-9_]*$/.test(word) && lang !== 'sql') {
          push('type', word)
        } else {
          push('plain', word)
        }
        i += word.length
        continue
      }
    }

    // Operators
    if (/[=+\-*/<>!&|?:]/.test(ch)) {
      push('operator', ch)
      i += 1
      continue
    }

    push('plain', ch)
    i += 1
  }

  return tokens
}

const MAX_HIGHLIGHT_LINE = 1_000_000
const MAX_HIGHLIGHT_RANGE = 500

function parseHighlightLines(spec: string): Set<number> {
  const result = new Set<number>()
  for (const part of spec.split(',')) {
    const trimmed = part.trim()
    if (!trimmed) continue
    const range = trimmed.match(/^(\d+)\s*-\s*(\d+)$/)
    if (range) {
      const a = Number(range[1])
      const b = Number(range[2])
      if (!Number.isSafeInteger(a) || !Number.isSafeInteger(b)) continue
      const start = Math.max(1, Math.min(a, b))
      if (start > MAX_HIGHLIGHT_LINE) continue
      const end = Math.min(Math.max(a, b), start + MAX_HIGHLIGHT_RANGE, MAX_HIGHLIGHT_LINE)
      const count = end - start
      for (let i = 0; i <= count && i <= MAX_HIGHLIGHT_RANGE; i++) {
        result.add(start + i)
      }
    } else if (/^\d+$/.test(trimmed)) {
      const n = Number(trimmed)
      if (Number.isSafeInteger(n) && n >= 1 && n <= MAX_HIGHLIGHT_LINE) {
        result.add(n)
      }
    }
  }
  return result
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2))
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.lineTo(x + w - radius, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius)
  ctx.lineTo(x + w, y + h - radius)
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h)
  ctx.lineTo(x + radius, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius)
  ctx.lineTo(x, y + radius)
  ctx.quadraticCurveTo(x, y, x + radius, y)
  ctx.closePath()
}

interface RenderOptions {
  code: string
  language: LanguageId
  theme: EditorTheme
  backdrop: BackdropPreset
  windowStyle: WindowStyle
  windowTitle: string
  padding: number
  fontSize: number
  borderRadius: number
  showLineNumbers: boolean
  startLine: number
  highlightLines: Set<number>
  showShadow: boolean
  watermark: string
  scale: number
}

function renderCodeCanvas(canvas: HTMLCanvasElement, opts: RenderOptions): { width: number; height: number } {
  const ctx = canvas.getContext('2d')
  if (!ctx) return { width: 0, height: 0 }

  const lines = opts.code.replace(/\r\n/g, '\n').replace(/\t/g, '  ').split('\n')
  const lineHeight = Math.round(opts.fontSize * 1.62)
  const fontSpec = `500 ${opts.fontSize}px "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`

  // Measure lines first
  ctx.font = fontSpec
  let maxLineWidth = 320
  const tokenized = lines.map((line) => tokenizeLine(line, opts.language))
  for (const line of lines) {
    const w = ctx.measureText(line).width
    if (w > maxLineWidth) maxLineWidth = w
  }

  const maxLineNo = opts.startLine + lines.length - 1
  const gutterDigits = Math.max(2, String(maxLineNo).length)
  const gutterWidth = opts.showLineNumbers ? gutterDigits * opts.fontSize * 0.65 + 26 : 0

  const cardPadX = 24
  const cardPadTop = 18
  const cardPadBottom = 22
  const headerHeight = opts.windowStyle === 'none' && !opts.windowTitle.trim() ? 0 : 42

  const cardWidth = Math.max(440, Math.ceil(cardPadX * 2 + gutterWidth + maxLineWidth + 12))
  const cardHeight = Math.ceil(headerHeight + cardPadTop + lines.length * lineHeight + cardPadBottom)

  const outerPadX = opts.padding
  const outerPadY = opts.padding
  const totalWidth = cardWidth + outerPadX * 2
  const totalHeight = cardHeight + outerPadY * 2

  canvas.width = Math.round(totalWidth * opts.scale)
  canvas.height = Math.round(totalHeight * opts.scale)

  ctx.save()
  ctx.scale(opts.scale, opts.scale)
  ctx.clearRect(0, 0, totalWidth, totalHeight)

  // Backdrop
  if (opts.backdrop.kind === 'gradient' && opts.backdrop.stops) {
    const rad = ((opts.backdrop.angle ?? 135) * Math.PI) / 180
    const cx = totalWidth / 2
    const cy = totalHeight / 2
    const len = Math.hypot(totalWidth, totalHeight) / 2
    const grad = ctx.createLinearGradient(
      cx - Math.cos(rad) * len,
      cy - Math.sin(rad) * len,
      cx + Math.cos(rad) * len,
      cy + Math.sin(rad) * len,
    )
    grad.addColorStop(0, opts.backdrop.stops[0])
    grad.addColorStop(1, opts.backdrop.stops[1])
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, totalWidth, totalHeight)
  } else if (opts.backdrop.kind === 'solid' && opts.backdrop.color) {
    ctx.fillStyle = opts.backdrop.color
    ctx.fillRect(0, 0, totalWidth, totalHeight)
  }

  const cardX = outerPadX
  const cardY = outerPadY
  const radius = opts.windowStyle === 'sharp' ? 2 : opts.borderRadius

  // Card drop shadow
  ctx.save()
  if (opts.showShadow) {
    ctx.shadowColor = 'rgba(0, 0, 0, 0.42)'
    ctx.shadowBlur = 42
    ctx.shadowOffsetX = 0
    ctx.shadowOffsetY = 20
  }
  drawRoundedRect(ctx, cardX, cardY, cardWidth, cardHeight, radius)
  ctx.fillStyle = opts.theme.bg
  ctx.fill()
  ctx.restore()

  // Clip card interior
  ctx.save()
  drawRoundedRect(ctx, cardX, cardY, cardWidth, cardHeight, radius)
  ctx.clip()

  // Window header
  if (headerHeight > 0) {
    ctx.fillStyle = opts.theme.headerBg
    ctx.fillRect(cardX, cardY, cardWidth, headerHeight)

    const cy = cardY + headerHeight / 2
    if (opts.windowStyle === 'macos') {
      const dots = ['#ff5f56', '#ffbd2e', '#27c93f']
      dots.forEach((color, idx) => {
        ctx.beginPath()
        ctx.arc(cardX + 22 + idx * 20, cy, 6, 0, Math.PI * 2)
        ctx.fillStyle = color
        ctx.fill()
      })
    } else if (opts.windowStyle === 'minimal') {
      for (let idx = 0; idx < 3; idx++) {
        ctx.beginPath()
        ctx.arc(cardX + 22 + idx * 18, cy, 5, 0, Math.PI * 2)
        ctx.strokeStyle = opts.theme.muted
        ctx.lineWidth = 1.5
        ctx.stroke()
      }
    } else if (opts.windowStyle === 'sharp') {
      ctx.fillStyle = opts.theme.muted
      ctx.fillRect(cardX + 18, cy - 4, 8, 8)
      ctx.fillRect(cardX + 32, cy - 4, 8, 8)
      ctx.fillRect(cardX + 46, cy - 4, 8, 8)
    }

    if (opts.windowTitle.trim()) {
      ctx.font = '600 12.5px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
      ctx.fillStyle = opts.theme.muted
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(opts.windowTitle.trim(), cardX + cardWidth / 2, cy)
    }

    // Subtle header divider
    ctx.fillStyle = opts.theme.border
    ctx.fillRect(cardX, cardY + headerHeight - 1, cardWidth, 1)
  }

  // Code lines
  ctx.font = fontSpec
  ctx.textBaseline = 'middle'
  const codeStartY = cardY + headerHeight + cardPadTop

  tokenized.forEach((tokens, rowIdx) => {
    const lineNo = opts.startLine + rowIdx
    const rowTop = codeStartY + rowIdx * lineHeight
    const rowMid = rowTop + lineHeight / 2

    if (opts.highlightLines.has(lineNo)) {
      ctx.fillStyle = opts.theme.highlightBg
      ctx.fillRect(cardX, rowTop, cardWidth, lineHeight)
      ctx.fillStyle = opts.theme.tokens.fn
      ctx.fillRect(cardX, rowTop, 3, lineHeight)
    }

    if (opts.showLineNumbers) {
      ctx.textAlign = 'right'
      ctx.fillStyle = opts.theme.muted
      ctx.fillText(String(lineNo), cardX + cardPadX + gutterWidth - 18, rowMid)
    }

    ctx.textAlign = 'left'
    let cursorX = cardX + cardPadX + gutterWidth
    for (const token of tokens) {
      ctx.fillStyle = opts.theme.tokens[token.kind]
      ctx.fillText(token.text, cursorX, rowMid)
      cursorX += ctx.measureText(token.text).width
    }
  })

  ctx.restore()

  // Card crisp border
  drawRoundedRect(ctx, cardX + 0.5, cardY + 0.5, cardWidth - 1, cardHeight - 1, radius)
  ctx.strokeStyle = opts.theme.border
  ctx.lineWidth = 1
  ctx.stroke()

  // Optional watermark in backdrop bottom-right
  if (opts.watermark.trim() && opts.padding >= 24) {
    ctx.font = '600 11px "JetBrains Mono", ui-monospace, monospace'
    ctx.textAlign = 'right'
    ctx.textBaseline = 'bottom'
    ctx.fillStyle =
      opts.backdrop.id === 'paper'
        ? 'rgba(30, 41, 59, 0.55)'
        : opts.backdrop.kind === 'transparent'
          ? 'rgba(148, 163, 184, 0.7)'
          : 'rgba(255, 255, 255, 0.72)'
    ctx.fillText(opts.watermark.trim(), totalWidth - 16, totalHeight - 10)
  }

  ctx.restore()
  return { width: totalWidth, height: totalHeight }
}

const COPY: Record<
  LocaleId,
  {
    previewPanel: string
    editorPanel: string
    stylePanel: string
    codeLabel: string
    language: string
    theme: string
    backdrop: string
    windowStyle: string
    windowTitle: string
    watermark: string
    padding: string
    fontSize: string
    borderRadius: string
    scale: string
    startLine: string
    highlightLines: string
    highlightHint: string
    lineNumbers: string
    dropShadow: string
    downloadPng: string
    copyImage: string
    copiedImage: string
    copyUnsupported: string
    loadSample: string
    reset: string
    winMacos: string
    winMinimal: string
    winSharp: string
    winNone: string
    dimensions: string
  }
> = {
  en: {
    previewPanel: 'Live Code Card Preview',
    editorPanel: 'Code & Highlighting',
    stylePanel: 'Card Styling & Export',
    codeLabel: 'Source Code',
    language: 'Language',
    theme: 'Editor Theme',
    backdrop: 'Canvas Backdrop',
    windowStyle: 'Window Chrome',
    windowTitle: 'Window Title / Filename',
    watermark: 'Corner Watermark (optional)',
    padding: 'Outer Padding',
    fontSize: 'Font Size',
    borderRadius: 'Corner Radius',
    scale: 'Export Resolution',
    startLine: 'Start Line #',
    highlightLines: 'Highlight Lines',
    highlightHint: 'e.g. 2,5-8',
    lineNumbers: 'Line Numbers',
    dropShadow: 'Drop Shadow',
    downloadPng: 'Download PNG',
    copyImage: 'Copy PNG',
    copiedImage: 'Image Copied',
    copyUnsupported: 'Clipboard image copy requires HTTPS or a supported browser.',
    loadSample: 'Load Sample',
    reset: 'Reset',
    winMacos: 'macOS Traffic Lights',
    winMinimal: 'Minimal Outline',
    winSharp: 'Sharp Terminal',
    winNone: 'No Header',
    dimensions: 'Export Size',
  },
  'zh-CN': {
    previewPanel: '高清代码卡片实时预览',
    editorPanel: '代码与语法配置',
    stylePanel: '样式与导出设置',
    codeLabel: '源代码内容',
    language: '编程语言',
    theme: '代码配色主题',
    backdrop: '画布背景',
    windowStyle: '窗口样式',
    windowTitle: '窗口标题 / 文件名',
    watermark: '角落署名水印（可选）',
    padding: '外边距 Padding',
    fontSize: '字体大小',
    borderRadius: '窗口圆角',
    scale: '导出倍率',
    startLine: '起始行号',
    highlightLines: '高亮行号',
    highlightHint: '例如 2,5-8',
    lineNumbers: '显示行号',
    dropShadow: '窗口阴影',
    downloadPng: '导出高清 PNG',
    copyImage: '复制图片',
    copiedImage: '已复制图片',
    copyUnsupported: '当前浏览器环境不支持直接复制 PNG 到剪贴板，请使用导出 PNG。',
    loadSample: '载入示例',
    reset: '重置样式',
    winMacos: 'macOS 三色圆点',
    winMinimal: '极简描边圆点',
    winSharp: '硬朗终端风',
    winNone: '无标题栏',
    dimensions: '导出分辨率',
  },
  ja: {
    previewPanel: 'コードカード リアルタイムプレビュー',
    editorPanel: 'コード＆シンタックス',
    stylePanel: 'デザイン＆書き出し設定',
    codeLabel: 'ソースコード',
    language: '言語',
    theme: 'エディタテーマ',
    backdrop: '背景スタイル',
    windowStyle: 'ウィンドウ枠',
    windowTitle: 'タイトル / ファイル名',
    watermark: '透かしテキスト（任意）',
    padding: '外側余白',
    fontSize: 'フォントサイズ',
    borderRadius: '角丸',
    scale: '書き出し解像度',
    startLine: '開始行番号',
    highlightLines: 'ハイライト行',
    highlightHint: '例: 2,5-8',
    lineNumbers: '行番号を表示',
    dropShadow: 'ドロップシャドウ',
    downloadPng: 'PNG をダウンロード',
    copyImage: '画像をコピー',
    copiedImage: 'コピー完了',
    copyUnsupported: 'お使いの環境では画像コピーに非対応です。PNGダウンロードをご利用ください。',
    loadSample: 'サンプル読込',
    reset: 'リセット',
    winMacos: 'macOS ドット',
    winMinimal: 'ミニマル枠線',
    winSharp: 'シャープ端末風',
    winNone: 'ヘッダーなし',
    dimensions: '出力サイズ',
  },
}

export function CodeToImageTool() {
  const copy = useLocalizedCopy(COPY)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  const [language, setLanguage] = useState<LanguageId>('typescript')
  const [code, setCode] = useState(SAMPLE_SNIPPETS.typescript.code)
  const [windowTitle, setWindowTitle] = useState(SAMPLE_SNIPPETS.typescript.title)
  const [themeId, setThemeId] = useState('tokyo-night')
  const [backdropId, setBackdropId] = useState('sunset')
  const [windowStyle, setWindowStyle] = useState<WindowStyle>('macos')
  const [padding, setPadding] = useState(48)
  const [fontSize, setFontSize] = useState(14)
  const [borderRadius, setBorderRadius] = useState(14)
  const [showLineNumbers, setShowLineNumbers] = useState(true)
  const [startLine, setStartLine] = useState(1)
  const [highlightSpec, setHighlightSpec] = useState('2-5')
  const [showShadow, setShowShadow] = useState(true)
  const [watermark, setWatermark] = useState('')
  const [scale, setScale] = useState<1 | 2 | 3>(2)
  const [logicalSize, setLogicalSize] = useState({ width: 0, height: 0 })
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'error'>('idle')

  const theme = useMemo(
    () => EDITOR_THEMES.find((t) => t.id === themeId) ?? EDITOR_THEMES[0],
    [themeId],
  )
  const backdrop = useMemo(
    () => BACKDROPS.find((b) => b.id === backdropId) ?? BACKDROPS[0],
    [backdropId],
  )
  const highlightLines = useMemo(() => parseHighlightLines(highlightSpec), [highlightSpec])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const dims = renderCodeCanvas(canvas, {
      code,
      language,
      theme,
      backdrop,
      windowStyle,
      windowTitle,
      padding,
      fontSize,
      borderRadius,
      showLineNumbers,
      startLine: Math.max(1, startLine),
      highlightLines,
      showShadow,
      watermark,
      scale,
    })
    setLogicalSize(dims)
  }, [
    code,
    language,
    theme,
    backdrop,
    windowStyle,
    windowTitle,
    padding,
    fontSize,
    borderRadius,
    showLineNumbers,
    startLine,
    highlightLines,
    showShadow,
    watermark,
    scale,
  ])

  const handleLanguageChange = (nextLang: LanguageId) => {
    setLanguage(nextLang)
    const sample = SAMPLE_SNIPPETS[nextLang]
    if (Object.values(SAMPLE_SNIPPETS).some((s) => s.code === code)) {
      setCode(sample.code)
      setWindowTitle(sample.title)
    }
  }

  const handleLoadSample = () => {
    const sample = SAMPLE_SNIPPETS[language]
    setCode(sample.code)
    setWindowTitle(sample.title)
  }

  const handleReset = () => {
    setThemeId('tokyo-night')
    setBackdropId('sunset')
    setWindowStyle('macos')
    setPadding(48)
    setFontSize(14)
    setBorderRadius(14)
    setShowLineNumbers(true)
    setStartLine(1)
    setHighlightSpec('')
    setShowShadow(true)
    setWatermark('')
    setScale(2)
  }

  const handleDownload = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const safeName = (windowTitle.trim() || `code-${language}`).replace(/[^a-zA-Z0-9._-]+/g, '-')
    downloadDataUrl(canvas.toDataURL('image/png'), `${safeName}-${scale}x.png`, {
      brand: true,
    })
  }, [language, scale, windowTitle])

  const handleCopyImage = useCallback(async () => {
    const canvas = canvasRef.current
    if (!canvas) return
    if (typeof ClipboardItem === 'undefined' || !navigator.clipboard?.write) {
      setCopyStatus('error')
      return
    }
    try {
      const blobPromise = new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((blob) => {
          if (blob) resolve(blob)
          else reject(new Error('no blob'))
        }, 'image/png')
      })
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blobPromise })])
      setCopyStatus('copied')
      window.setTimeout(() => setCopyStatus('idle'), 1800)
    } catch {
      setCopyStatus('error')
    }
  }, [])

  const exportPx = `${logicalSize.width * scale} × ${logicalSize.height * scale} px`

  return (
    <div className="space-y-4">
      <ToolPanel
        title={copy.previewPanel}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ToolBadge tone="neutral">{`${copy.dimensions}: ${exportPx}`}</ToolBadge>
            <ToolButton variant="secondary" size="sm" onClick={handleCopyImage}>
              {copyStatus === 'copied' ? (
                <Check className="h-3.5 w-3.5" />
              ) : (
                <Clipboard className="h-3.5 w-3.5" />
              )}
              <span>{copyStatus === 'copied' ? copy.copiedImage : copy.copyImage}</span>
            </ToolButton>
            <ToolButton variant="primary" size="sm" onClick={handleDownload}>
              <Download className="h-3.5 w-3.5" />
              <span>{copy.downloadPng}</span>
            </ToolButton>
            <ShareToXButton
              toolId="code-to-image"
              getImageBlob={() =>
                canvasRef.current
                  ? canvasToBlob(canvasRef.current, 'image/png', 1)
                  : null
              }
            />
          </div>
        }
      >
        {copyStatus === 'error' && (
          <div className="mb-3 border border-[var(--pt-danger)] bg-[var(--pt-surface-alt)] px-3 py-2 text-xs text-[var(--pt-danger)]">
            {copy.copyUnsupported}
          </div>
        )}
        <div
          className="flex min-h-[260px] items-center justify-center overflow-x-auto border border-[var(--pt-border)] p-4"
          style={{
            backgroundImage:
              'linear-gradient(45deg, var(--pt-surface-alt) 25%, transparent 25%), linear-gradient(-45deg, var(--pt-surface-alt) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, var(--pt-surface-alt) 75%), linear-gradient(-45deg, transparent 75%, var(--pt-surface-alt) 75%)',
            backgroundSize: '18px 18px',
            backgroundPosition: '0 0, 0 9px, 9px -9px, -9px 0',
          }}
        >
          <canvas
            ref={canvasRef}
            className="h-auto max-w-full"
            style={{ maxHeight: '540px', objectFit: 'contain' }}
          />
        </div>
      </ToolPanel>

      <div className="grid gap-4 lg:grid-cols-12">
        <ToolPanel
          title={copy.editorPanel}
          className="lg:col-span-7"
          actions={
            <ToolButton variant="ghost" size="sm" onClick={handleLoadSample}>
              <Sparkles className="h-3.5 w-3.5" />
              <span>{copy.loadSample}</span>
            </ToolButton>
          }
        >
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <ToolField label={copy.language}>
                <ToolSelect
                  value={language}
                  onChange={(e) => handleLanguageChange(e.target.value as LanguageId)}
                >
                  <option value="typescript">TypeScript / JavaScript</option>
                  <option value="python">Python</option>
                  <option value="json">JSON</option>
                  <option value="html">HTML / JSX</option>
                  <option value="css">CSS</option>
                  <option value="rust">Rust</option>
                  <option value="go">Go</option>
                  <option value="sql">SQL</option>
                  <option value="bash">Bash / Shell</option>
                  <option value="plain">Plain Text</option>
                </ToolSelect>
              </ToolField>

              <ToolField label={copy.windowTitle}>
                <ToolInput
                  value={windowTitle}
                  onChange={(e) => setWindowTitle(e.target.value)}
                  placeholder="app.tsx"
                />
              </ToolField>
            </div>

            <ToolField label={copy.codeLabel}>
              <ToolTextarea
                rows={13}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                spellCheck={false}
                className="pt-mono text-xs leading-relaxed"
              />
            </ToolField>

            <div className="grid gap-3 sm:grid-cols-2">
              <ToolField label={copy.highlightLines} hint={copy.highlightHint}>
                <ToolInput
                  value={highlightSpec}
                  onChange={(e) => setHighlightSpec(e.target.value)}
                  placeholder="2,5-8"
                />
              </ToolField>
              <ToolField label={copy.startLine}>
                <ToolInput
                  type="number"
                  min={1}
                  max={9999}
                  value={startLine}
                  onChange={(e) => setStartLine(Math.max(1, Number(e.target.value) || 1))}
                />
              </ToolField>
            </div>
          </div>
        </ToolPanel>

        <ToolPanel
          title={copy.stylePanel}
          className="lg:col-span-5"
          actions={
            <ToolButton variant="ghost" size="sm" onClick={handleReset}>
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{copy.reset}</span>
            </ToolButton>
          }
        >
          <div className="space-y-3.5">
            <div className="grid gap-3 sm:grid-cols-2">
              <ToolField label={copy.theme}>
                <ToolSelect value={themeId} onChange={(e) => setThemeId(e.target.value)}>
                  {EDITOR_THEMES.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </ToolSelect>
              </ToolField>

              <ToolField label={copy.windowStyle}>
                <ToolSelect
                  value={windowStyle}
                  onChange={(e) => setWindowStyle(e.target.value as WindowStyle)}
                >
                  <option value="macos">{copy.winMacos}</option>
                  <option value="minimal">{copy.winMinimal}</option>
                  <option value="sharp">{copy.winSharp}</option>
                  <option value="none">{copy.winNone}</option>
                </ToolSelect>
              </ToolField>
            </div>

            <ToolField label={copy.backdrop}>
              <div className="grid grid-cols-4 gap-2">
                {BACKDROPS.map((item) => {
                  const active = item.id === backdropId
                  const bgStyle =
                    item.kind === 'gradient' && item.stops
                      ? { background: `linear-gradient(135deg, ${item.stops[0]}, ${item.stops[1]})` }
                      : item.kind === 'solid'
                        ? { background: item.color }
                        : {
                            backgroundImage:
                              'linear-gradient(45deg, #cbd5e1 25%, transparent 25%), linear-gradient(-45deg, #cbd5e1 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #cbd5e1 75%), linear-gradient(-45deg, transparent 75%, #cbd5e1 75%)',
                            backgroundSize: '10px 10px',
                            backgroundPosition: '0 0, 0 5px, 5px -5px, -5px 0',
                          }
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setBackdropId(item.id)}
                      title={item.label.en}
                      className={`flex h-9 cursor-pointer items-end justify-center border p-1 transition-transform ${
                        active
                          ? 'scale-[1.03] border-2 border-[var(--pt-accent)] ring-1 ring-[var(--pt-accent)]'
                          : 'border-[var(--pt-border)]'
                      }`}
                      style={bgStyle}
                    />
                  )
                })}
              </div>
            </ToolField>

            <div className="grid gap-3 sm:grid-cols-2">
              <ToolField label={`${copy.padding} (${padding}px)`}>
                <input
                  type="range"
                  min={0}
                  max={96}
                  step={4}
                  value={padding}
                  onChange={(e) => setPadding(Number(e.target.value))}
                  className="w-full accent-[var(--pt-accent)]"
                />
              </ToolField>

              <ToolField label={`${copy.fontSize} (${fontSize}px)`}>
                <input
                  type="range"
                  min={11}
                  max={22}
                  step={1}
                  value={fontSize}
                  onChange={(e) => setFontSize(Number(e.target.value))}
                  className="w-full accent-[var(--pt-accent)]"
                />
              </ToolField>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <ToolField label={`${copy.borderRadius} (${borderRadius}px)`}>
                <input
                  type="range"
                  min={0}
                  max={28}
                  step={2}
                  value={borderRadius}
                  onChange={(e) => setBorderRadius(Number(e.target.value))}
                  className="w-full accent-[var(--pt-accent)]"
                />
              </ToolField>

              <ToolField label={copy.scale}>
                <div className="grid grid-cols-3 gap-1.5">
                  {([1, 2, 3] as const).map((s) => (
                    <ToolButton
                      key={s}
                      variant={scale === s ? 'primary' : 'secondary'}
                      size="sm"
                      onClick={() => setScale(s)}
                    >
                      {`${s}x`}
                    </ToolButton>
                  ))}
                </div>
              </ToolField>
            </div>

            <ToolField label={copy.watermark}>
              <ToolInput
                value={watermark}
                onChange={(e) => setWatermark(e.target.value)}
                placeholder="@panetool"
              />
            </ToolField>

            <div className="flex flex-wrap gap-4 pt-1">
              <ToolToggle
                checked={showLineNumbers}
                onChange={setShowLineNumbers}
                label={copy.lineNumbers}
              />
              <ToolToggle
                checked={showShadow}
                onChange={setShowShadow}
                label={copy.dropShadow}
              />
            </div>
          </div>
        </ToolPanel>
      </div>
    </div>
  )
}
