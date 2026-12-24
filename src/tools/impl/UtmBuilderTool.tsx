import { useMemo, useState } from 'react'
import {
  CodeOutput,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

const PRESETS = [
  { label: 'Google Ads', source: 'google', medium: 'cpc', campaign: 'spring_launch' },
  { label: 'WeChat', source: 'wechat', medium: 'social', campaign: 'article_share' },
  { label: 'X / Twitter', source: 'twitter', medium: 'social', campaign: 'product_thread' },
  { label: 'Newsletter', source: 'newsletter', medium: 'email', campaign: 'weekly_digest' },
  { label: 'Xiaohongshu', source: 'xiaohongshu', medium: 'social', campaign: 'creator_note' },
]

const COPY: Record<
  LocaleId,
  {
    eyebrow: string
    title: string
    baseUrl: string
    source: string
    medium: string
    campaign: string
    term: string
    content: string
    forceLower: string
    replaceSpaces: string
    parseBtn: string
    parsePlaceholder: string
    parseEyebrow: string
    parseTitle: string
    outputEyebrow: string
    outputTitle: string
    invalidUrl: string
    clearBtn: string
  }
> = {
  en: {
    eyebrow: 'Campaign Tracking',
    title: 'UTM Link Builder & Parser',
    baseUrl: 'Destination URL',
    source: 'utm_source (Required)',
    medium: 'utm_medium (Required)',
    campaign: 'utm_campaign (Required)',
    term: 'utm_term (Optional keyword)',
    content: 'utm_content (Optional variant)',
    forceLower: 'Normalize parameters to lowercase',
    replaceSpaces: 'Replace spaces with underscores (_)',
    parseBtn: 'Import from Existing URL',
    parsePlaceholder: 'Paste an existing URL with utm_* params to parse & edit…',
    parseEyebrow: 'Reverse Parse',
    parseTitle: 'Extract UTM Parameters from Existing Link',
    outputEyebrow: 'Generated Link',
    outputTitle: 'Tracked Campaign URL',
    invalidUrl: 'Enter a valid URL starting with https:// or http://',
    clearBtn: 'Reset',
  },
  'zh-CN': {
    eyebrow: '营销追踪链接',
    title: 'UTM 推广参数生成器与解析器',
    baseUrl: '目标落地页链接 (URL)',
    source: '流量来源 utm_source（必填）',
    medium: '投放媒介 utm_medium（必填）',
    campaign: '活动名称 utm_campaign（必填）',
    term: '搜索词 utm_term（可选）',
    content: '创意版本 utm_content（可选）',
    forceLower: '统一转为小写（避免 GA 统计分裂）',
    replaceSpaces: '空格自动替换为下划线 (_)',
    parseBtn: '解析并回填表单',
    parsePlaceholder: '粘贴已有带 utm_* 参数的推广链接，一键反解编辑…',
    parseEyebrow: '反向解析',
    parseTitle: '从已有链接提取 UTM 参数',
    outputEyebrow: '生成结果',
    outputTitle: '最终追踪链接',
    invalidUrl: '请输入以 https:// 或 http:// 开头的合法网址。',
    clearBtn: '重置',
  },
  ja: {
    eyebrow: '計測URL作成',
    title: 'UTM パラメータ生成・解析ツール',
    baseUrl: '遷移先 URL',
    source: 'utm_source（参照元・必須）',
    medium: 'utm_medium（メディア・必須）',
    campaign: 'utm_campaign（キャンペーン・必須）',
    term: 'utm_term（キーワード・任意）',
    content: 'utm_content（広告バリエーション・任意）',
    forceLower: '小文字に統一する',
    replaceSpaces: 'スペースをアンダースコア (_) に置換',
    parseBtn: 'URL から読み込み',
    parsePlaceholder: 'utm_* を含む既存 URL を貼り付けて解析・編集…',
    parseEyebrow: '逆解析',
    parseTitle: '既存 URL から UTM を抽出',
    outputEyebrow: '生成URL',
    outputTitle: '計測用キャンペーン URL',
    invalidUrl: 'https:// または http:// で始まる有効な URL を入力してください。',
    clearBtn: 'リセット',
  },
}

function parseHttpUrl(input: string): URL | null {
  const raw = input.trim()
  if (!raw) return null
  const hasHttpScheme = /^https?:\/\//i.test(raw)
  const hasOtherScheme =
    !hasHttpScheme &&
    /^[a-z][a-z0-9+.-]*:/i.test(raw) &&
    !/^(?:localhost|[a-z0-9-]+(?:\.[a-z0-9-]+)+):\d+(?:[/?#]|$)/i.test(raw)
  if (hasOtherScheme) return null
  try {
    const u = new URL(hasHttpScheme ? raw : `https://${raw}`)
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null
    if (!u.hostname) return null
    return u
  } catch {
    return null
  }
}

export function UtmBuilderTool() {
  const copy = useLocalizedCopy(COPY)
  const [baseUrl, setBaseUrl] = useState('')
  const [source, setSource] = useState('')
  const [medium, setMedium] = useState('')
  const [campaign, setCampaign] = useState('')
  const [term, setTerm] = useState('')
  const [content, setContent] = useState('')
  const [forceLower, setForceLower] = useState(true)
  const [replaceSpaces, setReplaceSpaces] = useState(true)
  const [importUrl, setImportUrl] = useState('')
  const [importError, setImportError] = useState(false)

  const normalize = (v: string) => {
    let s = v.trim()
    if (forceLower) s = s.toLowerCase()
    if (replaceSpaces) s = s.replace(/\s+/g, '_')
    return s
  }

  const built = useMemo(() => {
    const raw = baseUrl.trim()
    if (!raw) return { url: '', error: false }
    const u = parseHttpUrl(raw)
    if (!u) return { url: '', error: true }
    const entries: Array<[string, string]> = [
      ['utm_source', normalize(source)],
      ['utm_medium', normalize(medium)],
      ['utm_campaign', normalize(campaign)],
      ['utm_term', normalize(term)],
      ['utm_content', normalize(content)],
    ]
    for (const [k, v] of entries) {
      if (v) u.searchParams.set(k, v)
      else u.searchParams.delete(k)
    }
    return { url: u.toString(), error: false }
  }, [baseUrl, source, medium, campaign, term, content, forceLower, replaceSpaces])

  const handleImport = () => {
    const trimmed = importUrl.trim()
    if (!trimmed) return
    const u = parseHttpUrl(trimmed)
    if (!u) {
      setImportError(true)
      return
    }
    setImportError(false)
    setSource(u.searchParams.get('utm_source') ?? '')
    setMedium(u.searchParams.get('utm_medium') ?? '')
    setCampaign(u.searchParams.get('utm_campaign') ?? '')
    setTerm(u.searchParams.get('utm_term') ?? '')
    setContent(u.searchParams.get('utm_content') ?? '')
    for (const k of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content']) {
      u.searchParams.delete(k)
    }
    setBaseUrl(u.toString())
    setImportUrl('')
  }

  return (
    <div className="space-y-4">
      <ToolPanel
        eyebrow={copy.eyebrow}
        title={copy.title}
        actions={
          <div className="flex flex-wrap items-center gap-1.5">
            {PRESETS.map((p) => (
              <ToolButton
                key={p.label}
                size="sm"
                variant="ghost"
                onClick={() => {
                  setSource(p.source)
                  setMedium(p.medium)
                  setCampaign(p.campaign)
                }}
              >
                {p.label}
              </ToolButton>
            ))}
            <ToolButton
              size="sm"
              variant="secondary"
              onClick={() => {
                setSource('')
                setMedium('')
                setCampaign('')
                setTerm('')
                setContent('')
              }}
            >
              {copy.clearBtn}
            </ToolButton>
          </div>
        }
      >
        <div className="space-y-4">
          <ToolField label={copy.baseUrl}>
            <ToolInput
              value={baseUrl}
              onChange={(e) => setBaseUrl(e.target.value)}
              className="pt-mono"
              placeholder="https://example.com/landing"
            />
          </ToolField>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <ToolField label={copy.source}>
              <ToolInput
                value={source}
                placeholder="newsletter"
                onChange={(e) => setSource(e.target.value)}
              />
            </ToolField>
            <ToolField label={copy.medium}>
              <ToolInput
                value={medium}
                placeholder="email"
                onChange={(e) => setMedium(e.target.value)}
              />
            </ToolField>
            <ToolField label={copy.campaign}>
              <ToolInput
                value={campaign}
                placeholder="spring_launch"
                onChange={(e) => setCampaign(e.target.value)}
              />
            </ToolField>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <ToolField label={copy.term}>
              <ToolInput value={term} onChange={(e) => setTerm(e.target.value)} />
            </ToolField>
            <ToolField label={copy.content}>
              <ToolInput value={content} onChange={(e) => setContent(e.target.value)} />
            </ToolField>
          </div>

          <div className="flex flex-wrap gap-5 pt-1">
            <ToolToggle checked={forceLower} onChange={setForceLower} label={copy.forceLower} />
            <ToolToggle
              checked={replaceSpaces}
              onChange={setReplaceSpaces}
              label={copy.replaceSpaces}
            />
          </div>
        </div>
      </ToolPanel>

      <ToolPanel eyebrow={copy.outputEyebrow} title={copy.outputTitle}>
        {built.error ? (
          <p className="text-xs text-[var(--pt-danger)]">{copy.invalidUrl}</p>
        ) : (
          <CodeOutput value={built.url} />
        )}
      </ToolPanel>

      <ToolPanel eyebrow={copy.parseEyebrow} title={copy.parseTitle}>
        <div className="space-y-2">
          <div className="flex flex-col gap-2 sm:flex-row">
            <ToolInput
              value={importUrl}
              onChange={(e) => {
                setImportUrl(e.target.value)
                if (importError) setImportError(false)
              }}
              placeholder={copy.parsePlaceholder}
              className="flex-1 pt-mono text-xs"
            />
            <ToolButton variant="secondary" onClick={handleImport} disabled={!importUrl.trim()}>
              {copy.parseBtn}
            </ToolButton>
          </div>
          {importError && (
            <p className="text-xs text-[var(--pt-danger)]">{copy.invalidUrl}</p>
          )}
        </div>
      </ToolPanel>
    </div>
  )
}
