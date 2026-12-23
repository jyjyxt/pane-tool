import { Download, Filter, Trash2 } from 'lucide-react'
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
  cn,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type EntityKind = 'email' | 'url' | 'ipv4' | 'phone' | 'domain' | 'hexColor' | 'hashtag'
type ExportStyle = 'lines' | 'csv' | 'json'

const ENTITY_PATTERNS: Record<EntityKind, RegExp> = {
  email: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,24}\b/g,
  url: /\bhttps?:\/\/[A-Za-z0-9\-._~:/?#@!$&*+,;=%]+/gi,
  ipv4: /\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b/g,
  phone: /(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{2,4}\)?[\s.-]?)\d{3,4}[\s.-]?\d{4}\b/g,
  domain: /\b(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+(?:com|org|net|io|dev|ai|app|co|cn|jp|uk|de|edu|gov|cloud|tech|me)\b/gi,
  hexColor: /#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/g,
  hashtag: /(?<![A-Za-z0-9_&/=?#])(#[A-Za-z0-9_\u4e00-\u9fff\u3040-\u30ff]+)/g,
}

function extractByKind(text: string, kind: EntityKind): string[] {
  const rx = new RegExp(ENTITY_PATTERNS[kind].source, ENTITY_PATTERNS[kind].flags)
  const matches: string[] = []
  let m: RegExpExecArray | null
  while ((m = rx.exec(text)) !== null) {
    const val = (kind === 'hashtag' ? m[1] : m[0]).replace(/[.,;:!?)]+$/, '').trim()
    if (val) matches.push(val)
  }
  return matches
}

const SAMPLE_TEXT = `2026-12-09 Incident & Contact Digest (#ops #panetool)
Primary SRE: alice.chen@panetool.com, backup: ops-team@cloud-relay.io, alice.chen@panetool.com
Status page: https://status.panetool.com/incidents/4092 and docs at https://panetool.com/docs?ref=digest
Edge nodes reporting latency: 10.0.14.22, 192.168.1.105, 203.0.113.45, 10.0.14.22
On-call hotline: +1 (415) 555-0194 / +86 138-0013-8000 / 03-5555-0142
Brand palette accents: #F5326F, #8457EA, #10A8CB`

const COPY: Record<
  LocaleId,
  {
    inputTitle: string
    loadSample: string
    clearBtn: string
    kindLabel: string
    dedupeLabel: string
    sortLabel: string
    lowercaseLabel: string
    exportFormat: string
    outputTitle: string
    downloadBtn: string
    statRaw: string
    statUnique: string
    statDupes: string
    statKind: string
    kindEmail: string
    kindUrl: string
    kindIpv4: string
    kindPhone: string
    kindDomain: string
    kindHex: string
    kindHashtag: string
  }
> = {
  en: {
    inputTitle: 'Raw Text, Logs, HTML or Emails',
    loadSample: 'Load Sample',
    clearBtn: 'Clear',
    kindLabel: 'Entity Type to Extract',
    dedupeLabel: 'Remove duplicates',
    sortLabel: 'Sort A → Z',
    lowercaseLabel: 'Lowercase results',
    exportFormat: 'Export Format',
    outputTitle: 'Extracted Results',
    downloadBtn: 'Download',
    statRaw: 'Total Matches',
    statUnique: 'Output Count',
    statDupes: 'Duplicates Found',
    statKind: 'Active Filter',
    kindEmail: 'Emails',
    kindUrl: 'URLs',
    kindIpv4: 'IPv4',
    kindPhone: 'Phones',
    kindDomain: 'Domains',
    kindHex: 'Hex Colors',
    kindHashtag: 'Hashtags',
  },
  'zh-CN': {
    inputTitle: '原始文本、日志、网页源码或邮件内容',
    loadSample: '载入示例',
    clearBtn: '清空',
    kindLabel: '选择要提取的目标类型',
    dedupeLabel: '去除重复项',
    sortLabel: '按字母排序',
    lowercaseLabel: '统一转为小写',
    exportFormat: '导出格式',
    outputTitle: '提取结果',
    downloadBtn: '下载文件',
    statRaw: '原始匹配数',
    statUnique: '输出条数',
    statDupes: '重复项数量',
    statKind: '当前提取项',
    kindEmail: '邮箱 Email',
    kindUrl: '网址 URL',
    kindIpv4: 'IPv4 地址',
    kindPhone: '手机号/电话',
    kindDomain: '域名 Domain',
    kindHex: '十六进制色值',
    kindHashtag: '#话题标签',
  },
  ja: {
    inputTitle: 'テキスト・ログ・HTML 入力',
    loadSample: 'サンプル読込',
    clearBtn: 'クリア',
    kindLabel: '抽出対象タイプ',
    dedupeLabel: '重複を除去',
    sortLabel: '昇順ソート',
    lowercaseLabel: '小文字に統一',
    exportFormat: '出力形式',
    outputTitle: '抽出結果',
    downloadBtn: '保存',
    statRaw: '検出総数',
    statUnique: '出力件数',
    statDupes: '重複件数',
    statKind: '選択フィルタ',
    kindEmail: 'メール',
    kindUrl: 'URL',
    kindIpv4: 'IPv4',
    kindPhone: '電話番号',
    kindDomain: 'ドメイン',
    kindHex: 'HEX カラー',
    kindHashtag: 'ハッシュタグ',
  },
}

export function EntityExtractorTool() {
  const copy = useLocalizedCopy(COPY)
  const [text, setText] = useState('')
  const [kind, setKind] = useState<EntityKind>('email')
  const [dedupe, setDedupe] = useState(true)
  const [sortAlpha, setSortAlpha] = useState(true)
  const [lowercase, setLowercase] = useState(false)
  const [exportStyle, setExportStyle] = useState<ExportStyle>('lines')

  const kindLabels: Record<EntityKind, string> = {
    email: copy.kindEmail,
    url: copy.kindUrl,
    ipv4: copy.kindIpv4,
    phone: copy.kindPhone,
    domain: copy.kindDomain,
    hexColor: copy.kindHex,
    hashtag: copy.kindHashtag,
  }

  const allCounts = useMemo(() => {
    const out = {} as Record<EntityKind, number>
    for (const k of Object.keys(ENTITY_PATTERNS) as EntityKind[]) {
      out[k] = extractByKind(text, k).length
    }
    return out
  }, [text])

  const extracted = useMemo(() => {
    const raw = extractByKind(text, kind).map((s) => (lowercase ? s.toLowerCase() : s))
    const list = dedupe ? Array.from(new Set(raw)) : [...raw]
    if (sortAlpha) list.sort((a, b) => a.localeCompare(b))
    const dupes = raw.length - new Set(raw).size

    let formatted = ''
    if (list.length === 0) {
      formatted = ''
    } else if (exportStyle === 'lines') {
      formatted = list.join('\n')
    } else if (exportStyle === 'csv') {
      formatted = ['value', ...list.map((v) => `"${v.replace(/"/g, '""')}"`)].join('\n')
    } else {
      formatted = JSON.stringify(list, null, 2)
    }

    return { rawCount: raw.length, list, dupes, formatted }
  }, [text, kind, dedupe, sortAlpha, lowercase, exportStyle])

  const handleDownload = () => {
    if (!extracted.formatted) return
    const ext = exportStyle === 'json' ? 'json' : exportStyle === 'csv' ? 'csv' : 'txt'
    const blob = new Blob([extracted.formatted], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `extracted-${kind}.${ext}`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-4">
      <ToolPanel eyebrow="ENTITY FILTERS" title={copy.kindLabel}>
        <div className="flex flex-wrap gap-2">
          {(Object.keys(ENTITY_PATTERNS) as EntityKind[]).map((k) => {
            const active = kind === k
            return (
              <button
                key={k}
                type="button"
                onClick={() => setKind(k)}
                className={cn(
                  'inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors',
                  active
                    ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                    : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink)] hover:border-[var(--pt-border-strong)]',
                )}
              >
                <Filter className="h-3 w-3" />
                <span>{kindLabels[k]}</span>
                <span
                  className={cn(
                    'rounded-full px-1.5 py-0.2 pt-mono text-[0.75rem]',
                    active
                      ? 'bg-white/20 text-white'
                      : 'bg-[var(--pt-surface)] text-[var(--pt-ink-muted)]',
                  )}
                >
                  {allCounts[k]}
                </span>
              </button>
            )
          })}
        </div>

        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--pt-border-subtle)] pt-3">
          <div className="flex flex-wrap items-center gap-4">
            <ToolToggle checked={dedupe} onChange={setDedupe} label={copy.dedupeLabel} />
            <ToolToggle checked={sortAlpha} onChange={setSortAlpha} label={copy.sortLabel} />
            <ToolToggle checked={lowercase} onChange={setLowercase} label={copy.lowercaseLabel} />
          </div>

          <ToolField label={copy.exportFormat} className="w-36">
            <ToolSelect
              value={exportStyle}
              onChange={(e) => setExportStyle(e.target.value as ExportStyle)}
              className="py-1 text-xs"
            >
              <option value="lines">Plain Lines (.txt)</option>
              <option value="csv">CSV (.csv)</option>
              <option value="json">JSON Array (.json)</option>
            </ToolSelect>
          </ToolField>
        </div>
      </ToolPanel>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label={copy.statKind} value={kindLabels[kind]} />
        <StatTile label={copy.statRaw} value={extracted.rawCount} />
        <StatTile label={copy.statUnique} value={extracted.list.length} />
        <StatTile label={copy.statDupes} value={extracted.dupes} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <ToolPanel
          eyebrow="SOURCE"
          title={copy.inputTitle}
          actions={
            <div className="flex items-center gap-2">
              <ToolButton size="sm" variant="ghost" onClick={() => setText(SAMPLE_TEXT)}>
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
            rows={14}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={SAMPLE_TEXT}
            className="pt-mono text-xs"
          />
        </ToolPanel>

        <ToolPanel
          eyebrow={exportStyle.toUpperCase()}
          title={copy.outputTitle}
          actions={
            <div className="flex items-center gap-2">
              <ToolBadge tone="accent">{extracted.list.length}</ToolBadge>
              <ToolButton
                size="sm"
                variant="ghost"
                onClick={handleDownload}
                disabled={!extracted.formatted}
              >
                <Download className="h-3.5 w-3.5" />
                {copy.downloadBtn}
              </ToolButton>
              <CopyButton value={extracted.formatted} />
            </div>
          }
        >
          <CodeOutput
            value={extracted.formatted}
            copyable={false}
            className="min-h-[300px] max-h-[480px] overflow-auto"
          />
        </ToolPanel>
      </div>
    </div>
  )
}
