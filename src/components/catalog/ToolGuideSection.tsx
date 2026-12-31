import { ExternalLink, Lightbulb, ShieldCheck, Sparkles } from 'lucide-react'
import { ToolPanel } from '#/components/ui/Primitives'
import { useI18n } from '#/i18n/I18nProvider'
import { useGuideMeta, useToolGuide } from '#/tools/guides'
import type { CapabilityItem, LocalizedToolGuide } from '#/tools/guides/types'
import type { ToolCategoryId } from '#/tools/types'

const PRIVACY_ASSURANCE_COPY = {
  en: 'Free, no signup, no watermarks — runs 100% locally in your browser with zero file uploads to any server.',
  'zh-CN': '免费使用、免注册、无水印——全程在本地浏览器内离线运算，文件不会上传至任何服务器。',
  ja: '無料・登録不要・透かしなし——すべての処理はブラウザ内で完結し、ファイルがサーバーに送信されることはありません。',
} as const

function CapabilityGrid({
  specs,
  columns,
}: {
  specs: readonly CapabilityItem[]
  columns: 2 | 4
}) {
  return (
    <dl
      className={
        columns === 4
          ? 'grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-4'
          : 'grid grid-cols-1 gap-2.5 sm:grid-cols-2'
      }
    >
      {specs.map((spec) => (
        <div
          key={spec.label}
          className="border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-elevated)] px-3.5 py-2.5"
          style={{ borderRadius: 'var(--pt-radius-input)' }}
        >
          <dt className="pt-mono text-[0.75rem] font-bold tracking-[0.12em] text-[var(--pt-accent)] uppercase">
            {spec.label}
          </dt>
          <dd className="mt-1 text-xs leading-relaxed text-[var(--pt-ink)]">
            {spec.value}
          </dd>
        </div>
      ))}
    </dl>
  )
}

