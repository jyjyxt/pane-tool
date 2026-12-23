import { Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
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

const STOP_WORDS = new Set([
  'the', 'be', 'to', 'of', 'and', 'a', 'in', 'that', 'have', 'i', 'it', 'for', 'not', 'on',
  'with', 'he', 'as', 'you', 'do', 'at', 'this', 'but', 'his', 'by', 'from', 'they', 'we',
  'say', 'her', 'she', 'or', 'an', 'will', 'my', 'one', 'all', 'would', 'there', 'their',
  'what', 'so', 'up', 'out', 'if', 'about', 'who', 'get', 'which', 'go', 'me', 'when', 'make',
  'can', 'like', 'time', 'no', 'just', 'him', 'know', 'take', 'into', 'your', 'is', 'are',
  'was', 'were', 'been', 'has', 'had', 'its', 'more', 'also', 'than', 'then', 'only', 'such',
  '的', '了', '和', '是', '在', '我', '有', '就', '不', '人', '都', '一', '一个', '上', '也',
  '很', '到', '说', '要', '去', '你', '会', '着', '没有', '看', '好', '自己', '这', '那',
])

function countSyllables(word: string): number {
  const clean = word.toLowerCase().replace(/[^a-z]/g, '')
  if (!clean) return 1
  if (clean.length <= 3) return 1
  const trimmed = clean.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '')
  const matches = trimmed.match(/[aeiouy]{1,2}/g)
  return matches ? Math.max(1, matches.length) : 1
}

