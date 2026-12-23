import { Download, Layers, Sparkles } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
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
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type SplitStrategy = 'recursive' | 'fixed' | 'sentence' | 'markdown'

interface TextChunk {
  index: number
  start: number
  end: number
  text: string
  tokens: number
  overlapPrevLen: number
  overlapNextLen: number
}

interface HighlightSegment {
  start: number
  end: number
  text: string
  chunkIndices: number[]
}

const CHUNK_PALETTE = [
  'rgba(245, 50, 111, 0.20)',
  'rgba(132, 87, 234, 0.22)',
  'rgba(16, 168, 203, 0.22)',
  'rgba(132, 189, 0, 0.22)',
  'rgba(245, 158, 11, 0.24)',
  'rgba(236, 72, 153, 0.20)',
]

const CHUNK_BORDERS = [
  '#F5326F',
  '#8457EA',
  '#10A8CB',
  '#6B9B00',
  '#D97706',
  '#EC4899',
]

function estimateTokens(text: string): number {
  if (!text) return 0
  let cjk = 0
  let other = 0
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i)
    if (
      (code >= 0x4e00 && code <= 0x9fff) ||
      (code >= 0x3040 && code <= 0x30ff) ||
      (code >= 0xac00 && code <= 0xd7af)
    ) {
      cjk++
    } else {
      other++
    }
  }
  return Math.max(1, Math.round(cjk * 0.85 + other / 4))
}