export function ToolGuideSection({
  guideEntry,
  toolName,
}: {
  guideEntry?: LocalizedToolGuide
  toolName?: string
}) {
  const { locale } = useI18n()
  const meta = useGuideMeta()
  const guide = useToolGuide(guideEntry)
  if (!guide) return null

  const { comparison } = guide
  const hasSteps = Boolean(guide.steps && guide.steps.length > 0)
  const hasFaq = Boolean(guide.faq && guide.faq.length > 0)
  const capabilitiesHeading = toolName
    ? `${toolName} — ${meta.labels.capabilitiesTitle}`
    : meta.labels.capabilitiesTitle
  const howToHeading = toolName
    ? `${meta.labels.howToTitle} ${toolName}`
    : meta.labels.howToTitle
  const faqHeading = toolName
    ? `${toolName} — ${meta.labels.faqTitle}`
    : meta.labels.faqTitle
  const privacyCopy = PRIVACY_ASSURANCE_COPY[locale] ?? PRIVACY_ASSURANCE_COPY.en

  return (
    <div className="space-y-5">
      <section
        aria-label={capabilitiesHeading}
        className={
          hasSteps
            ? 'grid grid-cols-1 gap-5 lg:grid-cols-12'
            : 'space-y-4'
        }
      >
        <ToolPanel
          className={hasSteps ? 'lg:col-span-7' : undefined}
          eyebrow={meta.labels.capabilitiesEyebrow}
          title={capabilitiesHeading}
        >
          <p className="mb-3.5 text-xs leading-relaxed text-[var(--pt-ink-soft)] sm:text-sm">
            {guide.summary}
          </p>

          <CapabilityGrid specs={guide.specs} columns={hasSteps ? 2 : 4} />

          <p className="mt-3.5 flex items-start gap-2 text-xs leading-relaxed text-[var(--pt-ink-soft)]">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--pt-accent)]" />
            <span>{privacyCopy}</span>
          </p>

          {guide.credit && (
            <p className="mt-2.5 flex items-center gap-2 text-xs leading-relaxed text-[var(--pt-ink-soft)]">
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-[var(--pt-accent)]" />
              <span>
                <span>{guide.credit.label} </span>
                <a
                  href={guide.credit.href}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="inline-flex items-center gap-0.5 pt-mono font-semibold text-[var(--pt-ink)] underline decoration-[var(--pt-border)] underline-offset-2 transition-colors hover:text-[var(--pt-accent)] hover:decoration-[var(--pt-accent)]"
                >
                  <span>{guide.credit.name}</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </span>
            </p>
          )}

          {guide.note && (
            <div
              className="mt-3 flex items-start gap-2 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-3 py-2 text-xs leading-relaxed text-[var(--pt-ink-soft)]"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--pt-accent)]" />
              <p>
                <span className="mr-1.5 pt-mono text-[0.75rem] font-bold tracking-[0.1em] text-[var(--pt-ink)] uppercase">
                  {meta.labels.noteLabel}:
                </span>
                {guide.note}
              </p>
            </div>
          )}
        </ToolPanel>

        {hasSteps && guide.steps && (
          <ToolPanel
            className="lg:col-span-5"
            eyebrow={meta.labels.howToEyebrow}
            title={howToHeading}
          >
            <ol className="space-y-3">
              {guide.steps.map((step, index) => (
                <li
                  key={step}
                  className="flex items-start gap-3 border-b border-[var(--pt-border-subtle)] pb-3 last:border-b-0 last:pb-0"
                >
                  <span
                    className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center border border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] pt-mono text-xs font-bold text-[var(--pt-accent)]"
                    style={{ borderRadius: 'var(--pt-radius-pill)' }}
                  >
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <span className="text-xs leading-relaxed text-[var(--pt-ink)] sm:text-xs">
                    {step}
                  </span>
                </li>
              ))}
            </ol>
          </ToolPanel>
        )}
      </section>

      {comparison && (
        <ToolPanel title={comparison.title}>
          <table
            aria-label={comparison.title}
            className="w-full table-fixed text-left text-xs leading-relaxed text-[var(--pt-ink-soft)] [overflow-wrap:anywhere] sm:text-sm"
          >
            <thead className="text-[var(--pt-ink)]">
              <tr>
                {comparison.headers.map((header) => (
                  <th key={header} scope="col" className="px-1.5 pb-2 first:w-1/4 sm:px-3">
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {comparison.rows.map(([task, paneTool, competitor]) => (
                <tr key={task} className="border-t border-[var(--pt-border-subtle)] align-top">
                  <th scope="row" className="px-1.5 py-2.5 font-semibold text-[var(--pt-ink)] sm:px-3">
                    {task}
                  </th>
                  <td className="bg-[var(--pt-surface-alt)] px-1.5 py-2.5 sm:px-3">{paneTool}</td>
                  <td className="px-1.5 py-2.5 sm:px-3">{competitor}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 text-xs text-[var(--pt-ink-soft)]">
            {comparison.source.label}{' '}
            <a
              href={comparison.source.href}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 underline underline-offset-2 hover:text-[var(--pt-accent)]"
            >
              {comparison.source.name}
              <ExternalLink className="h-3 w-3" />
            </a>
          </p>
        </ToolPanel>
      )}

      {hasFaq && guide.faq && (
        <section aria-label={faqHeading}>
          <ToolPanel
            eyebrow={meta.labels.faqEyebrow}
            title={faqHeading}
          >
            <dl className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
              {guide.faq.map((item) => (
                <div
                  key={item.question}
                  className="border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-elevated)] px-3 py-2.5 sm:px-4 sm:py-3"
                  style={{ borderRadius: 'var(--pt-radius-input)' }}
                >
                  <dt className="text-xs font-bold leading-snug text-[var(--pt-ink)] sm:text-sm">
                    {item.question}
                  </dt>
                  <dd className="mt-1.5 text-xs leading-relaxed text-[var(--pt-ink-soft)]">
                    {item.answer}
                  </dd>
                </div>
              ))}
            </dl>
          </ToolPanel>
        </section>
      )}
    </div>
  )
}

export function CategoryGuideSection({
  categoryId,
  categoryDescription,
}: {
  categoryId: ToolCategoryId
  categoryDescription?: string
}) {
  const meta = useGuideMeta()
  const guide = meta.categories[categoryId]
  if (!guide) return null

  const normalizedDesc = categoryDescription?.trim()
  const showDistinctDesc =
    Boolean(normalizedDesc) && normalizedDesc !== guide.summary.trim()

  return (
    <section aria-label={meta.labels.categoryCapabilitiesTitle}>
      <ToolPanel
        eyebrow={meta.labels.categoryCapabilitiesEyebrow}
        title={meta.labels.categoryCapabilitiesTitle}
      >
        {showDistinctDesc && (
          <p className="mb-2 text-xs leading-relaxed text-[var(--pt-ink-soft)] sm:text-sm">
            {normalizedDesc}
          </p>
        )}
        <p className="mb-3.5 text-xs leading-relaxed text-[var(--pt-ink-soft)] sm:text-sm">
          {guide.summary}
        </p>
        <CapabilityGrid specs={guide.specs} columns={4} />
      </ToolPanel>
    </section>
  )
}
