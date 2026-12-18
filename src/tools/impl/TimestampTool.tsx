import { useEffect, useMemo, useState } from 'react'
import {
  CopyButton,
  StatTile,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { useRelayedText } from '#/tools/omni/payloadRelay'

const TIMESTAMP_COPY: Record<
  LocaleId,
  {
    dateLocale: string
    liveClockEyebrow: string
    currentEpochTitle: string
    useCurrentTime: string
    unixSeconds: string
    unixMilliseconds: string
    utcIso8601: string
    converterEyebrow: string
    converterTitle: string
    inputLabel: string
    inputHint: string
    inputPlaceholder: string
    parseError: string
    iso8601Utc: string
    rfc2822Utc: string
    localTime: string
    relativeLabel: string
    formatRelative: (diffSec: number) => string
  }
> = {
  en: {
    dateLocale: 'en',
    liveClockEyebrow: 'Live Clock',
    currentEpochTitle: 'Current Epoch',
    useCurrentTime: 'Use Current Time',
    unixSeconds: 'Unix Seconds',
    unixMilliseconds: 'Unix Milliseconds',
    utcIso8601: 'UTC ISO 8601',
    converterEyebrow: 'Converter',
    converterTitle: 'Epoch ↔ Human Date',
    inputLabel: 'Unix Timestamp (s or ms) or ISO Date String',
    inputHint: 'Auto-detects seconds, milliseconds, or ISO-8601',
    inputPlaceholder: '1764811200 or 2026-12-04T09:00:00Z',
    parseError: 'Could not parse timestamp or date string.',
    iso8601Utc: 'ISO 8601 (UTC)',
    rfc2822Utc: 'RFC 2822 / UTC',
    localTime: 'Local Time',
    relativeLabel: 'Relative',
    formatRelative: (diffSec) => {
      const abs = Math.abs(diffSec)
      const suffix = diffSec >= 0 ? 'from now' : 'ago'
      if (abs < 60) return `${abs}s ${suffix}`
      if (abs < 3600) return `${Math.round(abs / 60)}m ${suffix}`
      if (abs < 86400) return `${Math.round(abs / 3600)}h ${suffix}`
      return `${Math.round(abs / 86400)}d ${suffix}`
    },
  },
  'zh-CN': {
    dateLocale: 'zh-CN',
    liveClockEyebrow: '实时时钟',
    currentEpochTitle: '当前时间戳',
    useCurrentTime: '填入当前时间',
    unixSeconds: 'Unix 秒',
    unixMilliseconds: 'Unix 毫秒',
    utcIso8601: 'UTC ISO 8601',
    converterEyebrow: '转换器',
    converterTitle: '时间戳 ↔ 可读日期',
    inputLabel: 'Unix 时间戳（秒或毫秒）或 ISO 日期字符串',
    inputHint: '自动识别秒、毫秒或 ISO 8601 格式',
    inputPlaceholder: '1764811200 或 2026-12-04T09:00:00Z',
    parseError: '无法解析该时间戳或日期字符串。',
    iso8601Utc: 'ISO 8601 (UTC)',
    rfc2822Utc: 'RFC 2822 / UTC',
    localTime: '本地时间',
    relativeLabel: '相对时间',
    formatRelative: (diffSec) => {
      const abs = Math.abs(diffSec)
      const suffix = diffSec >= 0 ? '后' : '前'
      if (abs < 60) return `${abs} 秒${suffix}`
      if (abs < 3600) return `${Math.round(abs / 60)} 分钟${suffix}`
      if (abs < 86400) return `${Math.round(abs / 3600)} 小时${suffix}`
      return `${Math.round(abs / 86400)} 天${suffix}`
    },
  },
  ja: {
    dateLocale: 'ja',
    liveClockEyebrow: 'ライブクロック',
    currentEpochTitle: '現在時刻（Epoch）',
    useCurrentTime: '現在時刻を使用',
    unixSeconds: 'Unix 秒',
    unixMilliseconds: 'Unix ミリ秒',
    utcIso8601: 'UTC ISO 8601',
    converterEyebrow: '変換',
    converterTitle: 'Epoch ↔ 日時',
    inputLabel: 'Unix タイムスタンプ（秒・ミリ秒）または ISO 日時文字列',
    inputHint: '秒・ミリ秒・ISO 8601 を自動判定',
    inputPlaceholder: '1764811200 または 2026-12-04T09:00:00Z',
    parseError: 'タイムスタンプまたは日時文字列を解析できませんでした。',
    iso8601Utc: 'ISO 8601 (UTC)',
    rfc2822Utc: 'RFC 2822 / UTC',
    localTime: 'ローカル時刻',
    relativeLabel: '相対時間',
    formatRelative: (diffSec) => {
      const abs = Math.abs(diffSec)
      const suffix = diffSec >= 0 ? '後' : '前'
      if (abs < 60) return `${abs}秒${suffix}`
      if (abs < 3600) return `${Math.round(abs / 60)}分${suffix}`
      if (abs < 86400) return `${Math.round(abs / 3600)}時間${suffix}`
      return `${Math.round(abs / 86400)}日${suffix}`
    },
  },
}

export function TimestampTool() {
  const copy = useLocalizedCopy(TIMESTAMP_COPY)
  const [nowMs, setNowMs] = useState(() => Date.now())
  const [input, setInput] = useState(() => String(Math.floor(Date.now() / 1000)))
  useRelayedText('timestamp', setInput)

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [])

  const parsed = useMemo(() => {
    const trimmed = input.trim()
    if (!trimmed) return null
    let date: Date | null = null
    if (/^-?\d+$/.test(trimmed)) {
      const n = Number(trimmed)
      // Heuristic: >= 12 digits treated as ms, otherwise seconds
      const ms = Math.abs(n) >= 1e12 ? n : n * 1000
      date = new Date(ms)
    } else {
      date = new Date(trimmed)
    }
    if (!date || Number.isNaN(date.getTime())) return null
    const diffSec = Math.round((date.getTime() - nowMs) / 1000)
    return {
      seconds: Math.floor(date.getTime() / 1000),
      milliseconds: date.getTime(),
      iso: date.toISOString(),
      utc: date.toUTCString(),
      local: date.toLocaleString(copy.dateLocale),
      relative: copy.formatRelative(diffSec),
    }
  }, [input, nowMs, copy])

  return (
    <div className="space-y-4">
      <ToolPanel
        eyebrow={copy.liveClockEyebrow}
        title={copy.currentEpochTitle}
        actions={
          <ToolButton
            variant="secondary"
            size="sm"
            onClick={() => setInput(String(Math.floor(Date.now() / 1000)))}
          >
            {copy.useCurrentTime}
          </ToolButton>
        }
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <StatTile label={copy.unixSeconds} value={Math.floor(nowMs / 1000)} />
          <StatTile label={copy.unixMilliseconds} value={nowMs} />
          <StatTile label={copy.utcIso8601} value={new Date(nowMs).toISOString()} />
        </div>
      </ToolPanel>

      <ToolPanel eyebrow={copy.converterEyebrow} title={copy.converterTitle}>
        <div className="space-y-4">
          <ToolField label={copy.inputLabel} hint={copy.inputHint}>
            <ToolInput
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={copy.inputPlaceholder}
            />
          </ToolField>

          {!parsed ? (
            <p className="pt-mono text-xs text-[var(--pt-danger)]">
              {copy.parseError}
            </p>
          ) : (
            <div className="space-y-2.5">
              {[
                { id: 'sec', label: copy.unixSeconds, val: String(parsed.seconds) },
                { id: 'ms', label: copy.unixMilliseconds, val: String(parsed.milliseconds) },
                { id: 'iso', label: copy.iso8601Utc, val: parsed.iso },
                { id: 'utc', label: copy.rfc2822Utc, val: parsed.utc },
                { id: 'local', label: copy.localTime, val: parsed.local },
                { id: 'rel', label: copy.relativeLabel, val: parsed.relative },
              ].map(({ id, label, val }) => (
                <div
                  key={id}
                  className="pt-row-card flex items-center justify-between gap-2 px-3 py-2"
                >
                  <div className="min-w-0">
                    <div className="pt-label">{label}</div>
                    <div className="truncate pt-mono text-xs font-bold">{val}</div>
                  </div>
                  <CopyButton value={val} />
                </div>
              ))}
            </div>
          )}
        </div>
      </ToolPanel>
    </div>
  )
}