function tokenize(text: string): string[] {
  const tokens: string[] = []
  // Match Latin words OR CJK character bigrams/words
  const latinMatches = text.match(/[A-Za-z][A-Za-z0-9'-]*/g) || []
  for (const w of latinMatches) tokens.push(w.toLowerCase())

  const cjkRuns = text.match(/[\u4e00-\u9fff\u3040-\u30ff]+/g) || []
  for (const run of cjkRuns) {
    if (run.length <= 2) {
      tokens.push(run)
    } else {
      for (let i = 0; i < run.length - 1; i++) {
        tokens.push(run.slice(i, i + 2))
      }
    }
  }
  return tokens
}

const SAMPLE_ARTICLE = `Fast, privacy-first web tools should run locally inside your browser without uploading files to external servers. Modern browsers already provide Web Crypto, Canvas, WebAssembly, and native CompressionStream APIs.

When you write technical documentation or blog articles, readability matters as much as accuracy. Clear sentences, focused vocabulary, and balanced keyword density help both human readers and search engines understand your core message immediately.

Use this analyzer to inspect word frequency, filter common stop words, estimate reading time, and check Flesch readability scores before publishing.`

const COPY: Record<
  LocaleId,
  {
    inputTitle: string
    loadSample: string
    clearBtn: string
    filterStopWords: string
    minLenLabel: string
    topNLabel: string
    statWords: string
    statChars: string
    statReadTime: string
    statFlesch: string
    statGrade: string
    statSentences: string
    keywordsTitle: string
    copyCsv: string
    colWord: string
    colCount: string
    colDensity: string
    emptyKeywords: string
    easeVeryEasy: string
    easeEasy: string
    easeStandard: string
    easeDifficult: string
  }
> = {
  en: {
    inputTitle: 'Article, Draft or Copy Input',
    loadSample: 'Load Sample',
    clearBtn: 'Clear',
    filterStopWords: 'Exclude common stop words',
    minLenLabel: 'Min Word Length',
    topNLabel: 'Top Keywords',
    statWords: 'Words / Tokens',
    statChars: 'Characters',
    statReadTime: 'Est. Reading Time',
    statFlesch: 'Flesch Reading Ease',
    statGrade: 'Grade Level',
    statSentences: 'Sentences',
    keywordsTitle: 'Top Keyword Frequency & Density',
    copyCsv: 'Copy CSV',
    colWord: 'Keyword',
    colCount: 'Count',
    colDensity: 'Density',
    emptyKeywords: 'Enter text to analyze word frequency and readability.',
    easeVeryEasy: 'Very Easy',
    easeEasy: 'Easy / Clear',
    easeStandard: 'Standard',
    easeDifficult: 'Academic / Dense',
  },
  'zh-CN': {
    inputTitle: '文章、文案或草稿输入',
    loadSample: '载入示例',
    clearBtn: '清空',
    filterStopWords: '过滤常见停用词 (the/and/的/了等)',
    minLenLabel: '最短词长',
    topNLabel: '展示高频词数',
    statWords: '总词数 / Token',
    statChars: '总字符数',
    statReadTime: '预计阅读时间',
    statFlesch: 'Flesch 易读分',
    statGrade: '英文难度年级',
    statSentences: '句子数',
    keywordsTitle: '高频关键词统计与密度分布',
    copyCsv: '复制 CSV',
    colWord: '关键词',
    colCount: '频次',
    colDensity: '密度',
    emptyKeywords: '请输入文本以开始词频与可读性分析。',
    easeVeryEasy: '非常易读',
    easeEasy: '清晰易懂',
    easeStandard: '标准难度',
    easeDifficult: '专业 / 偏难',
  },
  ja: {
    inputTitle: '記事・原稿テキスト入力',
    loadSample: 'サンプル読込',
    clearBtn: 'クリア',
    filterStopWords: 'ストップワードを除外',
    minLenLabel: '最小文字長',
    topNLabel: '上位表示件数',
    statWords: '単語数',
    statChars: '文字数',
    statReadTime: '読了目安',
    statFlesch: 'Flesch 可読スコア',
    statGrade: '難易度学年',
    statSentences: '文の数',
    keywordsTitle: 'キーワード出現頻度＆密度',
    copyCsv: 'CSV コピー',
    colWord: 'キーワード',
    colCount: '回数',
    colDensity: '密度',
    emptyKeywords: '分析するテキストを入力してください。',
    easeVeryEasy: '非常に読みやすい',
    easeEasy: '読みやすい',
    easeStandard: '標準',
    easeDifficult: '専門的・難解',
  },
}

export function WordFrequencyReadabilityTool() {
  const copy = useLocalizedCopy(COPY)
  const [text, setText] = useState('')
  const [excludeStopWords, setExcludeStopWords] = useState(true)
  const [minLen, setMinLen] = useState(2)
  const [topN, setTopN] = useState(15)

  const analysis = useMemo(() => {
    const trimmed = text.trim()
    if (!trimmed) {
      return {
        wordCount: 0,
        charCount: 0,
        sentenceCount: 0,
        readSec: 0,
        fleschEase: null as number | null,
        fkGrade: null as number | null,
        topKeywords: [] as Array<{ word: string; count: number; density: number }>,
        csv: '',
      }
    }

    const latinWords = trimmed.match(/[A-Za-z][A-Za-z0-9'-]*/g) || []
    const cjkChars = trimmed.match(/[\u4e00-\u9fff\u3040-\u30ff]/g) || []
    const totalWordUnits = latinWords.length + cjkChars.length

    const sentences = trimmed
      .split(/[.!?。！？\n]+/)
      .map((s) => s.trim())
      .filter(Boolean)
    const sentenceCount = Math.max(1, sentences.length)

    // Reading speed: ~220 wpm English, ~380 chars/min CJK
    const readMin = latinWords.length / 220 + cjkChars.length / 380
    const readSec = Math.max(1, Math.round(readMin * 60))

    // Flesch metrics (computed on Latin prose; defaults gracefully for pure CJK)
    let fleschEase: number | null = null
    let fkGrade: number | null = null
    if (latinWords.length > 0) {
      const syllables = latinWords.reduce((acc, w) => acc + countSyllables(w), 0)
      const wps = latinWords.length / sentenceCount
      const spw = syllables / latinWords.length
      fleschEase = Math.round(Math.min(100, Math.max(0, 206.835 - 1.015 * wps - 84.6 * spw)) * 10) / 10
      fkGrade = Math.round(Math.max(0, 0.39 * wps + 11.8 * spw - 15.59) * 10) / 10
    }

    const tokens = tokenize(trimmed)
    const freq = new Map<string, number>()
    let countedTotal = 0
    for (const tok of tokens) {
      if (tok.length < minLen) continue
      if (excludeStopWords && STOP_WORDS.has(tok)) continue
      freq.set(tok, (freq.get(tok) || 0) + 1)
      countedTotal++
    }

    const denom = Math.max(1, countedTotal)
    const topKeywords = Array.from(freq.entries())
      .sort((a, b) => (b[1] !== a[1] ? b[1] - a[1] : a[0].localeCompare(b[0])))
      .slice(0, topN)
      .map(([word, count]) => ({
        word,
        count,
        density: Math.round((count / denom) * 1000) / 10,
      }))

    const csv = [
      'keyword,count,density_pct',
      ...topKeywords.map((k) => `"${k.word.replace(/"/g, '""')}",${k.count},${k.density}`),
    ].join('\n')

    return {
      wordCount: totalWordUnits,
      charCount: text.length,
      sentenceCount,
      readSec,
      fleschEase,
      fkGrade,
      topKeywords,
      csv,
    }
  }, [text, excludeStopWords, minLen, topN])

  const readLabel =
    analysis.readSec < 60
      ? `${analysis.readSec}s`
      : `${Math.floor(analysis.readSec / 60)}m ${analysis.readSec % 60}s`

  const easeBadge =
    analysis.fleschEase === null
      ? undefined
      : analysis.fleschEase >= 80
        ? copy.easeVeryEasy
        : analysis.fleschEase >= 60
          ? copy.easeEasy
          : analysis.fleschEase >= 45
            ? copy.easeStandard
            : copy.easeDifficult

  const maxCount = analysis.topKeywords[0]?.count ?? 1

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <StatTile label={copy.statWords} value={analysis.wordCount.toLocaleString()} />
        <StatTile label={copy.statChars} value={analysis.charCount.toLocaleString()} />
        <StatTile label={copy.statSentences} value={analysis.sentenceCount} />
        <StatTile label={copy.statReadTime} value={readLabel} />
        <StatTile
          label={copy.statFlesch}
          value={analysis.fleschEase !== null ? analysis.fleschEase : '—'}
          sub={easeBadge}
        />
        <StatTile
          label={copy.statGrade}
          value={analysis.fkGrade !== null ? `Grade ${analysis.fkGrade}` : '—'}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        <ToolPanel
          className="lg:col-span-6"
          eyebrow="TEXT INPUT"
          title={copy.inputTitle}
          actions={
            <div className="flex items-center gap-2">
              <ToolButton size="sm" variant="ghost" onClick={() => setText(SAMPLE_ARTICLE)}>
                {copy.loadSample}
              </ToolButton>
              <ToolButton size="sm" variant="ghost" onClick={() => setText('')}>
                <Trash2 className="h-3.5 w-3.5" />
                {copy.clearBtn}
              </ToolButton>
            </div>
          }
        >
          <ToolTextarea
            rows={15}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={SAMPLE_ARTICLE}
            className="text-sm leading-relaxed"
          />
        </ToolPanel>

        <ToolPanel
          className="lg:col-span-6"
          eyebrow="KEYWORD DENSITY"
          title={copy.keywordsTitle}
          actions={<CopyButton value={analysis.csv} label={copy.copyCsv} />}
        >
          <div className="mb-3.5 flex flex-wrap items-end justify-between gap-3 border-b border-[var(--pt-border-subtle)] pb-3">
            <ToolToggle
              checked={excludeStopWords}
              onChange={setExcludeStopWords}
              label={copy.filterStopWords}
            />
            <div className="flex items-center gap-2">
              <ToolField label={copy.minLenLabel} className="w-24">
                <ToolSelect
                  value={minLen}
                  onChange={(e) => setMinLen(Number(e.target.value))}
                  className="py-1 text-xs"
                >
                  {[1, 2, 3, 4, 5].map((n) => (
                    <option key={n} value={n}>
                      ≥ {n}
                    </option>
                  ))}
                </ToolSelect>
              </ToolField>
              <ToolField label={copy.topNLabel} className="w-24">
                <ToolSelect
                  value={topN}
                  onChange={(e) => setTopN(Number(e.target.value))}
                  className="py-1 text-xs"
                >
                  {[10, 15, 25, 40].map((n) => (
                    <option key={n} value={n}>
                      Top {n}
                    </option>
                  ))}
                </ToolSelect>
              </ToolField>
            </div>
          </div>

          {analysis.topKeywords.length === 0 ? (
            <p className="text-xs text-[var(--pt-ink-muted)]">{copy.emptyKeywords}</p>
          ) : (
            <div className="max-h-[380px] space-y-2 overflow-auto pr-1">
              {analysis.topKeywords.map((item, idx) => (
                <div
                  key={item.word}
                  className="rounded-xl border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)]/70 px-3 py-2"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                        #{idx + 1}
                      </span>
                      <span className="font-semibold text-[var(--pt-ink)]">{item.word}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <ToolBadge tone="neutral">{item.count}×</ToolBadge>
                      <span className="pt-mono w-12 text-right text-xs font-bold text-[var(--pt-accent)]">
                        {item.density}%
                      </span>
                    </div>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--pt-surface)]">
                    <div
                      className="h-full rounded-full bg-[var(--pt-accent)]"
                      style={{ width: `${Math.max(4, Math.round((item.count / maxCount) * 100))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </ToolPanel>
      </div>
    </div>
  )
}
