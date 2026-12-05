import { Lightbulb } from 'lucide-react'
import { ToolPanel } from '#/components/ui/Primitives'
import { useGuideMeta, useToolGuide } from '#/tools/guides'
import type { CapabilityItem, LocalizedToolGuide } from '#/tools/guides/types'
import type { ToolCategoryId } from '#/tools/types'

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
          <dt className="pt-mono text-[10px] font-bold tracking-[0.12em] text-[var(--pt-accent)] uppercase">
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
  toolId,
  guideEntry,
}: {
  toolId: string
  guideEntry?: LocalizedToolGuide
}) {
  const meta = useGuideMeta()
  const guide = useToolGuide(toolId, guideEntry)
  if (!guide) return null

  const hasSteps = Boolean(guide.steps && guide.steps.length > 0)

  return (
    <aside
      aria-label={meta.labels.capabilitiesTitle}
      className={
        hasSteps
          ? 'grid grid-cols-1 gap-5 lg:grid-cols-12'
          : 'space-y-4'
      }
    >
      <ToolPanel
        className={hasSteps ? 'lg:col-span-7' : undefined}
        eyebrow={meta.labels.capabilitiesEyebrow}
        title={meta.labels.capabilitiesTitle}
      >
        <p className="mb-3.5 text-xs leading-relaxed text-[var(--pt-ink-soft)] sm:text-sm">
          {guide.summary}
        </p>

        <CapabilityGrid specs={guide.specs} columns={hasSteps ? 2 : 4} />

        {guide.note && (
          <div
            className="mt-3.5 flex items-start gap-2 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-3 py-2 text-xs leading-relaxed text-[var(--pt-ink-soft)]"
            style={{ borderRadius: 'var(--pt-radius-input)' }}
          >
            <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--pt-accent)]" />
            <p>
              <span className="mr-1.5 pt-mono text-[10px] font-bold tracking-[0.1em] text-[var(--pt-ink)] uppercase">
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
          title={meta.labels.howToTitle}
        >
          <ol className="space-y-3">
            {guide.steps.map((step, index) => (
              <li
                key={step}
                className="flex items-start gap-3 border-b border-[var(--pt-border-subtle)] pb-3 last:border-b-0 last:pb-0"
              >
                <span
                  className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center border border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] pt-mono text-[11px] font-bold text-[var(--pt-accent)]"
                  style={{ borderRadius: 'var(--pt-radius-pill)' }}
                >
                  {String(index + 1).padStart(2, '0')}
                </span>
                <span className="text-xs leading-relaxed text-[var(--pt-ink)] sm:text-[13px]">
                  {step}
                </span>
              </li>
            ))}
          </ol>
        </ToolPanel>
      )}
    </aside>
  )
}

export function CategoryGuideSection({
  categoryId,
}: {
  categoryId: ToolCategoryId
}) {
  const meta = useGuideMeta()
  const guide = meta.categories[categoryId]
  if (!guide) return null

  return (
    <aside aria-label={meta.labels.categoryCapabilitiesTitle}>
      <ToolPanel
        eyebrow={meta.labels.categoryCapabilitiesEyebrow}
        title={meta.labels.categoryCapabilitiesTitle}
      >
        <p className="mb-3.5 text-xs leading-relaxed text-[var(--pt-ink-soft)] sm:text-sm">
          {guide.summary}
        </p>
        <CapabilityGrid specs={guide.specs} columns={4} />
      </ToolPanel>
    </aside>
  )
}
