import { Compass, Download, FileCode, Plus, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  CodeOutput,
  CopyButton,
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

type ActiveTab = 'robots' | 'sitemap'
type ChangeFreq = 'always' | 'hourly' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'never'

interface BotRule {
  id: string
  agent: string
  allow: string
  disallow: string
  crawlDelay: string
}

const AI_BOTS = ['GPTBot', 'ChatGPT-User', 'ClaudeBot', 'anthropic-ai', 'CCBot', 'Google-Extended', 'Bytespider']

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function downloadFile(name: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  URL.revokeObjectURL(url)
}

const SAMPLE_URLS = `/
/tools/base64-encoder
/tools/json-formatter
/tools/nginx-caddy-config-gen
/privacy`

const COPY: Record<
  LocaleId,
  {
    tabRobots: string
    tabSitemap: string
    sitemapUrlLabel: string
    blockAiBots: string
    disallowAll: string
    rulesTitle: string
    addRule: string
    agentLabel: string
    allowLabel: string
    disallowLabel: string
    delayLabel: string
    robotsOut: string
    downloadRobots: string
    baseUrlLabel: string
    urlsLabel: string
    lastmodLabel: string
    freqLabel: string
    priorityLabel: string
    sitemapOut: string
    downloadSitemap: string
    urlCount: string
  }
> = {
  en: {
    tabRobots: 'robots.txt Builder',
    tabSitemap: 'sitemap.xml Builder',
    sitemapUrlLabel: 'Sitemap URL',
    blockAiBots: 'Block AI training crawlers (GPTBot, ClaudeBot, CCBot, Bytespider)',
    disallowAll: 'Staging mode: Disallow entire site (/)',
    rulesTitle: 'User-Agent Rules',
    addRule: 'Add Bot Rule',
    agentLabel: 'User-agent',
    allowLabel: 'Allow paths (comma-separated)',
    disallowLabel: 'Disallow paths (comma-separated)',
    delayLabel: 'Crawl-delay (s)',
    robotsOut: 'Generated robots.txt',
    downloadRobots: 'Download robots.txt',
    baseUrlLabel: 'Site Origin (https://...)',
    urlsLabel: 'Paths or Full URLs (one per line)',
    lastmodLabel: 'Default <lastmod>',
    freqLabel: '<changefreq>',
    priorityLabel: '<priority>',
    sitemapOut: 'Generated sitemap.xml',
    downloadSitemap: 'Download sitemap.xml',
    urlCount: 'URLs',
  },
  'zh-CN': {
    tabRobots: 'robots.txt 生成器',
    tabSitemap: 'sitemap.xml 生成器',
    sitemapUrlLabel: 'Sitemap 完整地址',
    blockAiBots: '屏蔽主流 AI 训练爬虫（GPTBot / ClaudeBot / CCBot / Bytespider）',
    disallowAll: '测试站模式：禁止所有爬虫抓取全站 (/)',
    rulesTitle: '爬虫抓取规则列表',
    addRule: '新增爬虫规则',
    agentLabel: 'User-agent',
    allowLabel: 'Allow 放行路径（逗号分隔）',
    disallowLabel: 'Disallow 屏蔽路径（逗号分隔）',
    delayLabel: '抓取延迟 (秒)',
    robotsOut: '生成的 robots.txt',
    downloadRobots: '下载 robots.txt',
    baseUrlLabel: '网站根域名 (https://...)',
    urlsLabel: '页面路径或完整 URL（每行一条）',
    lastmodLabel: '默认 <lastmod> 日期',
    freqLabel: '更新频率 <changefreq>',
    priorityLabel: '权重 <priority>',
    sitemapOut: '生成的 sitemap.xml',
    downloadSitemap: '下载 sitemap.xml',
    urlCount: '收录 URL',
  },
  ja: {
    tabRobots: 'robots.txt 生成',
    tabSitemap: 'sitemap.xml 生成',
    sitemapUrlLabel: 'サイトマップ URL',
    blockAiBots: 'AI 学習クローラーをブロック (GPTBot / ClaudeBot / CCBot / Bytespider)',
    disallowAll: 'ステージング用：全ページクロール禁止 (/)',
    rulesTitle: 'User-Agent ルール',
    addRule: 'ルール追加',
    agentLabel: 'User-agent',
    allowLabel: 'Allow パス（カンマ区切り）',
    disallowLabel: 'Disallow パス（カンマ区切り）',
    delayLabel: 'Crawl-delay (秒)',
    robotsOut: '生成された robots.txt',
    downloadRobots: 'robots.txt 保存',
    baseUrlLabel: 'サイトオリジン (https://...)',
    urlsLabel: 'パスまたは完全 URL（1行1件）',
    lastmodLabel: 'デフォルト <lastmod>',
    freqLabel: '更新頻度 <changefreq>',
    priorityLabel: '優先度 <priority>',
    sitemapOut: '生成された sitemap.xml',
    downloadSitemap: 'sitemap.xml 保存',
    urlCount: 'URL数',
  },
}

export function RobotsSitemapTool() {
  const copy = useLocalizedCopy(COPY)
  const [tab, setTab] = useState<ActiveTab>('robots')

  // robots.txt state
  const [sitemapUrl, setSitemapUrl] = useState('https://example.com/sitemap.xml')
  const [blockAiBots, setBlockAiBots] = useState(true)
  const [disallowAll, setDisallowAll] = useState(false)
  const [rules, setRules] = useState<BotRule[]>([
    { id: 'r1', agent: '*', allow: '/', disallow: '/admin/, /api/internal/, /private/', crawlDelay: '' },
  ])

  // sitemap.xml state
  const [siteOrigin, setSiteOrigin] = useState('https://example.com')
  const [urlsText, setUrlsText] = useState(SAMPLE_URLS)
  const [lastmod, setLastmod] = useState('2026-12-09')
  const [changefreq, setChangefreq] = useState<ChangeFreq>('weekly')
  const [priority, setPriority] = useState('0.8')

  const robotsOutput = useMemo(() => {
    const blocks: string[] = []
    if (disallowAll) {
      blocks.push('User-agent: *\nDisallow: /')
    } else {
      for (const r of rules) {
        if (!r.agent.trim()) continue
        const lines = [`User-agent: ${r.agent.trim()}`]
        for (const a of r.allow.split(',').map((s) => s.trim()).filter(Boolean)) {
          lines.push(`Allow: ${a}`)
        }
        for (const d of r.disallow.split(',').map((s) => s.trim()).filter(Boolean)) {
          lines.push(`Disallow: ${d}`)
        }
        if (r.crawlDelay.trim() && /^\d+$/.test(r.crawlDelay.trim())) {
          lines.push(`Crawl-delay: ${r.crawlDelay.trim()}`)
        }
        blocks.push(lines.join('\n'))
      }
      if (blockAiBots) {
        const aiLines = AI_BOTS.map((bot) => `User-agent: ${bot}`).concat(['Disallow: /'])
        blocks.push(`# Block AI training crawlers\n${aiLines.join('\n')}`)
      }
    }
    if (sitemapUrl.trim()) {
      blocks.push(`Sitemap: ${sitemapUrl.trim()}`)
    }
    return blocks.join('\n\n')
  }, [rules, blockAiBots, disallowAll, sitemapUrl])

  const { sitemapOutput, parsedUrlCount } = useMemo(() => {
    const origin = siteOrigin.trim().replace(/\/$/, '')
    const items = urlsText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .map((raw) => {
        if (/^https?:\/\//i.test(raw)) return raw
        const path = raw.startsWith('/') ? raw : `/${raw}`
        return `${origin}${path}`
      })

    const unique = Array.from(new Set(items))
    const entries = unique.map((loc, idx) => {
      const prio = idx === 0 && (loc === origin || loc === `${origin}/`) ? '1.0' : priority
      const lines = [
        '  <url>',
        `    <loc>${escapeXml(loc)}</loc>`,
        ...(lastmod ? [`    <lastmod>${escapeXml(lastmod)}</lastmod>`] : []),
        `    <changefreq>${changefreq}</changefreq>`,
        `    <priority>${prio}</priority>`,
        '  </url>',
      ]
      return lines.join('\n')
    })

    const xml = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      ...entries,
      '</urlset>',
    ].join('\n')

    return { sitemapOutput: xml, parsedUrlCount: unique.length }
  }, [siteOrigin, urlsText, lastmod, changefreq, priority])

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <ToolButton
          variant={tab === 'robots' ? 'primary' : 'secondary'}
          onClick={() => setTab('robots')}
        >
          <Compass className="h-3.5 w-3.5" />
          {copy.tabRobots}
        </ToolButton>
        <ToolButton
          variant={tab === 'sitemap' ? 'primary' : 'secondary'}
          onClick={() => setTab('sitemap')}
        >
          <FileCode className="h-3.5 w-3.5" />
          {copy.tabSitemap}
        </ToolButton>
      </div>

      {tab === 'robots' ? (
        <div className="grid gap-4 lg:grid-cols-12">
          <ToolPanel
            className="lg:col-span-7"
            eyebrow="ROBOTS.TXT"
            title={copy.rulesTitle}
            actions={
              <ToolButton
                size="sm"
                variant="secondary"
                onClick={() =>
                  setRules((prev) => [
                    ...prev,
                    { id: `r-${Date.now()}`, agent: 'Googlebot', allow: '/', disallow: '', crawlDelay: '' },
                  ])
                }
              >
                <Plus className="h-3.5 w-3.5" />
                {copy.addRule}
              </ToolButton>
            }
          >
            <div className="space-y-4">
              <ToolField label={copy.sitemapUrlLabel}>
                <ToolInput
                  value={sitemapUrl}
                  onChange={(e) => setSitemapUrl(e.target.value)}
                  placeholder="https://example.com/sitemap.xml"
                />
              </ToolField>

              <div className="flex flex-col gap-2.5 rounded-xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)]/60 p-3">
                <ToolToggle
                  checked={blockAiBots}
                  onChange={setBlockAiBots}
                  label={copy.blockAiBots}
                />
                <ToolToggle
                  checked={disallowAll}
                  onChange={setDisallowAll}
                  label={copy.disallowAll}
                />
              </div>

              {!disallowAll && (
                <div className="space-y-3">
                  {rules.map((r) => (
                    <div
                      key={r.id}
                      className="space-y-2.5 rounded-xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)]/50 p-3"
                    >
                      <div className="grid grid-cols-12 items-end gap-2">
                        <ToolField label={copy.agentLabel} className="col-span-7">
                          <ToolInput
                            value={r.agent}
                            onChange={(e) =>
                              setRules((prev) =>
                                prev.map((x) => (x.id === r.id ? { ...x, agent: e.target.value } : x)),
                              )
                            }
                            className="py-1.5 text-xs"
                          />
                        </ToolField>
                        <ToolField label={copy.delayLabel} className="col-span-4">
                          <ToolInput
                            value={r.crawlDelay}
                            placeholder="optional"
                            onChange={(e) =>
                              setRules((prev) =>
                                prev.map((x) =>
                                  x.id === r.id ? { ...x, crawlDelay: e.target.value } : x,
                                ),
                              )
                            }
                            className="py-1.5 text-xs"
                          />
                        </ToolField>
                        <div className="col-span-1 flex justify-end pb-1.5">
                          {rules.length > 1 && (
                            <button
                              type="button"
                              onClick={() => setRules((prev) => prev.filter((x) => x.id !== r.id))}
                              className="cursor-pointer text-[var(--pt-ink-muted)] hover:text-[var(--pt-danger)]"
                              aria-label="Remove rule"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="grid gap-2 sm:grid-cols-2">
                        <ToolField label={copy.allowLabel}>
                          <ToolInput
                            value={r.allow}
                            onChange={(e) =>
                              setRules((prev) =>
                                prev.map((x) => (x.id === r.id ? { ...x, allow: e.target.value } : x)),
                              )
                            }
                            className="py-1.5 text-xs"
                          />
                        </ToolField>
                        <ToolField label={copy.disallowLabel}>
                          <ToolInput
                            value={r.disallow}
                            onChange={(e) =>
                              setRules((prev) =>
                                prev.map((x) =>
                                  x.id === r.id ? { ...x, disallow: e.target.value } : x,
                                ),
                              )
                            }
                            className="py-1.5 text-xs"
                          />
                        </ToolField>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </ToolPanel>

          <ToolPanel
            className="lg:col-span-5"
            eyebrow="OUTPUT"
            title={copy.robotsOut}
            actions={
              <div className="flex items-center gap-2">
                <ToolButton
                  size="sm"
                  variant="ghost"
                  onClick={() => downloadFile('robots.txt', robotsOutput + '\n', 'text/plain;charset=utf-8')}
                >
                  <Download className="h-3.5 w-3.5" />
                  {copy.downloadRobots}
                </ToolButton>
                <CopyButton value={robotsOutput} />
              </div>
            }
          >
            <CodeOutput value={robotsOutput} copyable={false} className="min-h-[340px]" />
          </ToolPanel>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-12">
          <ToolPanel className="lg:col-span-6" eyebrow="URLS" title={copy.tabSitemap}>
            <div className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <ToolField label={copy.baseUrlLabel}>
                  <ToolInput
                    value={siteOrigin}
                    onChange={(e) => setSiteOrigin(e.target.value)}
                    placeholder="https://example.com"
                  />
                </ToolField>
                <ToolField label={copy.lastmodLabel}>
                  <ToolInput
                    type="date"
                    value={lastmod}
                    onChange={(e) => setLastmod(e.target.value)}
                  />
                </ToolField>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <ToolField label={copy.freqLabel}>
                  <ToolSelect
                    value={changefreq}
                    onChange={(e) => setChangefreq(e.target.value as ChangeFreq)}
                  >
                    {(['always', 'hourly', 'daily', 'weekly', 'monthly', 'yearly', 'never'] as const).map(
                      (f) => (
                        <option key={f} value={f}>
                          {f}
                        </option>
                      ),
                    )}
                  </ToolSelect>
                </ToolField>

                <ToolField label={copy.priorityLabel}>
                  <ToolSelect value={priority} onChange={(e) => setPriority(e.target.value)}>
                    {['1.0', '0.9', '0.8', '0.7', '0.6', '0.5', '0.3'].map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </ToolSelect>
                </ToolField>
              </div>

              <ToolField label={copy.urlsLabel}>
                <ToolTextarea
                  rows={10}
                  value={urlsText}
                  onChange={(e) => setUrlsText(e.target.value)}
                  className="pt-mono text-xs"
                />
              </ToolField>
            </div>
          </ToolPanel>

          <ToolPanel
            className="lg:col-span-6"
            eyebrow="XML 0.9"
            title={copy.sitemapOut}
            actions={
              <div className="flex items-center gap-2">
                <ToolBadge tone="accent">
                  {parsedUrlCount} {copy.urlCount}
                </ToolBadge>
                <ToolButton
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    downloadFile('sitemap.xml', sitemapOutput + '\n', 'application/xml;charset=utf-8')
                  }
                >
                  <Download className="h-3.5 w-3.5" />
                  {copy.downloadSitemap}
                </ToolButton>
                <CopyButton value={sitemapOutput} />
              </div>
            }
          >
            <CodeOutput
              value={sitemapOutput}
              copyable={false}
              className="min-h-[360px] max-h-[520px] overflow-auto"
            />
          </ToolPanel>
        </div>
      )}
    </div>
  )
}
