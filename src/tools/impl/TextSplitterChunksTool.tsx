import { Download, Scissors, Sparkles } from 'lucide-react'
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
import { useI18n, useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type SplitUnit = 'chars' | 'tokens' | 'words'
type NumberingStyle = 'none' | 'suffix-slash' | 'prefix-bracket'

const SAMPLE_TEXT: Record<LocaleId, string> = {
  en: `Browser-local tools are quietly changing how people work with sensitive files and everyday text. Instead of uploading private PDFs, ID photos, or internal logs to unknown cloud servers, modern WebAssembly and Web APIs let everything execute right inside your own device memory.

When sharing long essays on X or Threads, or feeding long documents into an LLM context window or RAG vector database, splitting cleanly at paragraph and sentence boundaries prevents awkward mid-word breaks. Adding a small chunk overlap also preserves context across adjacent segments so retrieval systems never lose meaning at chunk borders.

Try switching between character limits (like 280 for X threads) and estimated LLM token budgets (like 256 or 512 tokens) to see how each segment adapts in real time.`,
  'zh-CN': `纯浏览器本地工具正在悄悄改变人们处理敏感文件与日常文本的方式。无需把身份证照片、合同文档或公司日志上传到未知云端服务器，借助现代浏览器原生 API 与 WebAssembly，所有计算都可以在本机内存中毫秒级完成。

当你把长文拆成小红书图文、X/推特串文，或者将技术文档切片喂给大语言模型（LLM）和 RAG 向量检索库时，按自然段落与句号边界智能切分可以避免生硬的半句截断。开启适当的重叠区间（Overlap），还能让相邻片段保留上下文衔接，显著提高检索召回率。

点击上方的平台或 Token 预设，体验按字符数或近似 Token 数实时智能分段，并可自动追加 (1/N) 序号一键复制每段。`,
  ja: `ブラウザ内だけで完結するローカルツールは、機密ファイルや日常テキストの扱い方を大きく変えつつあります。未知のクラウドサーバーへ文書やログをアップロードする必要がなく、モダンな Web API と WebAssembly により端末メモリ上で安全かつ高速に処理できます。

長文記事を X のスレッド投稿に分割したり、LLM のコンテキスト上限や RAG 検索向けにチャンク分割したりする場合、段落や句読点の区切りを尊重することで読みやすさと検索精度を両立できます。オーバーラップを設定すると前後チャンクの文脈も保持できます。

上のプリセットを切り替えて、文字数・推定トークン数ごとの分割結果と自動連番の挙動を試してみてください。`,
}

const PRESETS: Array<{
  id: string
  label: Record<LocaleId, string>
  unit: SplitUnit
  limit: number
  overlap: number
  numbering: NumberingStyle
}> = [
  { id: 'x', label: { en: 'X / Twitter (280 chars)', 'zh-CN': 'X / 推特串文 (280 字)', ja: 'X スレッド (280 文字)' }, unit: 'chars', limit: 280, overlap: 0, numbering: 'suffix-slash' },
  { id: 'threads', label: { en: 'Threads (500 chars)', 'zh-CN': 'Threads (500 字)', ja: 'Threads (500 文字)' }, unit: 'chars', limit: 500, overlap: 0, numbering: 'suffix-slash' },
  { id: 'xhs', label: { en: 'RedNote / Note (1000 chars)', 'zh-CN': '小红书正文 (1000 字)', ja: 'SNS 長文 (1000 文字)' }, unit: 'chars', limit: 1000, overlap: 0, numbering: 'none' },
  { id: 'rag-256', label: { en: 'RAG Small (256 tokens)', 'zh-CN': 'RAG 小切片 (256 Tokens)', ja: 'RAG 小チャンク (256 tok)' }, unit: 'tokens', limit: 256, overlap: 32, numbering: 'none' },
  { id: 'rag-512', label: { en: 'RAG Standard (512 tokens)', 'zh-CN': 'RAG 标准 (512 Tokens)', ja: 'RAG 標準 (512 tok)' }, unit: 'tokens', limit: 512, overlap: 64, numbering: 'none' },
  { id: 'llm-2k', label: { en: 'LLM Prompt (2000 tokens)', 'zh-CN': 'LLM 提示词 (2000 Tokens)', ja: 'LLM プロンプト (2000 tok)' }, unit: 'tokens', limit: 2000, overlap: 100, numbering: 'prefix-bracket' },
]

// Practical cl100k-like token estimator supporting CJK + Latin words/punctuation
function estimateTokens(text: string): number {
  if (!text) return 0
  let tokens = 0
  let latinRun = 0
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i)
    // CJK Unified Ideographs, Hiragana, Katakana, Hangul
    if (
      (code >= 0x4e00 && code <= 0x9fff) ||
      (code >= 0x3040 && code <= 0x30ff) ||
      (code >= 0xac00 && code <= 0xd7af)
    ) {
      if (latinRun > 0) {
        tokens += Math.ceil(latinRun / 4)
        latinRun = 0
      }
      tokens += 1.45
    } else if (/\s/.test(text[i])) {
      if (latinRun > 0) {
        tokens += Math.ceil(latinRun / 4)
        latinRun = 0
      }
    } else {
      latinRun++
    }
  }
  if (latinRun > 0) tokens += Math.ceil(latinRun / 4)
  return Math.max(1, Math.round(tokens))
}

