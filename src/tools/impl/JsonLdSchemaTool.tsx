import { AlertTriangle, CheckCircle2, Download, Plus, Trash2 } from 'lucide-react'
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

type SchemaType =
  | 'Article'
  | 'FAQPage'
  | 'Product'
  | 'SoftwareApplication'
  | 'BreadcrumbList'
  | 'Organization'
  | 'HowTo'

interface FaqItem {
  question: string
  answer: string
}

interface CrumbItem {
  name: string
  url: string
}

interface HowToStep {
  name: string
  text: string
}

function isValidUrl(val: string): boolean {
  if (!val.trim()) return false
  try {
    const u = new URL(val.trim())
    return u.protocol === 'http:' || u.protocol === 'https:'
  } catch {
    return false
  }
}

function isIsoDate(val: string): boolean {
  const m =
    /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,9}))?)?(?:Z|([+-])(\d{2}):(\d{2}))?)?$/.exec(
      val.trim(),
    )
  if (!m) return false

  const year = Number(m[1])
  const month = Number(m[2])
  const day = Number(m[3])
  if (month < 1 || month > 12 || day < 1 || day > 31) return false

  const d = new Date(0)
  d.setUTCFullYear(year, month - 1, day)
  if (d.getUTCFullYear() !== year || d.getUTCMonth() !== month - 1 || d.getUTCDate() !== day) {
    return false
  }

  if (m[4] !== undefined) {
    const hour = Number(m[4])
    const minute = Number(m[5])
    const second = m[6] !== undefined ? Number(m[6]) : 0
    if (hour > 23 || minute > 59 || second > 59) return false
  }

  if (m[9] !== undefined) {
    const tzHour = Number(m[9])
    const tzMinute = Number(m[10])
    if (tzHour > 23 || tzMinute > 59) return false
  }

  return true
}

const COPY: Record<
  LocaleId,
  {
    builderTitle: string
    previewTitle: string
    outputTitle: string
    schemaType: string
    wrapScript: string
    minify: string
    download: string
    auditTitle: string
    allGood: string
    headline: string
    description: string
    url: string
    imageUrl: string
    authorName: string
    publisherName: string
    datePublished: string
    dateModified: string
    articleSubtype: string
    faqItems: string
    question: string
    answer: string
    addItem: string
    productName: string
    brand: string
    sku: string
    price: string
    currency: string
    availability: string
    ratingValue: string
    reviewCount: string
    appName: string
    appCategory: string
    os: string
    breadcrumbs: string
    crumbName: string
    crumbUrl: string
    orgName: string
    logoUrl: string
    sameAs: string
    sameAsHint: string
    telephone: string
    streetAddress: string
    city: string
    country: string
    howToTitle: string
    totalTime: string
    steps: string
    stepName: string
    stepText: string
    serpHint: string
  }