function splitToSpans(
  text: string,
  strategy: SplitStrategy,
  chunkSize: number,
  overlap: number,
): Array<{ start: number; end: number }> {
  const n = text.length
  if (n === 0) return []
  const size = Math.max(30, chunkSize)
  const ov = Math.max(0, Math.min(overlap, size - 10))
  const spans: Array<{ start: number; end: number }> = []

  if (strategy === 'fixed') {
    const step = Math.max(1, size - ov)
    for (let start = 0; start < n; start += step) {
      const end = Math.min(n, start + size)
      spans.push({ start, end })
      if (end >= n) break
    }
    return spans
  }

  // Build atomic boundary units with exact source indices
  const findBoundary = (from: number, targetEnd: number, minEnd: number): number => {
    if (targetEnd >= n) return n
    const windowStart = Math.max(from + Math.floor(size * 0.45), minEnd, from + 1)
    if (windowStart >= targetEnd) return targetEnd
    const slice = text.slice(windowStart, targetEnd)

    const patterns: RegExp[] =
      strategy === 'markdown'
        ? [/\n(?=#{1,6}\s)/g, /\n\n+/g, /\n/g, /(?<=[.!?。！？])\s+/g]
        : strategy === 'sentence'
          ? [/(?<=[.!?。！？])\s+/g, /[。！？]/g, /\n+/g, /\s+/g]
          : [/\n\n+/g, /\n/g, /(?<=[.!?。！？])\s+/g, /[。！？]/g, /\s+/g]

    for (const rx of patterns) {
      let lastEnd = -1
      let m: RegExpExecArray | null
      rx.lastIndex = 0
      while ((m = rx.exec(slice)) !== null) {
        lastEnd = m.index + m[0].length
      }
      if (lastEnd > 0) {
        return windowStart + lastEnd
      }
    }
    return targetEnd
  }

  let start = 0
  let prevEnd = 0
  let guard = 0
  while (start < n && guard < 2000) {
    guard++
    const rawEnd = Math.min(n, start + size)
    const end = rawEnd < n ? findBoundary(start, rawEnd, prevEnd) : n
    const safeEnd = Math.min(n, Math.max(start + 1, prevEnd + 1, end))
    spans.push({ start, end: safeEnd })
    prevEnd = safeEnd
    if (safeEnd >= n) break

    const maxOv = Math.floor((safeEnd - start) * 0.5)
    const effOv = Math.min(ov, maxOv)
    let nextStart = Math.max(start + 1, safeEnd - effOv)
    // Snap overlap start gently forward to word/line boundary when overlap > 0
    if (effOv > 0 && nextStart > start + 1 && nextStart < safeEnd - 8) {
      const boundaryIdx = text.indexOf(' ', nextStart)
      if (boundaryIdx !== -1 && boundaryIdx - nextStart <= 14 && boundaryIdx < safeEnd - 4) {
        nextStart = boundaryIdx + 1
      }
    }
    start = nextStart
  }

  return spans
}

function buildChunks(
  text: string,
  strategy: SplitStrategy,
  chunkSize: number,
  overlap: number,
  trimChunks: boolean,
): TextChunk[] {
  const spans = splitToSpans(text, strategy, chunkSize, overlap)
  const rawChunks = spans.map((sp, index) => {
    let s = sp.start
    let e = sp.end
    if (trimChunks) {
      while (s < e && /\s/.test(text[s])) s++
      while (e > s && /\s/.test(text[e - 1])) e--
    }
    const content = text.slice(s, e)
    return {
      index,
      start: s,
      end: e,
      text: content,
      tokens: estimateTokens(content),
      overlapPrevLen: 0,
      overlapNextLen: 0,
    }
  })

  for (let i = 0; i < rawChunks.length; i++) {
    if (i > 0) {
      const prev = rawChunks[i - 1]
      const cur = rawChunks[i]
      const ov = Math.max(0, Math.min(prev.end, cur.end) - Math.max(prev.start, cur.start))
      cur.overlapPrevLen = ov
      prev.overlapNextLen = ov
    }
  }
  return rawChunks
}

function buildHighlightSegments(text: string, chunks: TextChunk[]): HighlightSegment[] {
  if (!text) return []
  const points = new Set<number>([0, text.length])
  for (const c of chunks) {
    points.add(c.start)
    points.add(c.end)
  }
  const sorted = Array.from(points).sort((a, b) => a - b)
  const segments: HighlightSegment[] = []
  for (let i = 0; i < sorted.length - 1; i++) {
    const start = sorted[i]
    const end = sorted[i + 1]
    if (end <= start) continue
    const mid = (start + end) / 2
    const chunkIndices: number[] = []
    for (const c of chunks) {
      if (mid >= c.start && mid <= c.end) {
        chunkIndices.push(c.index)
      }
    }
    segments.push({
      start,
      end,
      text: text.slice(start, end),
      chunkIndices,
    })
  }
  return segments
}

function downloadText(content: string, filename: string, mime = 'application/json;charset=utf-8') {
  const blob = new Blob([content], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1500)
}

const SAMPLES: Record<string, { label: string; text: string }> = {
  ragEn: {
    label: 'RAG Architecture (EN)',
    text: `# Retrieval-Augmented Generation (RAG) Chunking Guide

Effective chunking is the single highest-leverage factor in RAG retrieval accuracy. When chunks are too large, embedding vectors blur multiple topics together and dilute cosine similarity. When chunks are too small, crucial context such as pronouns, tables, or caveats gets severed from the answer.

## Choosing Chunk Size & Overlap

Most production pipelines start with 300 to 600 characters (roughly 80–160 tokens) for FAQ search, or 800 to 1,200 characters for dense technical manuals. Adding 10% to 20% overlap ensures that sentences crossing a boundary remain intact in at least one neighboring chunk.

## Recursive vs. Markdown-Aware Splitting

A recursive character splitter tries paragraph breaks first, then single newlines, then sentence boundaries, and only falls back to raw character cuts as a last resort. For structured documentation, splitting on Markdown headings preserves section hierarchy and lets you attach heading metadata to every vector record.`,
  },
  ragZh: {
    label: 'RAG 检索分块指南 (ZH)',
    text: `# 检索增强生成（RAG）文本分块最佳实践

在构建本地知识库与大模型问答系统时，文档切片（Chunking）直接决定向量召回的精准度。如果单个分块过大，向量表征会混杂多个主题导致相似度稀释；如果分块过小，又会截断前提条件、主语指代或完整步骤，导致模型产生幻觉。

## 如何设置 Chunk Size 与 Overlap 重叠区

对于客服 FAQ 与短条款检索，通常建议将分块长度控制在 200~400 字；对于长篇技术手册与法律合同，建议设置在 500~800 字，并保留 15%~20% 的 Overlap 重叠文本。重叠区域能够确保跨边界的完整句子和上下文语义不丢失。

## 递归分割与 Markdown 结构感知

递归字符分割器会优先按段落双换行切分，其次按单换行与句号（。！？）切分，尽量避免把一句话从中间硬截断。对于结构化文档，结合标题层级切分还可以把章节路径写入元数据，大幅提升多跳检索召回率。`,
  },
  codeDoc: {
    label: 'API Spec (Markdown)',
    text: `## POST /v1/embeddings

Creates an embedding vector representing the input text. Supports batching up to 2,048 inputs per request.

### Request Parameters
- model (string, required): Identifier of the embedding model such as text-embedding-3-small or bge-m3.
- input (string | array, required): Text chunk or array of text chunks to embed. Exceeding the model context window returns HTTP 400.
- dimensions (integer, optional): Shortens the output vector via Matryoshka truncation while preserving retrieval quality.

### Rate Limits & Retry Strategy
Clients should implement exponential backoff with jitter on HTTP 429 responses. Cache embeddings by SHA-256 content hash so unchanged chunks are never re-embedded during incremental re-indexing.`,
  },
}

const COPY: Record<
  LocaleId,
  {
    controlsTitle: string
    controlsEyebrow: string
    strategyLabel: string
    chunkSizeLabel: string
    overlapLabel: string
    trimLabel: string
    highlightOverlapLabel: string
    sourceTitle: string
    sourceEyebrow: string
    visualTitle: string
    visualEyebrow: string
    chunksTitle: string
    chunksEyebrow: string
    statChunks: string
    statAvgChars: string
    statAvgTokens: string
    statOverlapOverhead: string
    overlapLegend: string
    copyJson: string
    downloadJsonl: string
    overlapBadge: (prev: number, next: number) => string
    charsUnit: string
    tokensUnit: string
    allChunksBtn: string
    strategies: Record<SplitStrategy, string>
  }
> = {
  en: {
    controlsTitle: 'Chunking Strategy & Parameters',
    controlsEyebrow: 'RAG PIPELINE SIMULATOR',
    strategyLabel: 'Splitting Strategy',
    chunkSizeLabel: 'Chunk Size (chars)',
    overlapLabel: 'Chunk Overlap (chars)',
    trimLabel: 'Trim leading/trailing whitespace',
    highlightOverlapLabel: 'Highlight overlap zones distinctly',
    sourceTitle: 'Source Document',
    sourceEyebrow: 'PASTE DOCUMENT OR PICK SAMPLE',
    visualTitle: 'Visual Document Chunk & Overlap Map',
    visualEyebrow: 'COLOR-CODED BOUNDARIES · CLICK ANY CHUNK TO INSPECT',
    chunksTitle: 'Generated Chunks Inspector',
    chunksEyebrow: 'CHAR & ESTIMATED TOKEN COUNTS · JSONL EXPORT',
    statChunks: 'Total Chunks',
    statAvgChars: 'Avg Chunk Length',
    statAvgTokens: 'Avg Est. Tokens',
    statOverlapOverhead: 'Overlap Overhead',
    overlapLegend: 'Hatched / underlined = Overlap zone shared by adjacent chunks',
    copyJson: 'Copy JSON',
    downloadJsonl: 'Download .JSONL',
    overlapBadge: (p, n) => `Overlap ◀${p} / ▶${n}`,
    charsUnit: 'chars',
    tokensUnit: 'est. tok',
    allChunksBtn: 'Show All',
    strategies: {
      recursive: 'Recursive Character (Paragraph → Line → Sentence)',
      sentence: 'Sentence-Aware Boundary Splitter',
      markdown: 'Markdown Heading & Paragraph Aware',
      fixed: 'Fixed Sliding Character Window',
    },
  },
  'zh-CN': {
    controlsTitle: '分块策略与参数调节',
    controlsEyebrow: 'RAG 切片可视化调试器',
    strategyLabel: '切分策略',
    chunkSizeLabel: '分块大小 Chunk Size（字符）',
    overlapLabel: '重叠区 Overlap（字符）',
    trimLabel: '自动去除块首尾空白',
    highlightOverlapLabel: '高亮标出相邻分块重叠区域',
    sourceTitle: '原始长文档输入',
    sourceEyebrow: '粘贴任意文档或加载示例',
    visualTitle: '文档分块与重叠区彩色高亮视图',
    visualEyebrow: '直观查看切分边界与上下文重叠，点击块可定位聚焦',
    chunksTitle: '分块明细与向量入库预览',
    chunksEyebrow: '字符数 / 估算 Token 数 · 支持导出 JSONL',
    statChunks: '分块总数',
    statAvgChars: '平均字符长度',
    statAvgTokens: '平均估算 Token',
    statOverlapOverhead: '重叠冗余比例',
    overlapLegend: '虚线下划线区域 = 相邻两段共享的 Overlap 重叠上下文',
    copyJson: '复制 JSON',
    downloadJsonl: '导出 .JSONL',
    overlapBadge: (p, n) => `重叠 ◀${p} / ▶${n}`,
    charsUnit: '字符',
    tokensUnit: '估算 Token',
    allChunksBtn: '显示全部',
    strategies: {
      recursive: '递归字符切分（段落 → 换行 → 句子 → 词）',
      sentence: '句子边界优先切分（保护完整语义）',
      markdown: 'Markdown 标题与段落结构感知',
      fixed: '固定字符滑动窗口切分',
    },
  },
  ja: {
    controlsTitle: 'チャンキング戦略・パラメータ',
    controlsEyebrow: 'RAG チャンク可視化デバッガ',
    strategyLabel: '分割戦略',
    chunkSizeLabel: 'チャンクサイズ（文字数）',
    overlapLabel: 'オーバーラップ（文字数）',
    trimLabel: '前後の空白をトリム',
    highlightOverlapLabel: '重複（オーバーラップ）領域を強調表示',
    sourceTitle: '元ドキュメント',
    sourceEyebrow: 'テキストを貼り付けまたはサンプル選択',
    visualTitle: 'チャンク境界＆オーバーラップ可視化マップ',
    visualEyebrow: '色分けされた境界を確認・クリックでフォーカス',
    chunksTitle: 'チャンク一覧インスペクタ',
    chunksEyebrow: '文字数・推定トークン数・JSONL 書き出し対応',
    statChunks: 'チャンク総数',
    statAvgChars: '平均文字数',
    statAvgTokens: '平均推定トークン',
    statOverlapOverhead: '重複オーバーヘッド',
    overlapLegend: '点線下線 = 隣接チャンク間で共有されるオーバーラップ領域',
    copyJson: 'JSON コピー',
    downloadJsonl: '.JSONL 保存',
    overlapBadge: (p, n) => `重複 ◀${p} / ▶${n}`,
    charsUnit: '文字',
    tokensUnit: '推定 tok',
    allChunksBtn: 'すべて表示',
    strategies: {
      recursive: '再帰文字分割（段落 → 改行 → 文 → 語）',
      sentence: '文境界優先スプリッター',
      markdown: 'Markdown 見出し・段落ベース',
      fixed: '固定文字数スライディングウィンドウ',
    },
  },
}

export function RagChunkVisualizerTool() {
  const copy = useLocalizedCopy(COPY)
  const [sourceText, setSourceText] = useState<string>('')
  const [strategy, setStrategy] = useState<SplitStrategy>('recursive')
  const [chunkSize, setChunkSize] = useState<number>(280)
  const [overlap, setOverlap] = useState<number>(50)
  const [trimChunks, setTrimChunks] = useState<boolean>(true)
  const [highlightOverlap, setHighlightOverlap] = useState<boolean>(true)
  const [activeChunk, setActiveChunk] = useState<number | null>(null)

  const safeOverlap = Math.min(overlap, Math.max(0, chunkSize - 20))

  const chunks = useMemo(
    () => buildChunks(sourceText, strategy, chunkSize, safeOverlap, trimChunks),
    [sourceText, strategy, chunkSize, safeOverlap, trimChunks],
  )

  const segments = useMemo(
    () => buildHighlightSegments(sourceText, chunks),
    [sourceText, chunks],
  )

  const stats = useMemo(() => {
    if (chunks.length === 0) {
      return { avgChars: 0, avgTokens: 0, overheadPct: 0 }
    }
    const totalChunkChars = chunks.reduce((acc, c) => acc + c.text.length, 0)
    const totalTokens = chunks.reduce((acc, c) => acc + c.tokens, 0)
    const overheadPct =
      sourceText.length > 0
        ? Math.max(0, ((totalChunkChars - sourceText.length) / sourceText.length) * 100)
        : 0
    return {
      avgChars: Math.round(totalChunkChars / chunks.length),
      avgTokens: Math.round(totalTokens / chunks.length),
      overheadPct,
    }
  }, [chunks, sourceText.length])

  const jsonOutput = useMemo(
    () =>
      chunks.length === 0
        ? ''
        : JSON.stringify(
            chunks.map((c) => ({
              id: c.index + 1,
              start: c.start,
              end: c.end,
              chars: c.text.length,
              estimated_tokens: c.tokens,
              text: c.text,
            })),
            null,
            2,
          ),
    [chunks],
  )

  const jsonlOutput = useMemo(
    () =>
      chunks
        .map((c) =>
          JSON.stringify({
            id: c.index + 1,
            start: c.start,
            end: c.end,
            chars: c.text.length,
            estimated_tokens: c.tokens,
            text: c.text,
          }),
        )
        .join('\n'),
    [chunks],
  )

  return (
    <div className="space-y-4">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label={copy.statChunks} value={chunks.length} />
        <StatTile label={copy.statAvgChars} value={`${stats.avgChars} ${copy.charsUnit}`} />
        <StatTile label={copy.statAvgTokens} value={`~${stats.avgTokens}`} />
        <StatTile label={copy.statOverlapOverhead} value={`+${stats.overheadPct.toFixed(1)}%`} />
      </div>

      {/* Controls + Source Input */}
      <div className="grid gap-4 lg:grid-cols-12">
        <ToolPanel
          className="lg:col-span-5"
          eyebrow={copy.controlsEyebrow}
          title={copy.controlsTitle}
        >
          <div className="space-y-4">
            <ToolField label={copy.strategyLabel}>
              <ToolSelect
                value={strategy}
                onChange={(e) => setStrategy(e.target.value as SplitStrategy)}
              >
                {(Object.keys(copy.strategies) as SplitStrategy[]).map((st) => (
                  <option key={st} value={st}>
                    {copy.strategies[st]}
                  </option>
                ))}
              </ToolSelect>
            </ToolField>

            <ToolField label={copy.chunkSizeLabel} hint={`${chunkSize}`}>
              <div className="flex items-center gap-2">
                <input
                  type="range"
                  min={60}
                  max={2000}
                  step={10}
                  value={chunkSize}
                  onChange={(e) => setChunkSize(Number(e.target.value))}
                  className="flex-1 accent-[var(--pt-accent)]"
                />
                <ToolInput
                  type="number"
                  min={30}
                  max={4000}
                  value={chunkSize}
                  onChange={(e) => setChunkSize(Math.max(30, Number(e.target.value) || 100))}
                  className="w-20 pt-mono text-xs"
                />
              </div>
            </ToolField>

            <ToolField label={copy.overlapLabel} hint={`${safeOverlap}`}>
              <div className="flex items-center gap-2">
                <input
                  type="range"
                  min={0}
                  max={Math.min(600, Math.max(0, chunkSize - 20))}
                  step={5}
                  value={safeOverlap}
                  onChange={(e) => setOverlap(Number(e.target.value))}
                  className="flex-1 accent-[var(--pt-accent-2)]"
                />
                <ToolInput
                  type="number"
                  min={0}
                  max={Math.max(0, chunkSize - 20)}
                  value={safeOverlap}
                  onChange={(e) => setOverlap(Math.max(0, Number(e.target.value) || 0))}
                  className="w-20 pt-mono text-xs"
                />
              </div>
            </ToolField>

            <div className="space-y-2 border-t border-[var(--pt-border-subtle)] pt-3">
              <ToolToggle checked={trimChunks} onChange={setTrimChunks} label={copy.trimLabel} />
              <ToolToggle
                checked={highlightOverlap}
                onChange={setHighlightOverlap}
                label={copy.highlightOverlapLabel}
              />
            </div>

            {/* Mini Chunk Size Distribution Bars */}
            {chunks.length > 0 && (
              <div className="space-y-1.5 border-t border-[var(--pt-border-subtle)] pt-3">
                <div className="flex items-center justify-between text-[0.75rem] text-[var(--pt-ink-muted)]">
                  <span>Chunk Length Distribution</span>
                  <span className="pt-mono">Target: {chunkSize}</span>
                </div>
                <div className="flex h-14 items-end gap-1 rounded-[var(--pt-radius-input)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-2">
                  {chunks.slice(0, 40).map((c) => {
                    const pct = Math.min(100, Math.max(8, (c.text.length / Math.max(1, chunkSize)) * 100))
                    const color = CHUNK_BORDERS[c.index % CHUNK_BORDERS.length]
                    const selected = activeChunk === c.index
                    return (
                      <button
                        key={c.index}
                        type="button"
                        title={`Chunk #${c.index + 1}: ${c.text.length} chars (~${c.tokens} tok)`}
                        onClick={() => setActiveChunk(selected ? null : c.index)}
                        className="flex-1 cursor-pointer rounded-t transition-opacity"
                        style={{
                          height: `${pct}%`,
                          backgroundColor: color,
                          opacity: activeChunk === null || selected ? 0.9 : 0.25,
                        }}
                      />
                    )
                  })}
                </div>
              </div>
            )}
          </div>
        </ToolPanel>

        <ToolPanel
          className="lg:col-span-7"
          eyebrow={copy.sourceEyebrow}
          title={copy.sourceTitle}
          actions={
            <div className="flex flex-wrap gap-1.5">
              {Object.entries(SAMPLES).map(([key, sample]) => (
                <ToolButton
                  key={key}
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setSourceText(sample.text)
                    setActiveChunk(null)
                  }}
                >
                  <Sparkles className="h-3 w-3" />
                  {sample.label}
                </ToolButton>
              ))}
            </div>
          }
        >
          <ToolTextarea
            rows={12}
            value={sourceText}
            onChange={(e) => {
              setSourceText(e.target.value)
              setActiveChunk(null)
            }}
            placeholder={SAMPLES.ragEn.text}
            className="w-full text-xs leading-relaxed"
          />
        </ToolPanel>
      </div>

      {/* Visual Highlight Map */}
      <ToolPanel
        eyebrow={copy.visualEyebrow}
        title={copy.visualTitle}
        actions={
          activeChunk !== null && (
            <ToolButton size="sm" variant="ghost" onClick={() => setActiveChunk(null)}>
              {copy.allChunksBtn}
            </ToolButton>
          )
        }
      >
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--pt-ink-muted)]">
            <Layers className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
            <span>{copy.overlapLegend}</span>
          </div>

          <div className="min-h-[80px] max-h-[340px] overflow-y-auto rounded-[var(--pt-radius-input)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-4 text-sm leading-7 whitespace-pre-wrap text-[var(--pt-ink)]">
            {segments.map((seg, i) => {
              const isOverlap = seg.chunkIndices.length > 1
              const primaryIdx = seg.chunkIndices[0]
              const isDimmed =
                activeChunk !== null && !seg.chunkIndices.includes(activeChunk)

              if (seg.chunkIndices.length === 0) {
                return <span key={i}>{seg.text}</span>
              }

              const bg =
                isOverlap && highlightOverlap
                  ? 'repeating-linear-gradient(-45deg, rgba(245,50,111,0.22), rgba(245,50,111,0.22) 6px, rgba(132,87,234,0.24) 6px, rgba(132,87,234,0.24) 12px)'
                  : CHUNK_PALETTE[primaryIdx % CHUNK_PALETTE.length]

              return (
                <span
                  key={i}
                  onClick={() =>
                    setActiveChunk(
                      activeChunk === primaryIdx ? null : primaryIdx,
                    )
                  }
                  title={
                    isOverlap
                      ? `Overlap: Chunks ${seg.chunkIndices.map((n) => `#${n + 1}`).join(' & ')}`
                      : `Chunk #${primaryIdx + 1}`
                  }
                  className="cursor-pointer rounded-[3px] px-0.5 transition-opacity"
                  style={{
                    background: bg,
                    opacity: isDimmed ? 0.25 : 1,
                    borderBottom:
                      isOverlap && highlightOverlap
                        ? '2px dashed var(--pt-accent)'
                        : undefined,
                  }}
                >
                  {seg.text}
                </span>
              )
            })}
          </div>
        </div>
      </ToolPanel>

      {/* Chunk Inspector Cards */}
      <ToolPanel
        eyebrow={copy.chunksEyebrow}
        title={copy.chunksTitle}
        actions={
          <div className="flex flex-wrap items-center gap-1.5">
            <CopyButton value={jsonOutput} label={copy.copyJson} />
            <ToolButton
              size="sm"
              variant="secondary"
              disabled={chunks.length === 0}
              onClick={() => downloadText(jsonlOutput, 'rag-chunks.jsonl')}
            >
              <Download className="h-3.5 w-3.5" />
              {copy.downloadJsonl}
            </ToolButton>
          </div>
        }
      >
        <div className="grid gap-3 md:grid-cols-2">
          {chunks.map((c) => {
            const borderColor = CHUNK_BORDERS[c.index % CHUNK_BORDERS.length]
            const isSelected = activeChunk === c.index
            return (
              <div
                key={c.index}
                onClick={() => setActiveChunk(isSelected ? null : c.index)}
                className={`cursor-pointer rounded-[var(--pt-radius-input)] border p-3 transition-all ${
                  isSelected
                    ? 'bg-[var(--pt-accent-soft)] ring-1 ring-[var(--pt-accent)]'
                    : 'bg-[var(--pt-surface-alt)] hover:border-[var(--pt-border-strong)]'
                }`}
                style={{
                  borderColor: isSelected ? 'var(--pt-accent)' : 'var(--pt-border)',
                  borderLeftWidth: '4px',
                  borderLeftColor: borderColor,
                }}
              >
                <div className="mb-2 flex flex-wrap items-center justify-between gap-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="pt-mono text-xs font-bold text-[var(--pt-ink)]">
                      Chunk #{c.index + 1}
                    </span>
                    <ToolBadge tone="neutral">
                      {c.text.length} {copy.charsUnit}
                    </ToolBadge>
                    <ToolBadge tone="accent2">
                      ~{c.tokens} {copy.tokensUnit}
                    </ToolBadge>
                    {(c.overlapPrevLen > 0 || c.overlapNextLen > 0) && (
                      <ToolBadge tone="accent">
                        {copy.overlapBadge(c.overlapPrevLen, c.overlapNextLen)}
                      </ToolBadge>
                    )}
                  </div>
                  <span className="pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                    [{c.start}..{c.end}]
                  </span>
                </div>
                <p className="max-h-40 overflow-y-auto text-xs leading-relaxed whitespace-pre-wrap text-[var(--pt-ink-soft)]">
                  {c.text}
                </p>
              </div>
            )
          })}
        </div>
      </ToolPanel>
    </div>
  )
}
