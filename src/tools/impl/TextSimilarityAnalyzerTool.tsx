import {
  ArrowLeftRight,
  Eraser,
  FileDiff,
  Sparkles,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  CodeOutput,
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolPanel,
  ToolSelect,
  ToolTextarea,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type PresetKey = 'seo' | 'llm' | 'cjk'

const EN_STOPWORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with',
  'by', 'from', 'as', 'is', 'are', 'was', 'were', 'be', 'been', 'being', 'that',
  'this', 'it', 'its', 'they', 'we', 'you', 'i', 'can', 'will', 'not', 'have', 'has',
])

const ZH_STOPWORDS = new Set([
  '的', '了', '在', '是', '我', '有', '和', '就', '不', '人', '都', '一', '一个', '上', '也', '很', '到', '说', '要', '去', '你', '会', '着', '没有', '看', '好', '自己', '这',
])

interface TokenSpan {
  raw: string
  norm: string
  isWord: boolean
}

function tokenizeWithSpans(
  text: string,
  ignoreCase: boolean,
  ignorePunct: boolean,
  ignoreStopwords: boolean,
): TokenSpan[] {
  // Match CJK single chars, Unicode words (non-CJK), whitespace, or punctuation/symbols
  const regex =
    /[\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7af]|(?:(?![\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7af])[\p{L}\p{M}\p{N}_'])+|\s+|[^\s\p{L}\p{M}\p{N}_']+/gu
  const spans: TokenSpan[] = []
  let m: RegExpExecArray | null
  while ((m = regex.exec(text)) !== null) {
    const raw = m[0]
    const isWhitespace = /^\s+$/.test(raw)
    const isPunct = !isWhitespace && !/^[\p{L}\p{M}\p{N}_']+$/u.test(raw)
    if (isWhitespace || (ignorePunct && isPunct)) {
      spans.push({ raw, norm: '', isWord: false })
      continue
    }
    const norm = ignoreCase ? raw.toLowerCase() : raw
    if (ignoreStopwords && (EN_STOPWORDS.has(norm.toLowerCase()) || ZH_STOPWORDS.has(norm))) {
      spans.push({ raw, norm: '', isWord: false })
      continue
    }
    spans.push({ raw, norm, isWord: true })
  }
  return spans
}

function computeCosine(tokensA: string[], tokensB: string[]): number {
  if (tokensA.length === 0 && tokensB.length === 0) return 1
  if (tokensA.length === 0 || tokensB.length === 0) return 0
  const freqA = new Map<string, number>()
  const freqB = new Map<string, number>()
  for (const t of tokensA) freqA.set(t, (freqA.get(t) ?? 0) + 1)
  for (const t of tokensB) freqB.set(t, (freqB.get(t) ?? 0) + 1)

  let dot = 0
  let magA = 0
  let magB = 0
  for (const [k, v] of freqA) {
    magA += v * v
    const vb = freqB.get(k)
    if (vb) dot += v * vb
  }
  for (const v of freqB.values()) magB += v * v
  if (magA === 0 || magB === 0) return 0
  return dot / (Math.sqrt(magA) * Math.sqrt(magB))
}

function computeSetMetrics(tokensA: string[], tokensB: string[]) {
  const setA = new Set(tokensA)
  const setB = new Set(tokensB)
  if (setA.size === 0 && setB.size === 0) {
    return { jaccard: 1, dice: 1, shared: 0, union: 0 }
  }
  let shared = 0
  for (const x of setA) {
    if (setB.has(x)) shared++
  }
  const union = setA.size + setB.size - shared
  const jaccard = union > 0 ? shared / union : 0
  const dice = setA.size + setB.size > 0 ? (2 * shared) / (setA.size + setB.size) : 0
  return { jaccard, dice, shared, union }
}

function buildNgrams(tokens: string[], n: number): Set<string> {
  const out = new Set<string>()
  if (tokens.length < n) return out
  for (let i = 0; i <= tokens.length - n; i++) {
    out.add(tokens.slice(i, i + n).join('\u0001'))
  }
  return out
}

function computeLevenshtein(a: string[], b: string[]): { distance: number; similarity: number; capped: boolean } {
  const MAX_LEN = 450
  const capped = a.length > MAX_LEN || b.length > MAX_LEN
  const sa = capped ? a.slice(0, MAX_LEN) : a
  const sb = capped ? b.slice(0, MAX_LEN) : b
  const m = sa.length
  const n = sb.length
  if (m === 0 && n === 0) return { distance: 0, similarity: 1, capped: false }
  if (m === 0 || n === 0) return { distance: Math.max(m, n), similarity: 0, capped }

  let prev = new Uint32Array(n + 1)
  let curr = new Uint32Array(n + 1)
  for (let j = 0; j <= n; j++) prev[j] = j

  for (let i = 1; i <= m; i++) {
    curr[0] = i
    for (let j = 1; j <= n; j++) {
      const cost = sa[i - 1] === sb[j - 1] ? 0 : 1
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost)
    }
    ;[prev, curr] = [curr, prev]
  }
  const distance = prev[n]
  const similarity = 1 - distance / Math.max(m, n)
  return { distance, similarity: Math.max(0, similarity), capped }
}

function markMatchedSpans(spans: TokenSpan[], sharedNgrams: Set<string>, n: number): boolean[] {
  const wordIndices: number[] = []
  spans.forEach((s, idx) => {
    if (s.isWord) wordIndices.push(idx)
  })
  const matched = new Array<boolean>(spans.length).fill(false)
  if (wordIndices.length < n) return matched

  for (let i = 0; i <= wordIndices.length - n; i++) {
    const keyParts: string[] = []
    for (let k = 0; k < n; k++) {
      keyParts.push(spans[wordIndices[i + k]].norm)
    }
    if (sharedNgrams.has(keyParts.join('\u0001'))) {
      for (let k = 0; k < n; k++) {
        matched[wordIndices[i + k]] = true
      }
    }
  }
  return matched
}

interface CopyBundle {
  presetsTitle: string
  presetsEyebrow: string
  presets: Record<PresetKey, string>
  swapBtn: string
  clearBtn: string
  inputATitle: string
  inputBTitle: string
  placeholderA: string
  placeholderB: string
  optionsTitle: string
  optionsEyebrow: string
  ignoreCase: string
  ignorePunct: string
  ignoreStopwords: string
  ngramLabel: string
  statCosine: string
  statJaccard: string
  statDice: string
  statNgram: string
  statLevenshtein: string
  verdictLabel: string
  verdictHigh: string
  verdictMed: string
  verdictLow: string
  highlightTitle: string
  highlightEyebrow: string
  highlightLegend: string
  termsTitle: string
  termsEyebrow: string
  sharedTerms: string
  onlyInA: string
  onlyInB: string
  noShared: string
  reportTitle: string
  reportEyebrow: string
  copyReport: string
  tokensUnit: string
  editsUnit: string
}

const COPY: Record<LocaleId, CopyBundle> = {
  en: {
    presetsTitle: 'Sample Comparisons',
    presetsEyebrow: 'TEST SIMILARITY, PARAPHRASING & CJK OVERLAP',
    presets: {
      seo: 'SEO Paraphrase Check',
      llm: 'LLM Output Drift',
      cjk: 'Chinese / Bilingual Article',
    },
    swapBtn: 'Swap A ↔ B',
    clearBtn: 'Clear Both',
    inputATitle: 'Document A (Reference / Original)',
    inputBTitle: 'Document B (Candidate / Revision)',
    placeholderA: 'Paste original or reference text here...',
    placeholderB: 'Paste revised, generated, or compared text here...',
    optionsTitle: 'Tokenization & Normalization',
    optionsEyebrow: 'HYBRID LATIN WORD + CJK CHARACTER TOKENIZER',
    ignoreCase: 'Case-insensitive',
    ignorePunct: 'Ignore punctuation',
    ignoreStopwords: 'Filter common stopwords',
    ngramLabel: 'Shingle N-Gram Size',
    statCosine: 'Cosine Similarity',
    statJaccard: 'Jaccard Index',
    statDice: 'Sørensen–Dice',
    statNgram: 'N-Gram Overlap',
    statLevenshtein: 'Token Edit Similarity',
    verdictLabel: 'Overlap Level',
    verdictHigh: 'High Overlap (Near-Duplicate)',
    verdictMed: 'Moderate Overlap (Paraphrased / Shared Core)',
    verdictLow: 'Low Overlap (Distinct Content)',
    highlightTitle: 'Matched N-Gram Passage Highlighter',
    highlightEyebrow: 'SHARED PHRASES HIGHLIGHTED IN BOTH DOCUMENTS',
    highlightLegend: 'Highlighted spans belong to shared N-gram shingles present in both A and B.',
    termsTitle: 'Shared & Exclusive Vocabulary',
    termsEyebrow: 'TOP TERMS FREQUENCY COMPARISON',
    sharedTerms: 'Top Shared Terms (A / B)',
    onlyInA: 'Unique to A',
    onlyInB: 'Unique to B',
    noShared: 'No overlapping terms detected under current settings.',
    reportTitle: 'Markdown Similarity Report',
    reportEyebrow: 'COPYABLE AUDIT SUMMARY',
    copyReport: 'Copy Report',
    tokensUnit: 'tokens',
    editsUnit: 'token edits',
  },
  'zh-CN': {
    presetsTitle: '示例对照文本',
    presetsEyebrow: '一键测试洗稿查重、大模型输出漂移与中英混排对比',
    presets: {
      seo: 'SEO 改写 / 洗稿检测',
      llm: '大模型 Prompt 输出对比',
      cjk: '中文文章查重示例',
    },
    swapBtn: '交换 A ↔ B',
    clearBtn: '清空两边',
    inputATitle: '文本 A（原文 / 基准稿）',
    inputBTitle: '文本 B（待测稿 / 改写稿）',
    placeholderA: '粘贴原文、基准文档或参考答案...',
    placeholderB: '粘贴改写稿、AI 生成结果或待查重文本...',
    optionsTitle: '分词与归一化设置',
    optionsEyebrow: '英文按词 + 中日韩按字智能混合分词',
    ignoreCase: '忽略英文大小写',
    ignorePunct: '忽略标点符号',
    ignoreStopwords: '过滤常见停用词',
    ngramLabel: 'N-Gram 切片长度',
    statCosine: '余弦相似度 (Cosine)',
    statJaccard: '杰卡德系数 (Jaccard)',
    statDice: 'Dice 相似系数',
    statNgram: 'N-Gram 重合率',
    statLevenshtein: '编辑距离相似度',
    verdictLabel: '综合重合判定',
    verdictHigh: '高度相似（疑似重复 / 轻度改写）',
    verdictMed: '中度相似（存在明显复用片段或核心重叠）',
    verdictLow: '低度相似（内容差异较大）',
    highlightTitle: '重合片段双栏高亮对比',
    highlightEyebrow: '自动标出两篇文本中完全一致的连续 N-Gram 短语',
    highlightLegend: '高亮底色表示该连续片段同时出现在文本 A 与文本 B 中。',
    termsTitle: '高频共有词与独有词剖析',
    termsEyebrow: '词频统计与差异词汇分布',
    sharedTerms: '共有高频词（A次 / B次）',
    onlyInA: '仅文本 A 出现',
    onlyInB: '仅文本 B 出现',
    noShared: '当前设置下未检测到重合词项。',
    reportTitle: 'Markdown 查重评估报告',
    reportEyebrow: '一键复制用于评审或归档',
    copyReport: '复制报告',
    tokensUnit: '词元',
    editsUnit: '步编辑距离',
  },
  ja: {
    presetsTitle: 'サンプル比較',
    presetsEyebrow: 'リライト検出・LLM 出力差分・日本語記事の重複チェック',
    presets: {
      seo: 'SEO リライト比較',
      llm: 'LLM 出力ドリフト比較',
      cjk: '日本語・中国語テキスト比較',
    },
    swapBtn: 'A ↔ B 入替',
    clearBtn: '両方クリア',
    inputATitle: 'テキスト A（原文・基準）',
    inputBTitle: 'テキスト B（比較対象・リライト）',
    placeholderA: '原文または基準テキストを貼り付け...',
    placeholderB: '比較対象・生成結果テキストを貼り付け...',
    optionsTitle: 'トークン化＆正規化オプション',
    optionsEyebrow: '欧文単語＋CJK 文字ハイブリッド分割',
    ignoreCase: '大文字・小文字を無視',
    ignorePunct: '句読点・記号を無視',
    ignoreStopwords: '一般的なストップワード除外',
    ngramLabel: 'N-Gram 長さ',
    statCosine: 'コサイン類似度',
    statJaccard: 'Jaccard 係数',
    statDice: 'Dice 係数',
    statNgram: 'N-Gram 重複率',
    statLevenshtein: '編集距離類似度',
    verdictLabel: '総合判定',
    verdictHigh: '高い類似度（重複・軽微なリライト）',
    verdictMed: '中程度の類似度（共通表現・パラフレーズ）',
    verdictLow: '低い類似度（独立した内容）',
    highlightTitle: '一致 N-Gram フレーズの並列ハイライト',
    highlightEyebrow: '両方の文章に共通する連続フレーズを強調表示',
    highlightLegend: 'ハイライト部分は A・B 双方に共通して出現する N-Gram です。',
    termsTitle: '共通語彙＆固有語彙の分析',
    termsEyebrow: '出現頻度の比較テーブル',
    sharedTerms: '共通トップ語彙（A回 / B回）',
    onlyInA: 'A のみに出現',
    onlyInB: 'B のみに出現',
    noShared: '現在の設定では一致する語彙が見つかりませんでした。',
    reportTitle: 'Markdown 類似度レポート',
    reportEyebrow: '共有・記録用サマリー',
    copyReport: 'レポートをコピー',
    tokensUnit: 'トークン',
    editsUnit: '編集ステップ',
  },
}

const PRESETS: Record<PresetKey, { a: string; b: string }> = {
  seo: {
    a: 'Local-first browser utilities process images, audio, and developer data entirely on your device without uploading private files to remote servers. Because computation stays in WebAssembly and native Web APIs, startup is instant and zero signup is required.',
    b: 'Privacy-first browser tools process images, audio, and developer data directly on your own device without uploading files to external servers. Running on native Web APIs and WebAssembly ensures instant startup with no account required.',
  },
  llm: {
    a: 'To reduce latency in Retrieval-Augmented Generation pipelines, cache frequent embedding queries, cap chunk overlap around 15%, and stream tokens directly to the client with HTTP chunked transfer encoding.',
    b: 'To cut response latency in RAG pipelines, cache recurring embedding lookups, keep chunk overlap near 15%, use hybrid BM25 + dense vector reranking, and stream tokens to the browser via Server-Sent Events.',
  },
  cjk: {
    a: '纯本地浏览器工具箱将图片压缩、音频剪辑与数据格式转换完全放在用户设备端执行，无需上传敏感文件到远程服务器，既保护数据隐私，又实现了零等待的流畅交互体验。',
    b: '本地优先的浏览器实用工具箱把图片压缩、音频剪辑以及开发数据转换全部放在本地设备端运行，不向任何远程服务器上传私密文件，兼顾了极速响应体验与隐私安全保障。',
  },
}

export function TextSimilarityAnalyzerTool() {
  const copy = useLocalizedCopy(COPY)
  const [textA, setTextA] = useState('')
  const [textB, setTextB] = useState('')
  const [ignoreCase, setIgnoreCase] = useState(true)
  const [ignorePunct, setIgnorePunct] = useState(true)
  const [ignoreStopwords, setIgnoreStopwords] = useState(false)
  const [ngramN, setNgramN] = useState<number>(3)

  const analysis = useMemo(() => {
    const spansA = tokenizeWithSpans(textA, ignoreCase, ignorePunct, ignoreStopwords)
    const spansB = tokenizeWithSpans(textB, ignoreCase, ignorePunct, ignoreStopwords)
    const wordsA = spansA.filter((s) => s.isWord).map((s) => s.norm)
    const wordsB = spansB.filter((s) => s.isWord).map((s) => s.norm)
    const isEmpty = wordsA.length === 0 && wordsB.length === 0

    if (isEmpty) {
      return {
        isEmpty: true,
        spansA,
        spansB,
        wordsA,
        wordsB,
        cosine: 0,
        jaccard: 0,
        dice: 0,
        effectiveN: ngramN,
        ngramOverlap: 0,
        sharedNgramCount: 0,
        lev: { distance: 0, similarity: 0, capped: false },
        matchedA: spansA.map(() => false),
        matchedB: spansB.map(() => false),
        sharedTerms: [] as Array<{ term: string; a: number; b: number }>,
        uniqueA: [] as Array<{ term: string; count: number }>,
        uniqueB: [] as Array<{ term: string; count: number }>,
        composite: 0,
      }
    }

    const cosine = computeCosine(wordsA, wordsB)
    const { jaccard, dice } = computeSetMetrics(wordsA, wordsB)

    const effectiveN =
      wordsA.length > 0 && wordsB.length > 0
        ? Math.min(ngramN, wordsA.length, wordsB.length)
        : ngramN
    const ngramsA = buildNgrams(wordsA, effectiveN)
    const ngramsB = buildNgrams(wordsB, effectiveN)
    const sharedNgrams = new Set<string>()
    for (const g of ngramsA) {
      if (ngramsB.has(g)) sharedNgrams.add(g)
    }
    const ngramUnion = ngramsA.size + ngramsB.size - sharedNgrams.size
    const ngramOverlap = ngramUnion > 0 ? sharedNgrams.size / ngramUnion : 0

    const lev = computeLevenshtein(wordsA, wordsB)
    const matchedA = markMatchedSpans(spansA, sharedNgrams, effectiveN)
    const matchedB = markMatchedSpans(spansB, sharedNgrams, effectiveN)

    const freqA = new Map<string, number>()
    const freqB = new Map<string, number>()
    for (const w of wordsA) freqA.set(w, (freqA.get(w) ?? 0) + 1)
    for (const w of wordsB) freqB.set(w, (freqB.get(w) ?? 0) + 1)

    const sharedTerms: Array<{ term: string; a: number; b: number }> = []
    const uniqueA: Array<{ term: string; count: number }> = []
    const uniqueB: Array<{ term: string; count: number }> = []

    for (const [term, countA] of freqA) {
      const countB = freqB.get(term)
      if (countB) sharedTerms.push({ term, a: countA, b: countB })
      else uniqueA.push({ term, count: countA })
    }
    for (const [term, countB] of freqB) {
      if (!freqA.has(term)) uniqueB.push({ term, count: countB })
    }

    sharedTerms.sort((x, y) => y.a + y.b - (x.a + x.b))
    uniqueA.sort((x, y) => y.count - x.count)
    uniqueB.sort((x, y) => y.count - x.count)

    const composite = cosine * 0.4 + dice * 0.25 + ngramOverlap * 0.2 + lev.similarity * 0.15

    return {
      isEmpty: false,
      spansA,
      spansB,
      wordsA,
      wordsB,
      cosine,
      jaccard,
      dice,
      effectiveN,
      ngramOverlap,
      sharedNgramCount: sharedNgrams.size,
      lev,
      matchedA,
      matchedB,
      sharedTerms: sharedTerms.slice(0, 18),
      uniqueA: uniqueA.slice(0, 14),
      uniqueB: uniqueB.slice(0, 14),
      composite,
    }
  }, [textA, textB, ignoreCase, ignorePunct, ignoreStopwords, ngramN])

  const pct = (v: number) => `${(v * 100).toFixed(1)}%`

  const verdict = analysis.isEmpty
    ? { text: '—', tone: 'neutral' as const }
    : analysis.composite >= 0.72
      ? { text: copy.verdictHigh, tone: 'danger' as const }
      : analysis.composite >= 0.35
        ? { text: copy.verdictMed, tone: 'accent2' as const }
        : { text: copy.verdictLow, tone: 'success' as const }

  const markdownReport = useMemo(() => {
    if (analysis.isEmpty) return ''
    return [
      `## Text Similarity Report`,
      `- **Composite Score:** ${pct(analysis.composite)} (${verdict.text})`,
      `- **Cosine Similarity (TF):** ${pct(analysis.cosine)}`,
      `- **Jaccard Index:** ${pct(analysis.jaccard)}`,
      `- **Sørensen–Dice:** ${pct(analysis.dice)}`,
      `- **${analysis.effectiveN}-Gram Overlap:** ${pct(analysis.ngramOverlap)} (${analysis.sharedNgramCount} shared shingles)`,
      `- **Token Edit Similarity (Levenshtein):** ${pct(analysis.lev.similarity)} (${analysis.lev.distance} edits)`,
      `- **Token Counts:** Doc A = ${analysis.wordsA.length}, Doc B = ${analysis.wordsB.length}`,
      analysis.sharedTerms.length > 0
        ? `- **Top Shared Terms:** ${analysis.sharedTerms
            .slice(0, 10)
            .map((t) => `${t.term} (${t.a}/${t.b})`)
            .join(', ')}`
        : '',
    ]
      .filter(Boolean)
      .join('\n')
  }, [analysis, ngramN, verdict.text])

  return (
    <div className="space-y-4">
      {/* Presets & Options */}
      <ToolPanel
        title={copy.presetsTitle}
        eyebrow={copy.presetsEyebrow}
        actions={
          <div className="flex flex-wrap gap-2">
            <ToolButton
              variant="secondary"
              size="sm"
              onClick={() => {
                setTextA(textB)
                setTextB(textA)
              }}
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
              {copy.swapBtn}
            </ToolButton>
            <ToolButton
              variant="ghost"
              size="sm"
              onClick={() => {
                setTextA('')
                setTextB('')
              }}
            >
              <Eraser className="h-3.5 w-3.5" />
              {copy.clearBtn}
            </ToolButton>
          </div>
        }
      >
        <div className="flex flex-wrap gap-2">
          {(Object.keys(PRESETS) as PresetKey[]).map((key) => (
            <ToolButton
              key={key}
              variant="secondary"
              size="sm"
              onClick={() => {
                setTextA(PRESETS[key].a)
                setTextB(PRESETS[key].b)
              }}
            >
              <Sparkles className="h-3.5 w-3.5" />
              {copy.presets[key]}
            </ToolButton>
          ))}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-[var(--pt-border-subtle)] pt-3">
          <ToolToggle checked={ignoreCase} onChange={setIgnoreCase} label={copy.ignoreCase} />
          <ToolToggle checked={ignorePunct} onChange={setIgnorePunct} label={copy.ignorePunct} />
          <ToolToggle
            checked={ignoreStopwords}
            onChange={setIgnoreStopwords}
            label={copy.ignoreStopwords}
          />
          <div className="ml-auto flex items-center gap-2">
            <span className="pt-label">{copy.ngramLabel}</span>
            <ToolSelect
              value={String(ngramN)}
              onChange={(e) => setNgramN(Number(e.target.value))}
              className="w-auto"
            >
              <option value="2">2-gram</option>
              <option value="3">3-gram</option>
              <option value="4">4-gram</option>
            </ToolSelect>
          </div>
        </div>
      </ToolPanel>

      {/* Dual Text Inputs */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ToolPanel
          title={copy.inputATitle}
          actions={
            <ToolBadge tone="neutral">
              {analysis.wordsA.length} {copy.tokensUnit}
            </ToolBadge>
          }
        >
          <ToolTextarea
            rows={7}
            value={textA}
            onChange={(e) => setTextA(e.target.value)}
            placeholder={PRESETS.seo.a}
            className="w-full"
          />
        </ToolPanel>

        <ToolPanel
          title={copy.inputBTitle}
          actions={
            <ToolBadge tone="neutral">
              {analysis.wordsB.length} {copy.tokensUnit}
            </ToolBadge>
          }
        >
          <ToolTextarea
            rows={7}
            value={textB}
            onChange={(e) => setTextB(e.target.value)}
            placeholder={PRESETS.seo.b}
            className="w-full"
          />
        </ToolPanel>
      </div>

      {/* Similarity Metrics */}
      <ToolPanel
        actions={<ToolBadge tone={verdict.tone}>{verdict.text}</ToolBadge>}
        title={`${copy.verdictLabel}: ${pct(analysis.composite)}`}
        eyebrow={copy.optionsEyebrow}
      >
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
          <StatTile label={copy.statCosine} value={pct(analysis.cosine)} />
          <StatTile label={copy.statJaccard} value={pct(analysis.jaccard)} />
          <StatTile label={copy.statDice} value={pct(analysis.dice)} />
          <StatTile
            label={copy.statNgram}
            value={pct(analysis.ngramOverlap)}
            sub={`${analysis.sharedNgramCount} × ${analysis.effectiveN}-gram`}
          />
          <StatTile
            label={copy.statLevenshtein}
            value={pct(analysis.lev.similarity)}
            sub={`${analysis.lev.distance} ${copy.editsUnit}${analysis.lev.capped ? ' (450 cap)' : ''}`}
          />
        </div>

        {/* Visual Metric Bars */}
        <div className="mt-4 space-y-2">
          {[
            { label: copy.statCosine, val: analysis.cosine },
            { label: copy.statJaccard, val: analysis.jaccard },
            { label: copy.statDice, val: analysis.dice },
            { label: `${analysis.effectiveN}-Gram Overlap`, val: analysis.ngramOverlap },
            { label: copy.statLevenshtein, val: analysis.lev.similarity },
          ].map((m) => (
            <div key={m.label} className="flex items-center gap-3 text-xs">
              <span className="w-40 shrink-0 text-[var(--pt-ink-soft)]">{m.label}</span>
              <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-[var(--pt-surface-alt)]">
                <div
                  className="h-full rounded-full bg-[var(--pt-accent)] transition-all duration-200"
                  style={{ width: `${m.val > 0 ? Math.max(1, Math.round(m.val * 100)) : 0}%` }}
                />
              </div>
              <span className="w-14 text-right pt-mono font-semibold text-[var(--pt-ink)]">
                {pct(m.val)}
              </span>
            </div>
          ))}
        </div>
      </ToolPanel>

      {/* Matched Passage Side-by-Side Highlighter */}
      <ToolPanel title={copy.highlightTitle} eyebrow={copy.highlightEyebrow}>
        <p className="mb-3 flex items-center gap-1.5 text-xs text-[var(--pt-ink-muted)]">
          <FileDiff className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
          {copy.highlightLegend}
        </p>
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {[
            { title: copy.inputATitle, spans: analysis.spansA, matched: analysis.matchedA },
            { title: copy.inputBTitle, spans: analysis.spansB, matched: analysis.matchedB },
          ].map((doc) => (
            <div
              key={doc.title}
              className="rounded-[var(--pt-radius-input)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3.5"
            >
              <div className="pt-label mb-2">{doc.title}</div>
              <div className="max-h-64 overflow-y-auto whitespace-pre-wrap text-sm leading-relaxed text-[var(--pt-ink)]">
                {doc.spans.map((span, idx) =>
                  doc.matched[idx] ? (
                    <mark
                      key={idx}
                      className="rounded-xs bg-[var(--pt-accent)]/25 px-0.5 font-medium text-[var(--pt-ink)] underline decoration-[var(--pt-accent)] decoration-2 underline-offset-2"
                    >
                      {span.raw}
                    </mark>
                  ) : (
                    <span key={idx}>{span.raw}</span>
                  ),
                )}
              </div>
            </div>
          ))}
        </div>
      </ToolPanel>

      {/* Shared & Unique Terms */}
      <ToolPanel title={copy.termsTitle} eyebrow={copy.termsEyebrow}>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <ToolField label={copy.sharedTerms}>
            <div className="flex flex-wrap gap-1.5">
              {analysis.sharedTerms.length === 0 ? (
                <span className="text-xs text-[var(--pt-ink-muted)]">{copy.noShared}</span>
              ) : (
                analysis.sharedTerms.map((t) => (
                  <ToolBadge key={t.term} tone="accent">
                    {t.term} ({t.a}/{t.b})
                  </ToolBadge>
                ))
              )}
            </div>
          </ToolField>

          <ToolField label={copy.onlyInA}>
            <div className="flex flex-wrap gap-1.5">
              {analysis.uniqueA.map((t) => (
                <ToolBadge key={t.term} tone="accent2">
                  {t.term} ×{t.count}
                </ToolBadge>
              ))}
            </div>
          </ToolField>

          <ToolField label={copy.onlyInB}>
            <div className="flex flex-wrap gap-1.5">
              {analysis.uniqueB.map((t) => (
                <ToolBadge key={t.term} tone="neutral">
                  {t.term} ×{t.count}
                </ToolBadge>
              ))}
            </div>
          </ToolField>
        </div>
      </ToolPanel>

      {/* Copyable Markdown Report */}
      <ToolPanel
        title={copy.reportTitle}
        eyebrow={copy.reportEyebrow}
        actions={<CopyButton value={markdownReport} label={copy.copyReport} />}
      >
        <CodeOutput value={markdownReport} copyable={false} />
      </ToolPanel>
    </div>
  )
}