> = {
  en: {
    builderTitle: 'Structured Data Builder',
    previewTitle: 'Rich Result & Audit',
    outputTitle: 'Generated JSON-LD',
    schemaType: 'Schema.org Type',
    wrapScript: 'Wrap in <script type="application/ld+json">',
    minify: 'Minify JSON',
    download: 'Download .jsonld',
    auditTitle: 'Validation Checklist',
    allGood: 'All required & recommended fields look valid.',
    headline: 'Headline / Title',
    description: 'Description',
    url: 'Canonical URL',
    imageUrl: 'Image URL',
    authorName: 'Author Name',
    publisherName: 'Publisher Name',
    datePublished: 'Date Published (ISO 8601)',
    dateModified: 'Date Modified (ISO 8601)',
    articleSubtype: 'Article Subtype',
    faqItems: 'FAQ Questions & Answers',
    question: 'Question',
    answer: 'Answer',
    addItem: 'Add Entry',
    productName: 'Product Name',
    brand: 'Brand',
    sku: 'SKU',
    price: 'Price',
    currency: 'Currency (ISO 4217)',
    availability: 'Availability',
    ratingValue: 'Rating Value (1–5)',
    reviewCount: 'Review Count',
    appName: 'Application Name',
    appCategory: 'Application Category',
    os: 'Operating System',
    breadcrumbs: 'Breadcrumb Trail',
    crumbName: 'Label',
    crumbUrl: 'Item URL',
    orgName: 'Organization / Business Name',
    logoUrl: 'Logo URL',
    sameAs: 'Social / Profile URLs',
    sameAsHint: 'One URL per line',
    telephone: 'Telephone',
    streetAddress: 'Street Address',
    city: 'City / Locality',
    country: 'Country Code (e.g. US, CN, JP)',
    howToTitle: 'How-To Guide Title',
    totalTime: 'Total Time (ISO 8601, e.g. PT15M)',
    steps: 'Instructions Steps',
    stepName: 'Step Title',
    stepText: 'Step Details',
    serpHint: 'Approximate Search Rich Snippet Preview',
  },
  'zh-CN': {
    builderTitle: 'Schema.org 结构化数据配置',
    previewTitle: '搜索富结果预览与体检',
    outputTitle: '生成的 JSON-LD 代码',
    schemaType: 'Schema 类型模板',
    wrapScript: '包含 <script type="application/ld+json"> 标签',
    minify: '压缩为单行 JSON',
    download: '下载 .jsonld',
    auditTitle: '字段合规检查',
    allGood: '必填项与推荐字段格式全部校验通过。',
    headline: '文章标题 (headline)',
    description: '摘要描述 (description)',
    url: '规范页面 URL',
    imageUrl: '封面图片 URL',
    authorName: '作者名称',
    publisherName: '发布机构 / 站点名',
    datePublished: '发布日期 (ISO 8601)',
    dateModified: '更新日期 (ISO 8601)',
    articleSubtype: '文章细分类型',
    faqItems: 'FAQ 问答列表',
    question: '问题',
    answer: '回答',
    addItem: '新增条目',
    productName: '商品名称',
    brand: '品牌',
    sku: 'SKU 编号',
    price: '价格',
    currency: '货币代码 (USD/CNY/JPY)',
    availability: '库存状态',
    ratingValue: '评分 (1–5)',
    reviewCount: '评价数量',
    appName: '应用名称',
    appCategory: '应用分类',
    os: '运行平台',
    breadcrumbs: '面包屑层级路径',
    crumbName: '层级名称',
    crumbUrl: '对应链接 URL',
    orgName: '组织 / 商家名称',
    logoUrl: 'Logo 图片 URL',
    sameAs: '官方社媒 / 主页链接',
    sameAsHint: '每行一个 URL',
    telephone: '联系电话',
    streetAddress: '街道地址',
    city: '城市',
    country: '国家代码（如 CN / US / JP）',
    howToTitle: '教程标题',
    totalTime: '总耗时 (ISO 8601，如 PT15M)',
    steps: '操作步骤列表',
    stepName: '步骤标题',
    stepText: '步骤说明',
    serpHint: 'Google 搜索富结果近似预览',
  },
  ja: {
    builderTitle: '構造化データビルダー',
    previewTitle: 'リッチリザルト確認＆検証',
    outputTitle: '生成された JSON-LD',
    schemaType: 'Schema.org タイプ',
    wrapScript: '<script type="application/ld+json"> で囲む',
    minify: 'JSON を圧縮',
    download: '.jsonld ダウンロード',
    auditTitle: 'バリデーション結果',
    allGood: '必須・推奨フィールドはすべて有効です。',
    headline: '見出し / タイトル',
    description: '説明文',
    url: '正規 URL',
    imageUrl: '画像 URL',
    authorName: '著者名',
    publisherName: 'パブリッシャー名',
    datePublished: '公開日 (ISO 8601)',
    dateModified: '更新日 (ISO 8601)',
    articleSubtype: '記事サブタイプ',
    faqItems: 'FAQ 質問と回答',
    question: '質問',
    answer: '回答',
    addItem: '項目を追加',
    productName: '商品名',
    brand: 'ブランド',
    sku: 'SKU',
    price: '価格',
    currency: '通貨コード (JPY/USD)',
    availability: '在庫状況',
    ratingValue: '評価値 (1–5)',
    reviewCount: 'レビュー件数',
    appName: 'アプリ名',
    appCategory: 'アプリカテゴリ',
    os: '対応 OS',
    breadcrumbs: 'パンくずリスト',
    crumbName: 'ラベル',
    crumbUrl: 'リンク URL',
    orgName: '組織 / 店舗名',
    logoUrl: 'ロゴ URL',
    sameAs: '公式 SNS / プロフィール URL',
    sameAsHint: '1行につき1 URL',
    telephone: '電話番号',
    streetAddress: '住所（番地）',
    city: '市区町村',
    country: '国コード (JP / US)',
    howToTitle: 'ハウツータイトル',
    totalTime: '所要時間 (ISO 8601 例: PT15M)',
    steps: '手順ステップ',
    stepName: 'ステップ名',
    stepText: '手順の詳細',
    serpHint: '検索リッチスニペット プレビュー',
  },
}

