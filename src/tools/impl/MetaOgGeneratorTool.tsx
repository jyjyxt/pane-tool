import { useMemo, useState } from 'react'
import {
  CodeOutput,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
  ToolTextarea,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

const COPY: Record<
  LocaleId,
  {
    eyebrow: string
    title: string
    pageTitle: string
    description: string
    canonicalUrl: string
    siteName: string
    ogImage: string
    ogType: string
    twitterCard: string
    twitterHandle: string
    robots: string
    previewEyebrow: string
    previewTitle: string
    googlePreview: string
    socialPreview: string
    codeEyebrow: string
    codeTitle: string
    charsCount: (n: number, ideal: string) => string
  }
> = {
  en: {
    eyebrow: 'SEO & Social Meta',
    title: 'Meta Tags & Open Graph Generator',
    pageTitle: 'Page Title',
    description: 'Meta Description',
    canonicalUrl: 'Canonical URL',
    siteName: 'Site Name',
    ogImage: 'OG / Social Image URL (1200×630)',
    ogType: 'Open Graph Type',
    twitterCard: 'Twitter / X Card',
    twitterHandle: 'Twitter @handle (Optional)',
    robots: 'Robots Directive',
    previewEyebrow: 'Live Preview',
    previewTitle: 'Search Engine & Social Share Card',
    googlePreview: 'Google Search Result Preview',
    socialPreview: 'Open Graph / Social Share Preview',
    codeEyebrow: 'HTML Output',
    codeTitle: 'Copy into <head>',
    charsCount: (n, ideal) => `${n} chars (ideal ${ideal})`,
  },
  'zh-CN': {
    eyebrow: 'SEO 与社媒标签',
    title: 'SEO Meta 与 Open Graph 标签生成器',
    pageTitle: '页面标题 (Title)',
    description: '页面摘要描述 (Description)',
    canonicalUrl: '规范链接 (Canonical URL)',
    siteName: '站点名称 (og:site_name)',
    ogImage: '分享封面图链接 (推荐 1200×630)',
    ogType: 'Open Graph 类型',
    twitterCard: 'Twitter / X 卡片样式',
    twitterHandle: 'Twitter @账号（可选）',
    robots: '搜索引擎抓取策略 (Robots)',
    previewEyebrow: '实时效果预览',
    previewTitle: 'Google 搜索与社媒分享卡片预览',
    googlePreview: 'Google 搜索结果预览',
    socialPreview: 'Open Graph / 社媒分享卡片预览',
    codeEyebrow: 'HTML 代码',
    codeTitle: '复制到页面 <head> 中',
    charsCount: (n, ideal) => `当前 ${n} 字（建议 ${ideal}）`,
  },
  ja: {
    eyebrow: 'SEO・OGP タグ生成',
    title: 'SEO Meta・Open Graph タグ生成器',
    pageTitle: 'ページタイトル',
    description: 'メタディスクリプション',
    canonicalUrl: '正規 URL (Canonical)',
    siteName: 'サイト名',
    ogImage: 'OGP 画像 URL (推奨 1200×630)',
    ogType: 'Open Graph タイプ',
    twitterCard: 'Twitter / X カード形式',
    twitterHandle: 'Twitter @アカウント（任意）',
    robots: 'Robots ディレクティブ',
    previewEyebrow: 'プレビュー',
    previewTitle: '検索結果・SNS シェアカード',
    googlePreview: 'Google 検索結果プレビュー',
    socialPreview: 'Open Graph / SNS カードプレビュー',
    codeEyebrow: 'HTML 出力',
    codeTitle: '<head> 内へコピー',
    charsCount: (n, ideal) => `${n} 文字（推奨 ${ideal}）`,
  },
}

function escAttr(v: string): string {
  return v
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

export function MetaOgGeneratorTool() {
  const copy = useLocalizedCopy(COPY)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [url, setUrl] = useState('')
  const [siteName, setSiteName] = useState('')
  const [ogImage, setOgImage] = useState('')
  const [ogType, setOgType] = useState('website')
  const [twitterCard, setTwitterCard] = useState('summary_large_image')
  const [twitterHandle, setTwitterHandle] = useState('')
  const [robots, setRobots] = useState('index, follow')

  const domain = useMemo(() => {
    try {
      return new URL(url).hostname
    } catch {
      return 'example.com'
    }
  }, [url])

  const htmlCode = useMemo(() => {
    const lines: string[] = [
      `<!-- Primary Meta Tags -->`,
      `<title>${escAttr(title)}</title>`,
      `<meta name="title" content="${escAttr(title)}" />`,
      `<meta name="description" content="${escAttr(description)}" />`,
      `<meta name="robots" content="${escAttr(robots)}" />`,
    ]
    if (url.trim()) {
      lines.push(`<link rel="canonical" href="${escAttr(url.trim())}" />`)
    }
    lines.push(
      '',
      `<!-- Open Graph / Facebook / WeChat / Discord -->`,
      `<meta property="og:type" content="${escAttr(ogType)}" />`,
    )
    if (url.trim()) lines.push(`<meta property="og:url" content="${escAttr(url.trim())}" />`)
    if (siteName.trim()) {
      lines.push(`<meta property="og:site_name" content="${escAttr(siteName.trim())}" />`)
    }
    lines.push(
      `<meta property="og:title" content="${escAttr(title)}" />`,
      `<meta property="og:description" content="${escAttr(description)}" />`,
    )
    if (ogImage.trim()) {
      lines.push(`<meta property="og:image" content="${escAttr(ogImage.trim())}" />`)
    }
    lines.push(
      '',
      `<!-- Twitter / X -->`,
      `<meta name="twitter:card" content="${escAttr(twitterCard)}" />`,
      `<meta name="twitter:title" content="${escAttr(title)}" />`,
      `<meta name="twitter:description" content="${escAttr(description)}" />`,
    )
    if (ogImage.trim()) {
      lines.push(`<meta name="twitter:image" content="${escAttr(ogImage.trim())}" />`)
    }
    if (twitterHandle.trim()) {
      const handle = twitterHandle.trim().startsWith('@')
        ? twitterHandle.trim()
        : `@${twitterHandle.trim()}`
      lines.push(`<meta name="twitter:site" content="${escAttr(handle)}" />`)
    }
    return lines.join('\n')
  }, [title, description, url, siteName, ogImage, ogType, twitterCard, twitterHandle, robots])

  return (
    <div className="space-y-4">
      <ToolPanel eyebrow={copy.eyebrow} title={copy.title}>
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <ToolField label={copy.pageTitle} hint={copy.charsCount(title.length, '50–60')}>
              <ToolInput
                value={title}
                placeholder="My Page Title"
                onChange={(e) => setTitle(e.target.value)}
              />
            </ToolField>
            <ToolField label={copy.siteName}>
              <ToolInput
                value={siteName}
                placeholder="Example Site"
                onChange={(e) => setSiteName(e.target.value)}
              />
            </ToolField>
          </div>

          <ToolField
            label={copy.description}
            hint={copy.charsCount(description.length, '120–160')}
          >
            <ToolTextarea
              rows={3}
              value={description}
              placeholder="Concise summary shown in search results and social link cards..."
              onChange={(e) => setDescription(e.target.value)}
            />
          </ToolField>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <ToolField label={copy.canonicalUrl}>
              <ToolInput
                value={url}
                placeholder="https://example.com/"
                onChange={(e) => setUrl(e.target.value)}
                className="pt-mono text-xs"
              />
            </ToolField>
            <ToolField label={copy.ogImage}>
              <ToolInput
                value={ogImage}
                placeholder="https://example.com/og-image.png"
                onChange={(e) => setOgImage(e.target.value)}
                className="pt-mono text-xs"
              />
            </ToolField>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <ToolField label={copy.ogType}>
              <ToolSelect value={ogType} onChange={(e) => setOgType(e.target.value)}>
                <option value="website">website</option>
                <option value="article">article</option>
                <option value="product">product</option>
                <option value="profile">profile</option>
              </ToolSelect>
            </ToolField>

            <ToolField label={copy.twitterCard}>
              <ToolSelect value={twitterCard} onChange={(e) => setTwitterCard(e.target.value)}>
                <option value="summary_large_image">summary_large_image</option>
                <option value="summary">summary</option>
              </ToolSelect>
            </ToolField>

            <ToolField label={copy.robots}>
              <ToolSelect value={robots} onChange={(e) => setRobots(e.target.value)}>
                <option value="index, follow">index, follow</option>
                <option value="noindex, follow">noindex, follow</option>
                <option value="index, nofollow">index, nofollow</option>
                <option value="noindex, nofollow">noindex, nofollow</option>
              </ToolSelect>
            </ToolField>

            <ToolField label={copy.twitterHandle}>
              <ToolInput
                value={twitterHandle}
                onChange={(e) => setTwitterHandle(e.target.value)}
                placeholder="@panetool"
              />
            </ToolField>
          </div>
        </div>
      </ToolPanel>

      <ToolPanel eyebrow={copy.previewEyebrow} title={copy.previewTitle}>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div
            className="border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] p-4"
            style={{ borderRadius: 'var(--pt-radius-input)' }}
          >
            <div className="pt-mono mb-2 text-[0.75rem] font-bold uppercase text-[var(--pt-ink-muted)]">
              {copy.googlePreview}
            </div>
            <div className="text-xs text-[var(--pt-ink-muted)]">{url || 'https://example.com'}</div>
            <div className="mt-1 text-base font-semibold text-[#1a0dab] dark:text-[#8ab4f8]">
              {title || 'Untitled Page'}
            </div>
            <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[var(--pt-ink-muted)]">
              {description}
            </p>
          </div>

          <div
            className="overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)]"
            style={{ borderRadius: 'var(--pt-radius-input)' }}
          >
            <div className="flex h-28 items-center justify-center bg-[var(--pt-surface-alt)] px-4 text-center pt-mono text-xs text-[var(--pt-ink-muted)]">
              {ogImage ? `OG Image: ${ogImage}` : '1200 × 630 OG Preview'}
            </div>
            <div className="p-3">
              <div className="pt-mono text-[0.75rem] uppercase text-[var(--pt-ink-muted)]">
                {domain}
              </div>
              <div className="mt-0.5 truncate text-sm font-bold text-[var(--pt-ink)]">
                {title || 'Untitled Page'}
              </div>
              <div className="mt-0.5 line-clamp-2 text-xs text-[var(--pt-ink-muted)]">
                {description}
              </div>
            </div>
          </div>
        </div>
      </ToolPanel>

      <ToolPanel eyebrow={copy.codeEyebrow} title={copy.codeTitle}>
        <CodeOutput value={htmlCode} />
      </ToolPanel>
    </div>
  )
}