function countWords(text: string): number {
  const cjk = (text.match(/[\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7af]/g) || []).length
  const latin = text
    .replace(/[\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7af]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length
  return cjk + latin
}

function measure(text: string, unit: SplitUnit): number {
  if (unit === 'chars') return text.length
  if (unit === 'tokens') return estimateTokens(text)
  return countWords(text)
}

function splitIntoAtomicUnits(text: string, preserveBoundaries: boolean): string[] {
  if (!preserveBoundaries) {
    return Array.from(text)
  }
  // Split into paragraphs, then sentences preserving trailing punctuation & whitespace
  const paragraphs = text.split(/(\n{2,})/)
  const units: string[] = []
  for (const part of paragraphs) {
    if (!part) continue
    if (/^\n{2,}$/.test(part)) {
      units.push(part)
      continue
    }
    const sentences = part.match(/[^。！？.!?\n]*[。！？.!?\n]+[ \t]*|[^。！？.!?\n]+/g)
    if (sentences) {
      for (const s of sentences) {
        if (s) units.push(s)
      }
    } else {
      units.push(part)
    }
  }
  return units
}

function splitTextIntoChunks(
  text: string,
  unit: SplitUnit,
  rawLimit: number,
  rawOverlap: number,
  preserveBoundaries: boolean,
  numbering: NumberingStyle,
): string[] {
  const trimmed = text.trim()
  if (!trimmed) return []

  const safeRawLimit = Number.isFinite(rawLimit) ? Math.max(20, rawLimit) : 20
  const badgeReserve = numbering === 'none' ? 0 : unit === 'chars' ? 12 : unit === 'tokens' ? 4 : 2
  const limit = Math.max(10, safeRawLimit - badgeReserve)
  const safeRawOverlap = Number.isFinite(rawOverlap) ? rawOverlap : 0
  const overlap = Math.max(0, Math.min(safeRawOverlap, Math.floor(limit * 0.5)))

  const atoms = splitIntoAtomicUnits(trimmed, preserveBoundaries)
  // Break any oversized atom into smaller pieces (words or characters)
  const pieces: string[] = []
  for (const atom of atoms) {
    if (measure(atom, unit) <= limit) {
      pieces.push(atom)
    } else {
      const subTokens = atom.match(/\s*\S+\s*/g) || Array.from(atom)
      for (const st of subTokens) {
        if (measure(st, unit) <= limit) {
          pieces.push(st)
        } else {
          // Hard split by character slices
          let buf = ''
          for (const ch of Array.from(st)) {
            if (buf && measure(buf + ch, unit) > limit) {
              pieces.push(buf)
              buf = ch
            } else {
              buf += ch
            }
          }
          if (buf) pieces.push(buf)
        }
      }
    }
  }

  const rawChunks: string[] = []
  let currentPieces: string[] = []

  const flush = () => {
    const joined = currentPieces.join('').trim()
    if (joined) rawChunks.push(joined)
  }

  for (const piece of pieces) {
    const candidate = currentPieces.join('') + piece
    if (currentPieces.length > 0 && measure(candidate.trim(), unit) > limit) {
      flush()
      if (overlap > 0) {
        const carry: string[] = []
        for (let i = currentPieces.length - 1; i >= 0; i--) {
          const nextCarry = [currentPieces[i], ...carry]
          if (measure(nextCarry.join('').trim(), unit) <= overlap) {
            carry.unshift(currentPieces[i])
          } else {
            break
          }
        }
        while (carry.length > 0 && measure([...carry, piece].join('').trim(), unit) > limit) {
          carry.shift()
        }
        currentPieces = [...carry, piece]
      } else {
        currentPieces = [piece]
      }
    } else {
      currentPieces.push(piece)
    }
  }
  flush()

  const total = rawChunks.length
  return rawChunks.map((chunk, idx) => {
    if (numbering === 'suffix-slash') return `${chunk} (${idx + 1}/${total})`
    if (numbering === 'prefix-bracket') return `[Part ${idx + 1}/${total}]\n${chunk}`
    return chunk
  })
}

const COPY: Record<
  LocaleId,
  {
    inputTitle: string
    configTitle: string
    resultsTitle: string
    presetsLabel: string
    unitLabel: string
    unitChars: string
    unitTokens: string
    unitWords: string
    limitLabel: string
    overlapLabel: string
    numberingLabel: string
    numNone: string
    numSuffix: string
    numPrefix: string
    preserveBoundaries: string
    statChunks: string
    statTotalChars: string
    statTotalTokens: string
    copyAllJson: string
    downloadTxt: string
    chunkLabel: string
    loadSample: string
  }
> = {
  en: {
    inputTitle: 'Long Source Text',
    configTitle: 'Chunking Rules & Presets',
    resultsTitle: 'Generated Chunks',
    presetsLabel: 'Platform & RAG Presets',
    unitLabel: 'Split Unit',
    unitChars: 'Characters',
    unitTokens: 'Est. LLM Tokens',
    unitWords: 'Words / CJK Chars',
    limitLabel: 'Max Size per Chunk',
    overlapLabel: 'Chunk Overlap',
    numberingLabel: 'Auto Numbering',
    numNone: 'No numbering',
    numSuffix: 'Suffix (1/N)',
    numPrefix: 'Prefix [Part 1/N]',
    preserveBoundaries: 'Respect Paragraph & Sentence Boundaries',
    statChunks: 'Total Chunks',
    statTotalChars: 'Source Characters',
    statTotalTokens: 'Est. Total Tokens',
    copyAllJson: 'Copy JSON Array',
    downloadTxt: 'Download .txt',
    chunkLabel: 'Chunk',
    loadSample: 'Sample Text',
  },
  'zh-CN': {
    inputTitle: '长文本内容输入',
    configTitle: '分段规则与平台预设',
    resultsTitle: '智能分段结果',
    presetsLabel: '社媒与 RAG 常用预设',
    unitLabel: '切分计量单位',
    unitChars: '字符数 (Characters)',
    unitTokens: '估算 LLM Token 数',
    unitWords: '词数 / 汉字数',
    limitLabel: '单段上限',
    overlapLabel: '相邻重叠量 (Overlap)',
    numberingLabel: '自动分段编号',
    numNone: '不添加序号',
    numSuffix: '末尾追加 (1/N)',
    numPrefix: '段首添加 [Part 1/N]',
    preserveBoundaries: '优先在段落与句末标点处断开',
    statChunks: '切分段数',
    statTotalChars: '原文总字数',
    statTotalTokens: '估算总 Token',
    copyAllJson: '复制 JSON 数组',
    downloadTxt: '下载 .txt',
    chunkLabel: '片段',
    loadSample: '加载示例',
  },
  ja: {
    inputTitle: '長文テキスト入力',
    configTitle: '分割ルール＆プリセット',
    resultsTitle: '分割チャンク一覧',
    presetsLabel: 'SNS・RAG プリセット',
    unitLabel: '分割単位',
    unitChars: '文字数',
    unitTokens: '推定 LLM トークン',
    unitWords: '単語 / 文字',
    limitLabel: 'チャンク上限',
    overlapLabel: 'オーバーラップ量',
    numberingLabel: '自動連番',
    numNone: '連番なし',
    numSuffix: '末尾に追加 (1/N)',
    numPrefix: '先頭に追加 [Part 1/N]',
    preserveBoundaries: '段落・句読点の区切りを優先',
    statChunks: 'チャンク数',
    statTotalChars: '元文字数',
    statTotalTokens: '推定総トークン',
    copyAllJson: 'JSON 配列コピー',
    downloadTxt: '.txt 保存',
    chunkLabel: 'チャンク',
    loadSample: 'サンプル文',
  },
}

export function TextSplitterChunksTool() {
  const { locale } = useI18n()
  const copy = useLocalizedCopy(COPY)

  const [text, setText] = useState('')
  const [unit, setUnit] = useState<SplitUnit>('chars')
  const [limitInput, setLimitInput] = useState('280')
  const [overlap, setOverlap] = useState(0)
  const [preserveBoundaries, setPreserveBoundaries] = useState(true)
  const [numbering, setNumbering] = useState<NumberingStyle>('suffix-slash')

  const parsedLimit = Number(limitInput)
  const limit =
    limitInput.trim() !== '' && Number.isFinite(parsedLimit)
      ? Math.min(100000, Math.max(20, Math.floor(parsedLimit)))
      : 20

  const chunks = useMemo(
    () => splitTextIntoChunks(text, unit, limit, overlap, preserveBoundaries, numbering),
    [text, unit, limit, overlap, preserveBoundaries, numbering],
  )

  const totalTokens = useMemo(() => estimateTokens(text), [text])
  const chunksJson = useMemo(() => (chunks.length > 0 ? JSON.stringify(chunks, null, 2) : ''), [chunks])

  const downloadTxt = () => {
    if (chunks.length === 0) return
    const content = chunks.map((c, i) => `--- ${copy.chunkLabel} ${i + 1}/${chunks.length} ---\n${c}`).join('\n\n')
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'panetool-chunks.txt'
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-3">
        <StatTile label={copy.statChunks} value={chunks.length} />
        <StatTile label={copy.statTotalChars} value={text.length.toLocaleString()} />
        <StatTile label={copy.statTotalTokens} value={`~${totalTokens.toLocaleString()}`} />
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(320px,0.9fr)_minmax(0,1.1fr)]">
        {/* Left: Input + Config */}
        <div className="flex flex-col gap-5">
          <ToolPanel
            title={copy.inputTitle}
            actions={
              <ToolButton variant="ghost" size="sm" onClick={() => setText(SAMPLE_TEXT[locale])}>
                <Sparkles className="h-3.5 w-3.5" />
                <span>{copy.loadSample}</span>
              </ToolButton>
            }
          >
            <ToolTextarea
              rows={11}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={SAMPLE_TEXT[locale]}
              className="text-xs leading-relaxed"
            />
          </ToolPanel>

          <ToolPanel title={copy.configTitle}>
            <div className="space-y-4">
              <ToolField label={copy.presetsLabel}>
                <div className="flex flex-wrap gap-1.5">
                  {PRESETS.map((p) => (
                    <ToolButton
                      key={p.id}
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setUnit(p.unit)
                        setLimitInput(String(p.limit))
                        setOverlap(p.overlap)
                        setNumbering(p.numbering)
                      }}
                    >
                      <Scissors className="h-3 w-3" />
                      <span>{p.label[locale]}</span>
                    </ToolButton>
                  ))}
                </div>
              </ToolField>

              <div className="grid gap-3 sm:grid-cols-3">
                <ToolField label={copy.unitLabel}>
                  <ToolSelect value={unit} onChange={(e) => setUnit(e.target.value as SplitUnit)}>
                    <option value="chars">{copy.unitChars}</option>
                    <option value="tokens">{copy.unitTokens}</option>
                    <option value="words">{copy.unitWords}</option>
                  </ToolSelect>
                </ToolField>

                <ToolField label={copy.limitLabel}>
                  <ToolInput
                    type="number"
                    min={20}
                    max={100000}
                    value={limitInput}
                    onChange={(e) => setLimitInput(e.target.value)}
                    onBlur={() => setLimitInput(String(limit))}
                    className="pt-mono"
                  />
                </ToolField>

                <ToolField label={copy.overlapLabel}>
                  <ToolInput
                    type="number"
                    min={0}
                    max={Math.floor(limit / 2)}
                    value={overlap}
                    onChange={(e) => setOverlap(Math.max(0, Number(e.target.value) || 0))}
                    className="pt-mono"
                  />
                </ToolField>
              </div>

              <ToolField label={copy.numberingLabel}>
                <ToolSelect
                  value={numbering}
                  onChange={(e) => setNumbering(e.target.value as NumberingStyle)}
                >
                  <option value="none">{copy.numNone}</option>
                  <option value="suffix-slash">{copy.numSuffix}</option>
                  <option value="prefix-bracket">{copy.numPrefix}</option>
                </ToolSelect>
              </ToolField>

              <ToolToggle
                checked={preserveBoundaries}
                onChange={setPreserveBoundaries}
                label={copy.preserveBoundaries}
              />
            </div>
          </ToolPanel>
        </div>

        {/* Right: Chunk Cards */}
        <ToolPanel
          title={copy.resultsTitle}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <CopyButton value={chunksJson} label={copy.copyAllJson} />
              <ToolButton variant="secondary" size="sm" onClick={downloadTxt} disabled={chunks.length === 0}>
                <Download className="h-3.5 w-3.5" />
                <span>{copy.downloadTxt}</span>
              </ToolButton>
            </div>
          }
        >
          <div className="max-h-[640px] space-y-3 overflow-y-auto pr-1">
            {chunks.map((chunk, idx) => (
              <div
                key={idx}
                className="border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3"
              >
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pt-border)]/70 pb-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <ToolBadge tone="accent">
                      #{idx + 1} / {chunks.length}
                    </ToolBadge>
                    <ToolBadge>{chunk.length} chars</ToolBadge>
                    <ToolBadge>~{estimateTokens(chunk)} tok</ToolBadge>
                  </div>
                  <CopyButton value={chunk} />
                </div>
                <pre className="whitespace-pre-wrap break-words font-sans text-xs leading-relaxed text-[var(--pt-ink)]">
                  {chunk}
                </pre>
              </div>
            ))}
          </div>
        </ToolPanel>
      </div>
    </div>
  )
}