export function JsonLdSchemaTool() {
  const copy = useLocalizedCopy(COPY)

  const [schemaType, setSchemaType] = useState<SchemaType>('Article')
  const [wrapScript, setWrapScript] = useState(true)
  const [minify, setMinify] = useState(false)

  // Article fields
  const [articleSubtype, setArticleSubtype] = useState<'Article' | 'BlogPosting' | 'NewsArticle'>('BlogPosting')
  const [headline, setHeadline] = useState('How Local-First Browser Tools Protect User Privacy')
  const [description, setDescription] = useState(
    'A practical guide to processing images, PDFs, and structured data 100% locally using Web APIs and WebAssembly.',
  )
  const [url, setUrl] = useState('https://panetool.com/guides/local-first-privacy')
  const [imageUrl, setImageUrl] = useState('https://panetool.com/og-cover.png')
  const [authorName, setAuthorName] = useState('PaneTool Editorial')
  const [publisherName, setPublisherName] = useState('PaneTool')
  const [datePublished, setDatePublished] = useState('2026-12-01')
  const [dateModified, setDateModified] = useState('2026-12-10')

  // FAQ
  const [faqs, setFaqs] = useState<FaqItem[]>([
    {
      question: 'Are my files uploaded to a server?',
      answer: 'No. Every tool runs entirely in your local browser memory with zero file uploads.',
    },
    {
      question: 'Does PaneTool work offline after loading?',
      answer: 'Yes. Pure JavaScript and Web API tools continue working without network access.',
    },
  ])

  // Product
  const [productName, setProductName] = useState('PaneTool Pro Mechanical Desk Mat')
  const [brand, setBrand] = useState('PaneTool Studio')
  const [sku, setSku] = useState('PT-MAT-01')
  const [price, setPrice] = useState('39.00')
  const [currency, setCurrency] = useState('USD')
  const [availability, setAvailability] = useState('https://schema.org/InStock')
  const [ratingValue, setRatingValue] = useState('4.8')
  const [reviewCount, setReviewCount] = useState('128')

  // SoftwareApplication
  const [appName, setAppName] = useState('PaneTool')
  const [appCategory, setAppCategory] = useState('DeveloperApplication')
  const [operatingSystem, setOperatingSystem] = useState('Web, macOS, Windows, Linux')

  // BreadcrumbList
  const [crumbs, setCrumbs] = useState<CrumbItem[]>([
    { name: 'Home', url: 'https://panetool.com/' },
    { name: 'Web & Network', url: 'https://panetool.com/category/web' },
    { name: 'JSON-LD Schema Generator', url: 'https://panetool.com/tools/jsonld-schema-generator' },
  ])

  // Organization
  const [orgName, setOrgName] = useState('PaneTool')
  const [logoUrl, setLogoUrl] = useState('https://panetool.com/logo.png')
  const [sameAs, setSameAs] = useState('https://github.com/panetool\nhttps://x.com/panetool')
  const [telephone, setTelephone] = useState('+1-415-555-0199')
  const [streetAddress, setStreetAddress] = useState('548 Market St')
  const [city, setCity] = useState('San Francisco')
  const [country, setCountry] = useState('US')

  // HowTo
  const [howToTitle, setHowToTitle] = useState('How to Validate JSON-LD Structured Data')
  const [howToDescription, setHowToDescription] = useState('')
  const [totalTime, setTotalTime] = useState('PT5M')
  const [steps, setSteps] = useState<HowToStep[]>([
    { name: 'Choose a Schema Type', text: 'Select Article, FAQPage, Product, or another Schema.org template.' },
    { name: 'Fill Required Fields', text: 'Provide canonical URLs, ISO dates, and concise descriptions.' },
    { name: 'Embed in <head>', text: 'Copy the generated script tag into your HTML document head.' },
  ])

  const { payload, warnings } = useMemo(() => {
    const warn: string[] = []
    let obj: Record<string, unknown> = { '@context': 'https://schema.org' }

    if (schemaType === 'Article') {
      if (!headline.trim()) warn.push('Missing headline')
      if (headline.trim().length > 110) warn.push('Headline exceeds 110 characters (recommended limit)')
      if (!isValidUrl(url)) warn.push('Canonical URL should be a valid http(s) URL')
      if (imageUrl && !isValidUrl(imageUrl)) warn.push('Image URL is not a valid http(s) URL')
      if (datePublished && !isIsoDate(datePublished)) warn.push('datePublished should use ISO 8601 (YYYY-MM-DD)')
      if (dateModified && !isIsoDate(dateModified)) warn.push('dateModified should use ISO 8601 (YYYY-MM-DD)')
      obj = {
        '@context': 'https://schema.org',
        '@type': articleSubtype,
        headline: headline.trim(),
        description: description.trim(),
        ...(imageUrl.trim() ? { image: [imageUrl.trim()] } : {}),
        ...(url.trim() ? { mainEntityOfPage: { '@type': 'WebPage', '@id': url.trim() } } : {}),
        ...(authorName.trim() ? { author: { '@type': 'Person', name: authorName.trim() } } : {}),
        ...(publisherName.trim() ? { publisher: { '@type': 'Organization', name: publisherName.trim() } } : {}),
        ...(datePublished.trim() ? { datePublished: datePublished.trim() } : {}),
        ...(dateModified.trim() ? { dateModified: dateModified.trim() } : {}),
      }
    } else if (schemaType === 'FAQPage') {
      const validFaqs = faqs.filter((f) => f.question.trim() && f.answer.trim())
      if (validFaqs.length === 0) warn.push('Add at least one complete Question & Answer pair')
      obj = {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: validFaqs.map((f) => ({
          '@type': 'Question',
          name: f.question.trim(),
          acceptedAnswer: {
            '@type': 'Answer',
            text: f.answer.trim(),
          },
        })),
      }
    } else if (schemaType === 'Product') {
      if (!productName.trim()) warn.push('Missing product name')
      if (!price.trim() || !Number.isFinite(Number(price))) warn.push('Offer price should be numeric')
      const ratingStr = ratingValue.trim()
      const reviewStr = reviewCount.trim()
      const rVal = Number(ratingStr)
      const rcVal = Number(reviewStr)
      const ratingValid = ratingStr !== '' && Number.isFinite(rVal) && rVal >= 1 && rVal <= 5
      const reviewValid = reviewStr !== '' && Number.isInteger(rcVal) && rcVal > 0
      if (ratingStr && !ratingValid) {
        warn.push('ratingValue should be between 1 and 5')
      }
      if (reviewStr && !reviewValid) {
        warn.push('reviewCount should be a positive integer')
      }
      obj = {
        '@context': 'https://schema.org',
        '@type': 'Product',
        name: productName.trim(),
        description: description.trim(),
        ...(imageUrl.trim() ? { image: [imageUrl.trim()] } : {}),
        ...(sku.trim() ? { sku: sku.trim() } : {}),
        ...(brand.trim() ? { brand: { '@type': 'Brand', name: brand.trim() } } : {}),
        offers: {
          '@type': 'Offer',
          ...(url.trim() ? { url: url.trim() } : {}),
          priceCurrency: currency.trim().toUpperCase() || 'USD',
          price: price.trim() || '0',
          availability,
        },
        ...(ratingValid && reviewValid
          ? {
              aggregateRating: {
                '@type': 'AggregateRating',
                ratingValue: rVal,
                reviewCount: rcVal,
              },
            }
          : {}),
      }
    } else if (schemaType === 'SoftwareApplication') {
      if (!appName.trim()) warn.push('Missing application name')
      if (url && !isValidUrl(url)) warn.push('Application URL should be a valid http(s) URL')
      obj = {
        '@context': 'https://schema.org',
        '@type': 'SoftwareApplication',
        name: appName.trim(),
        description: description.trim(),
        applicationCategory: appCategory.trim() || 'WebApplication',
        operatingSystem: operatingSystem.trim(),
        ...(url.trim() ? { url: url.trim() } : {}),
        offers: {
          '@type': 'Offer',
          price: price.trim() || '0',
          priceCurrency: currency.trim().toUpperCase() || 'USD',
        },
      }
    } else if (schemaType === 'BreadcrumbList') {
      const valid = crumbs.filter((c) => c.name.trim())
      if (valid.length < 2) warn.push('BreadcrumbList works best with 2 or more levels')
      valid.forEach((c, idx) => {
        if (c.url && !isValidUrl(c.url)) warn.push(`Breadcrumb #${idx + 1} has an invalid URL`)
      })
      obj = {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: valid.map((c, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          name: c.name.trim(),
          ...(c.url.trim() ? { item: c.url.trim() } : {}),
        })),
      }
    } else if (schemaType === 'Organization') {
      if (!orgName.trim()) warn.push('Missing organization name')
      if (!isValidUrl(url)) warn.push('Website URL should be a valid http(s) URL')
      const profiles = sameAs
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean)
      profiles.forEach((u) => {
        if (!isValidUrl(u)) warn.push(`Invalid sameAs URL: ${u}`)
      })
      obj = {
        '@context': 'https://schema.org',
        '@type': 'Organization',
        name: orgName.trim(),
        url: url.trim(),
        ...(logoUrl.trim() ? { logo: logoUrl.trim() } : {}),
        ...(telephone.trim() ? { telephone: telephone.trim() } : {}),
        ...(profiles.length > 0 ? { sameAs: profiles } : {}),
        ...(streetAddress.trim() || city.trim()
          ? {
              address: {
                '@type': 'PostalAddress',
                streetAddress: streetAddress.trim(),
                addressLocality: city.trim(),
                addressCountry: country.trim().toUpperCase(),
              },
            }
          : {}),
      }
    } else if (schemaType === 'HowTo') {
      const validSteps = steps.filter((s) => s.name.trim() || s.text.trim())
      if (!howToTitle.trim()) warn.push('Missing HowTo title')
      if (validSteps.length < 2) warn.push('Add at least 2 steps for a HowTo schema')
      obj = {
        '@context': 'https://schema.org',
        '@type': 'HowTo',
        name: howToTitle.trim(),
        ...(howToDescription.trim() ? { description: howToDescription.trim() } : {}),
        ...(totalTime.trim() ? { totalTime: totalTime.trim() } : {}),
        step: validSteps.map((s, idx) => ({
          '@type': 'HowToStep',
          position: idx + 1,
          name: s.name.trim(),
          text: s.text.trim(),
        })),
      }
    }

    return { payload: obj, warnings: warn }
  }, [
    schemaType,
    articleSubtype,
    headline,
    description,
    url,
    imageUrl,
    authorName,
    publisherName,
    datePublished,
    dateModified,
    faqs,
    productName,
    brand,
    sku,
    price,
    currency,
    availability,
    ratingValue,
    reviewCount,
    appName,
    appCategory,
    operatingSystem,
    crumbs,
    orgName,
    logoUrl,
    sameAs,
    telephone,
    streetAddress,
    city,
    country,
    howToTitle,
    howToDescription,
    totalTime,
    steps,
  ])

  const formattedCode = useMemo(() => {
    const json = JSON.stringify(payload, null, minify ? 0 : 2)
    if (!wrapScript) return json
    const safeJson = json.replace(/</g, '\\u003c')
    return `<script type="application/ld+json">\n${safeJson}\n</script>`
  }, [payload, minify, wrapScript])

  const handleDownload = () => {
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/ld+json' })
    const href = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = href
    a.download = `${schemaType.toLowerCase()}.jsonld`
    a.click()
    URL.revokeObjectURL(href)
  }

  const serpTitle =
    schemaType === 'Article'
      ? headline
      : schemaType === 'Product'
        ? productName
        : schemaType === 'SoftwareApplication'
          ? appName
          : schemaType === 'Organization'
            ? orgName
            : schemaType === 'HowTo'
              ? howToTitle
              : schemaType === 'BreadcrumbList'
                ? crumbs[crumbs.length - 1]?.name || 'Page Title'
                : faqs[0]?.question || 'Frequently Asked Questions'

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-12">
        <ToolPanel title={copy.builderTitle} className="lg:col-span-7">
          <div className="space-y-3.5">
            <ToolField label={copy.schemaType}>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    'Article',
                    'FAQPage',
                    'Product',
                    'SoftwareApplication',
                    'BreadcrumbList',
                    'Organization',
                    'HowTo',
                  ] as SchemaType[]
                ).map((t) => (
                  <ToolButton
                    key={t}
                    variant={schemaType === t ? 'primary' : 'secondary'}
                    size="sm"
                    onClick={() => setSchemaType(t)}
                  >
                    {t}
                  </ToolButton>
                ))}
              </div>
            </ToolField>

            {schemaType === 'Article' && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <ToolField label={copy.articleSubtype}>
                    <ToolSelect
                      value={articleSubtype}
                      onChange={(e) =>
                        setArticleSubtype(e.target.value as 'Article' | 'BlogPosting' | 'NewsArticle')
                      }
                    >
                      <option value="Article">Article</option>
                      <option value="BlogPosting">BlogPosting</option>
                      <option value="NewsArticle">NewsArticle</option>
                    </ToolSelect>
                  </ToolField>
                  <ToolField label={copy.url}>
                    <ToolInput value={url} onChange={(e) => setUrl(e.target.value)} />
                  </ToolField>
                </div>
                <ToolField label={copy.headline}>
                  <ToolInput value={headline} onChange={(e) => setHeadline(e.target.value)} />
                </ToolField>
                <ToolField label={copy.description}>
                  <ToolTextarea
                    rows={2}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                </ToolField>
                <ToolField label={copy.imageUrl}>
                  <ToolInput value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} />
                </ToolField>
                <div className="grid gap-3 sm:grid-cols-2">
                  <ToolField label={copy.authorName}>
                    <ToolInput value={authorName} onChange={(e) => setAuthorName(e.target.value)} />
                  </ToolField>
                  <ToolField label={copy.publisherName}>
                    <ToolInput
                      value={publisherName}
                      onChange={(e) => setPublisherName(e.target.value)}
                    />
                  </ToolField>
                  <ToolField label={copy.datePublished}>
                    <ToolInput
                      value={datePublished}
                      onChange={(e) => setDatePublished(e.target.value)}
                      placeholder="2026-12-01"
                    />
                  </ToolField>
                  <ToolField label={copy.dateModified}>
                    <ToolInput
                      value={dateModified}
                      onChange={(e) => setDateModified(e.target.value)}
                      placeholder="2026-12-10"
                    />
                  </ToolField>
                </div>
              </div>
            )}

            {schemaType === 'FAQPage' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="pt-label">{copy.faqItems}</span>
                  <ToolButton
                    variant="secondary"
                    size="sm"
                    onClick={() => setFaqs((prev) => [...prev, { question: '', answer: '' }])}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>{copy.addItem}</span>
                  </ToolButton>
                </div>
                {faqs.map((item, idx) => (
                  <div
                    key={idx}
                    className="space-y-2 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="pt-mono text-xs font-bold text-[var(--pt-ink-muted)]">
                        {`Q${idx + 1}`}
                      </span>
                      <ToolButton
                        variant="ghost"
                        size="sm"
                        disabled={faqs.length <= 1}
                        onClick={() => setFaqs((prev) => prev.filter((_, i) => i !== idx))}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </ToolButton>
                    </div>
                    <ToolInput
                      placeholder={copy.question}
                      value={item.question}
                      onChange={(e) =>
                        setFaqs((prev) =>
                          prev.map((f, i) => (i === idx ? { ...f, question: e.target.value } : f)),
                        )
                      }
                    />
                    <ToolTextarea
                      rows={2}
                      placeholder={copy.answer}
                      value={item.answer}
                      onChange={(e) =>
                        setFaqs((prev) =>
                          prev.map((f, i) => (i === idx ? { ...f, answer: e.target.value } : f)),
                        )
                      }
                    />
                  </div>
                ))}
              </div>
            )}

            {schemaType === 'Product' && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <ToolField label={copy.productName}>
                    <ToolInput value={productName} onChange={(e) => setProductName(e.target.value)} />
                  </ToolField>
                  <ToolField label={copy.brand}>
                    <ToolInput value={brand} onChange={(e) => setBrand(e.target.value)} />
                  </ToolField>
                </div>
                <ToolField label={copy.description}>
                  <ToolTextarea
                    rows={2}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                </ToolField>
                <div className="grid gap-3 sm:grid-cols-3">
                  <ToolField label={copy.price}>
                    <ToolInput value={price} onChange={(e) => setPrice(e.target.value)} />
                  </ToolField>
                  <ToolField label={copy.currency}>
                    <ToolInput value={currency} onChange={(e) => setCurrency(e.target.value)} />
                  </ToolField>
                  <ToolField label={copy.sku}>
                    <ToolInput value={sku} onChange={(e) => setSku(e.target.value)} />
                  </ToolField>
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <ToolField label={copy.availability}>
                    <ToolSelect
                      value={availability}
                      onChange={(e) => setAvailability(e.target.value)}
                    >
                      <option value="https://schema.org/InStock">InStock</option>
                      <option value="https://schema.org/OutOfStock">OutOfStock</option>
                      <option value="https://schema.org/PreOrder">PreOrder</option>
                    </ToolSelect>
                  </ToolField>
                  <ToolField label={copy.ratingValue}>
                    <ToolInput value={ratingValue} onChange={(e) => setRatingValue(e.target.value)} />
                  </ToolField>
                  <ToolField label={copy.reviewCount}>
                    <ToolInput value={reviewCount} onChange={(e) => setReviewCount(e.target.value)} />
                  </ToolField>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <ToolField label={copy.url}>
                    <ToolInput value={url} onChange={(e) => setUrl(e.target.value)} />
                  </ToolField>
                  <ToolField label={copy.imageUrl}>
                    <ToolInput value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} />
                  </ToolField>
                </div>
              </div>
            )}

            {schemaType === 'SoftwareApplication' && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <ToolField label={copy.appName}>
                    <ToolInput value={appName} onChange={(e) => setAppName(e.target.value)} />
                  </ToolField>
                  <ToolField label={copy.appCategory}>
                    <ToolSelect
                      value={appCategory}
                      onChange={(e) => setAppCategory(e.target.value)}
                    >
                      <option value="DeveloperApplication">DeveloperApplication</option>
                      <option value="UtilitiesApplication">UtilitiesApplication</option>
                      <option value="DesignApplication">DesignApplication</option>
                      <option value="BusinessApplication">BusinessApplication</option>
                      <option value="MultimediaApplication">MultimediaApplication</option>
                    </ToolSelect>
                  </ToolField>
                </div>
                <ToolField label={copy.description}>
                  <ToolTextarea
                    rows={2}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                </ToolField>
                <div className="grid gap-3 sm:grid-cols-3">
                  <ToolField label={copy.os}>
                    <ToolInput
                      value={operatingSystem}
                      onChange={(e) => setOperatingSystem(e.target.value)}
                    />
                  </ToolField>
                  <ToolField label={copy.price}>
                    <ToolInput value={price} onChange={(e) => setPrice(e.target.value)} />
                  </ToolField>
                  <ToolField label={copy.currency}>
                    <ToolInput value={currency} onChange={(e) => setCurrency(e.target.value)} />
                  </ToolField>
                </div>
                <ToolField label={copy.url}>
                  <ToolInput value={url} onChange={(e) => setUrl(e.target.value)} />
                </ToolField>
              </div>
            )}

            {schemaType === 'BreadcrumbList' && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="pt-label">{copy.breadcrumbs}</span>
                  <ToolButton
                    variant="secondary"
                    size="sm"
                    onClick={() => setCrumbs((prev) => [...prev, { name: '', url: '' }])}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>{copy.addItem}</span>
                  </ToolButton>
                </div>
                {crumbs.map((c, idx) => (
                  <div key={idx} className="grid items-center gap-2 sm:grid-cols-12">
                    <span className="pt-mono text-xs font-bold text-[var(--pt-ink-muted)] sm:col-span-1">
                      {idx + 1}.
                    </span>
                    <div className="sm:col-span-4">
                      <ToolInput
                        placeholder={copy.crumbName}
                        value={c.name}
                        onChange={(e) =>
                          setCrumbs((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, name: e.target.value } : item)),
                          )
                        }
                      />
                    </div>
                    <div className="sm:col-span-6">
                      <ToolInput
                        placeholder={copy.crumbUrl}
                        value={c.url}
                        onChange={(e) =>
                          setCrumbs((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, url: e.target.value } : item)),
                          )
                        }
                      />
                    </div>
                    <div className="sm:col-span-1">
                      <ToolButton
                        variant="ghost"
                        size="sm"
                        disabled={crumbs.length <= 1}
                        onClick={() => setCrumbs((prev) => prev.filter((_, i) => i !== idx))}
                        className="!px-1.5"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </ToolButton>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {schemaType === 'Organization' && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <ToolField label={copy.orgName}>
                    <ToolInput value={orgName} onChange={(e) => setOrgName(e.target.value)} />
                  </ToolField>
                  <ToolField label={copy.url}>
                    <ToolInput value={url} onChange={(e) => setUrl(e.target.value)} />
                  </ToolField>
                  <ToolField label={copy.logoUrl}>
                    <ToolInput value={logoUrl} onChange={(e) => setLogoUrl(e.target.value)} />
                  </ToolField>
                  <ToolField label={copy.telephone}>
                    <ToolInput value={telephone} onChange={(e) => setTelephone(e.target.value)} />
                  </ToolField>
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <ToolField label={copy.streetAddress}>
                    <ToolInput
                      value={streetAddress}
                      onChange={(e) => setStreetAddress(e.target.value)}
                    />
                  </ToolField>
                  <ToolField label={copy.city}>
                    <ToolInput value={city} onChange={(e) => setCity(e.target.value)} />
                  </ToolField>
                  <ToolField label={copy.country}>
                    <ToolInput value={country} onChange={(e) => setCountry(e.target.value)} />
                  </ToolField>
                </div>
                <ToolField label={copy.sameAs} hint={copy.sameAsHint}>
                  <ToolTextarea rows={3} value={sameAs} onChange={(e) => setSameAs(e.target.value)} />
                </ToolField>
              </div>
            )}

            {schemaType === 'HowTo' && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-3">
                  <ToolField label={copy.howToTitle} className="sm:col-span-2">
                    <ToolInput value={howToTitle} onChange={(e) => setHowToTitle(e.target.value)} />
                  </ToolField>
                  <ToolField label={copy.totalTime}>
                    <ToolInput value={totalTime} onChange={(e) => setTotalTime(e.target.value)} />
                  </ToolField>
                </div>
                <ToolField label={copy.description}>
                  <ToolTextarea
                    rows={2}
                    value={howToDescription}
                    onChange={(e) => setHowToDescription(e.target.value)}
                  />
                </ToolField>
                <div className="flex items-center justify-between">
                  <span className="pt-label">{copy.steps}</span>
                  <ToolButton
                    variant="secondary"
                    size="sm"
                    onClick={() => setSteps((prev) => [...prev, { name: '', text: '' }])}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>{copy.addItem}</span>
                  </ToolButton>
                </div>
                {steps.map((s, idx) => (
                  <div
                    key={idx}
                    className="space-y-2 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="pt-mono text-xs font-bold text-[var(--pt-ink-muted)]">
                        {`Step ${idx + 1}`}
                      </span>
                      <ToolButton
                        variant="ghost"
                        size="sm"
                        disabled={steps.length <= 1}
                        onClick={() => setSteps((prev) => prev.filter((_, i) => i !== idx))}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </ToolButton>
                    </div>
                    <ToolInput
                      placeholder={copy.stepName}
                      value={s.name}
                      onChange={(e) =>
                        setSteps((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, name: e.target.value } : item)),
                        )
                      }
                    />
                    <ToolTextarea
                      rows={2}
                      placeholder={copy.stepText}
                      value={s.text}
                      onChange={(e) =>
                        setSteps((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, text: e.target.value } : item)),
                        )
                      }
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        </ToolPanel>

        <ToolPanel title={copy.previewTitle} className="lg:col-span-5">
          <div className="space-y-4">
            {/* Approximate SERP card */}
            <div>
              <div className="pt-label mb-2">{copy.serpHint}</div>
              <div className="border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] p-3.5">
                <div className="truncate text-xs text-[var(--pt-ink-muted)]">
                  {schemaType === 'BreadcrumbList'
                    ? crumbs.map((c) => c.name).filter(Boolean).join(' › ')
                    : url || 'https://example.com'}
                </div>
                <div className="mt-1 text-sm font-bold text-[var(--pt-accent)]">{serpTitle}</div>
                <p className="mt-1 line-clamp-2 text-xs text-[var(--pt-ink-muted)]">
                  {schemaType === 'HowTo' ? howToDescription : description}
                </p>
                {schemaType === 'Product' && (
                  <div className="mt-2 flex flex-wrap items-center gap-2 pt-mono text-xs text-[var(--pt-ink)]">
                    <span>{`★ ${ratingValue || '—'} (${reviewCount || '0'})`}</span>
                    <span>·</span>
                    <span className="font-bold">{`${currency} ${price}`}</span>
                  </div>
                )}
                {schemaType === 'FAQPage' && faqs.length > 0 && (
                  <div className="mt-2 space-y-1 border-t border-[var(--pt-border)] pt-2 text-xs">
                    {faqs.slice(0, 3).map((f, i) => (
                      <div key={i} className="truncate font-medium text-[var(--pt-ink)]">
                        {`▸ ${f.question}`}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Validation checklist */}
            <div>
              <div className="mb-2 flex items-center justify-between">
                <span className="pt-label">{copy.auditTitle}</span>
                <ToolBadge tone={warnings.length === 0 ? 'success' : 'danger'}>
                  {warnings.length === 0 ? 'PASS' : `${warnings.length} WARN`}
                </ToolBadge>
              </div>
              {warnings.length === 0 ? (
                <div className="flex items-center gap-2 border border-[var(--pt-success)]/40 bg-[var(--pt-surface-alt)] px-3 py-2.5 text-xs text-[var(--pt-ink)]">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--pt-success)]" />
                  <span>{copy.allGood}</span>
                </div>
              ) : (
                <ul className="space-y-1.5">
                  {warnings.map((w, i) => (
                    <li
                      key={i}
                      className="flex items-start gap-2 border border-[var(--pt-danger)]/40 bg-[var(--pt-surface-alt)] px-3 py-2 text-xs text-[var(--pt-ink)]"
                    >
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--pt-danger)]" />
                      <span>{w}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="space-y-2 border-t border-[var(--pt-border)] pt-3">
              <ToolToggle checked={wrapScript} onChange={setWrapScript} label={copy.wrapScript} />
              <ToolToggle checked={minify} onChange={setMinify} label={copy.minify} />
            </div>
          </div>
        </ToolPanel>
      </div>

      <ToolPanel
        title={copy.outputTitle}
        actions={
          <div className="flex items-center gap-2">
            <CopyButton value={formattedCode} />
            <ToolButton variant="primary" size="sm" onClick={handleDownload}>
              <Download className="h-3.5 w-3.5" />
              <span>{copy.download}</span>
            </ToolButton>
          </div>
        }
      >
        <CodeOutput value={formattedCode} copyable={false} className="max-h-96 overflow-y-auto" />
      </ToolPanel>
    </div>
  )
}
