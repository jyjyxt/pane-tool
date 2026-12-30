import type { LocaleId } from '#/i18n/types'
import { formatParsedRmbNumeric, numberToChineseRmb, parseRmbAmount } from '#/tools/text/rmbFormat'
import { diffCalendarYmd, pad2 } from '#/tools/time/timeFormat'
import { registerTextDetector } from '../registry'
import type { OmniField, OmniTextDetector, OmniToolAction } from '../types'

const loc = (locale: LocaleId, en: string, zh: string, ja: string) =>
  locale === 'zh-CN' ? zh : locale === 'ja' ? ja : en

function act(
  toolId: string,
  locale: LocaleId,
  en: string,
  zh: string,
  ja: string,
  relayText: string,
): OmniToolAction {
  return { toolId, route: 'tool', label: loc(locale, en, zh, ja), relayKind: 'text', relayText }
}

const WEEKDAYS: Record<LocaleId, readonly string[]> = {
  en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  'zh-CN': ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'],
  ja: ['日曜日', '月曜日', '火曜日', '水曜日', '木曜日', '金曜日', '土曜日'],
}

const INVISIBLE_RE = /[\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/g
const MOJIBAKE_RE = /锟斤拷|烫烫烫|\uFFFD|Ã[\u00A1\u00A4\u00A8\u00A9\u00AD\u00B1\u00B3\u00B6\u00BA\u00BC]|â€[\u009C\u009D\u2122“”–—]/g
const RMB_PREFIX_RE = /^(?:¥|￥|RMB|CNY|人民币)\s*(-?\d[\d,]*(?:\.\d+)?)$/i
const RMB_SUFFIX_RE = /^(-?\d[\d,]*(?:\.\d+)?)\s*(?:元|块|人民币|RMB|CNY)$/i
const DATE_RE = /^(?:(\d{4})([-/.])(\d{1,2})\2(\d{1,2})|(\d{4})年(\d{1,2})月(\d{1,2})[日号]?)$/
const SRT_ARROW_RE = /\d{1,2}:\d{2}(?::\d{2})?[.,]\d{3}\s*-->\s*\d{1,2}:\d{2}/
const LRC_LINE_RE = /^\[\d{1,3}:\d{2}[.:]\d{1,3}\]/
const TRANSCRIPT_TS_RE = /^\[?\d{1,2}:\d{2}(?::\d{2})?\]?(?:\s+[-–—]\s*|\s+)/
const LIST_BULLET_RE = /^(?:[-*•·▪▸–—]\s+|\d+[.)、]\s*)/
const CONTACT_RE = /[\w.+-]+@[\w-]+\.[a-z]{2,}|(?:\+?86[-\s]?)?1[3-9]\d{9}|https?:\/\/\S+/i
const MAX_SCAN = 120_000

function parseStrictYmd(s: string): { y: number; m: number; d: number; utcMs: number } | null {
  const m = s.match(DATE_RE)
  if (!m) return null
  const y = Number(m[1] ?? m[5])
  const mo = Number(m[3] ?? m[6])
  const d = Number(m[4] ?? m[7])
  if (y < 1 || y > 9999 || mo < 1 || mo > 12 || d < 1 || d > 31) return null
  const dt = new Date(0)
  dt.setUTCFullYear(y, mo - 1, d)
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) {
    return null
  }
  return { y, m: mo, d, utcMs: dt.getTime() }
}

const EVERYDAY_TEXT_DETECTORS: OmniTextDetector[] = [
  // 1. RMB Amount -> Chinese Financial Uppercase (search + paste)
  {
    id: 'rmb-amount',
    priority: 64,
    quickCheck: (s) => s.length >= 2 && s.length <= 32 && !s.includes('\n') && /\d/.test(s),
    detect: ({ trimmed, locale }) => {
      const m = trimmed.match(RMB_PREFIX_RE) ?? trimmed.match(RMB_SUFFIX_RE)
      if (!m) return null
      const parsed = parseRmbAmount(m[1])
      const upper = numberToChineseRmb(m[1], false)
      if (!parsed || !upper) return null

      const withPrefix = `人民币${upper}`
      return {
        kind: 'rmb-amount',
        badge: loc(locale, 'RMB UPPERCASE', '人民币大写', '人民元大字'),
        title: upper,
        summary: formatParsedRmbNumeric(parsed),
        fields: [
          { label: loc(locale, 'Invoice', '票据标准', '標準表記'), value: upper, tone: 'accent', copyValue: upper },
          { label: loc(locale, 'With Prefix', '带前缀', '接頭辞付き'), value: withPrefix, copyValue: withPrefix },
        ],
        primaryCopyLabel: loc(locale, 'Copy Uppercase', '复制大写金额', '大字をコピー'),
        primaryCopyValue: upper,
        actions: [
          act('chinese-rmb-uppercase', locale, 'RMB Uppercase', '人民币大写转换', '人民元大字変換', m[1].replace(/,/g, '')),
        ],
      }
    },
  },

  // 2. Human Calendar Date / Birthday / Countdown (search + paste)
  {
    id: 'calendar-date',
    priority: 63,
    quickCheck: (s) => s.length >= 8 && s.length <= 14 && /^\d{4}[-/.年]/.test(s),
    detect: ({ trimmed, locale }) => {
      const target = parseStrictYmd(trimmed)
      if (!target) return null

      const now = new Date()
      const today = { y: now.getFullYear(), m: now.getMonth() + 1, d: now.getDate() }
      const todayUtc = new Date(0)
      todayUtc.setUTCFullYear(today.y, today.m - 1, today.d)
      const diffDays = Math.round((target.utcMs - todayUtc.getTime()) / 86_400_000)

      const iso = `${String(target.y).padStart(4, '0')}-${pad2(target.m)}-${pad2(target.d)}`
      const weekday = WEEKDAYS[locale][new Date(target.utcMs).getUTCDay()]
      const delta =
        diffDays === 0
          ? loc(locale, 'Today', '就是今天', '今日')
          : diffDays > 0
            ? loc(locale, `In ${diffDays} days`, `还有 ${diffDays} 天`, `あと ${diffDays} 日`)
            : loc(locale, `${-diffDays} days ago`, `已过去 ${-diffDays} 天`, `${-diffDays} 日前`)

      const fields: OmniField[] = [
        { label: loc(locale, 'ISO Date', '标准日期', 'ISO 日付'), value: iso, copyValue: iso },
        { label: loc(locale, 'Weekday', '星期', '曜日'), value: weekday, tone: 'accent' },
        { label: loc(locale, 'From Today', '距今', '今日から'), value: delta },
      ]

      const span = diffCalendarYmd(target, today)
      const isPastYear = diffDays < 0 && span.years >= 1 && span.years <= 130
      if (isPastYear) {
        fields.push({
          label: loc(locale, 'Age / Span', '已满 / 周岁', '経過 / 年齢'),
          value: loc(
            locale,
            `${span.years}y ${span.months}m ${span.days}d`,
            `${span.years} 岁 ${span.months} 个月 ${span.days} 天`,
            `${span.years}年${span.months}ヶ月${span.days}日`,
          ),
        })
      }

      const actions: OmniToolAction[] = [
        act('date-calculator', locale, 'Date Calculator', '日期与倒数日', '日付計算', iso),
        act('chinese-lunar-calendar', locale, 'Lunar Calendar', '农历转换', '旧暦変換', iso),
      ]
      if (isPastYear) {
        actions.push(act('age-milestone-calculator', locale, 'Age Milestones', '年龄里程碑', '年齢マイルストーン', iso))
      }

      return {
        kind: 'calendar-date',
        badge: loc(locale, 'DATE', '日期 / 倒数日', '日付'),
        title: `${iso} · ${weekday}`,
        summary: delta,
        fields,
        primaryCopyLabel: loc(locale, 'Copy Date', '复制标准日期', '日付をコピー'),
        primaryCopyValue: iso,
        actions,
      }
    },
  },

  // 3. Invisible characters / Mojibake garbled text (paste only)
  {
    id: 'invisible-or-mojibake',
    priority: 35,
    modes: ['paste'],
    quickCheck: (s) => s.length >= 2 && s.length <= MAX_SCAN,
    detect: ({ raw, trimmed, locale }) => {
      const inv = raw.match(INVISIBLE_RE)
      if (inv && inv.length > 0) {
        const cleaned = raw.replace(INVISIBLE_RE, '')
        if (cleaned.trim().length > 0) {
          return {
            kind: 'invisible-chars',
            badge: loc(locale, 'HIDDEN CHARS', '含隐藏字符', '不可視文字'),
            title: loc(locale, `Found ${inv.length} hidden char(s)`, `检测到 ${inv.length} 个零宽 / 隐藏字符`, `${inv.length} 個の不可視文字を検出`),
            summary: loc(locale, 'Copy cleaned text directly or inspect code points.', '可一键复制干净文本，或逐字符定位排查。', 'ワンクリックで除去済みテキストをコピー可能。'),
            statusBadge: { label: loc(locale, 'CLEANABLE', '可一键清洗', '除去可能'), tone: 'warn' },
            fields: [{ label: loc(locale, 'Cleaned Preview', '清洗后预览', '除去後プレビュー'), value: cleaned.trim().slice(0, 140), tone: 'good' }],
            primaryCopyLabel: loc(locale, 'Copy Clean Text', '复制干净文本', '除去済みコピー'),
            primaryCopyValue: cleaned,
            actions: [act('invisible-char-inspector', locale, 'Inspect Hidden Chars', '隐藏字符排查', '不可視文字検査', raw)],
          }
        }
      }

      const moji = trimmed.match(MOJIBAKE_RE)
      if (moji && (moji.length >= 2 || /锟斤拷|烫烫烫/.test(trimmed))) {
        return {
          kind: 'mojibake',
          badge: loc(locale, 'MOJIBAKE', '疑似乱码', '文字化け検出'),
          title: loc(locale, 'Garbled encoding detected', '检测到常见编码乱码特征', '文字化けパターンを検出'),
          summary: trimmed.slice(0, 72),
          statusBadge: { label: loc(locale, 'FIXABLE', '尝试还原', '修復候補'), tone: 'warn' },
          fields: [{ label: loc(locale, 'Hits', '异常片段', '異常箇所'), value: `${moji.length}`, tone: 'warn' }],
          primaryCopyLabel: loc(locale, 'Copy Original', '复制原文', '原文をコピー'),
          primaryCopyValue: trimmed,
          actions: [act('charset-mojibake-fixer', locale, 'Fix Mojibake', '乱码编码修复', '文字化け修復', trimmed)],
        }
      }

      return null
    },
  },

  // 4. Subtitles (SRT/VTT), LRC Lyrics, or Timestamped Transcripts (paste only)
  {
    id: 'transcript-subtitle',
    priority: 18,
    modes: ['paste'],
    quickCheck: (s) => s.length >= 20 && s.length <= MAX_SCAN && s.includes('\n') && s.includes(':'),
    detect: ({ trimmed, locale }) => {
      const lines = trimmed.split(/\r?\n/)
      const isSrtVtt = SRT_ARROW_RE.test(trimmed)
      const isLrc = !isSrtVtt && lines.filter((l) => LRC_LINE_RE.test(l.trim())).length >= 2
      const isTs = !isSrtVtt && !isLrc && lines.filter((l) => TRANSCRIPT_TS_RE.test(l.trim())).length >= 3
      if (!isSrtVtt && !isLrc && !isTs) return null

      const cleanLines = isSrtVtt
        ? lines
            .map((l) => l.trim())
            .filter((l) => l && l !== 'WEBVTT' && !/^\d+$/.test(l) && !SRT_ARROW_RE.test(l))
            .map((l) => l.replace(/<[^>]+>/g, '').trim())
            .filter(Boolean)
        : isLrc
          ? lines
              .map((l) => l.replace(/\[\d{1,3}:\d{2}(?:[.:]\d{1,3})?\]/g, '').trim())
              .filter((l) => l && !/^\[[a-z]{2,8}:.*\]$/i.test(l))
          : lines.map((l) => l.trim().replace(TRANSCRIPT_TS_RE, '')).filter(Boolean)

      const plainText = cleanLines.join('\n')
      if (!plainText) return null

      const badge = isLrc
        ? 'LRC'
        : isSrtVtt
          ? trimmed.startsWith('WEBVTT') ? 'VTT' : 'SRT'
          : loc(locale, 'TRANSCRIPT', '带时间戳文稿', '文字起こし')

      const actions: OmniToolAction[] = isLrc
        ? [
            act('lrc-lyrics-sync-editor', locale, 'LRC Editor', 'LRC 歌词编辑', 'LRC 編集', trimmed),
            act('transcript-cleaner', locale, 'Clean Text', '提取纯文本', '本文抽出', trimmed),
          ]
        : isSrtVtt
          ? [
              act('subtitle-converter-sync', locale, 'Subtitle Sync', '字幕格式与调轴', '字幕変換・調整', trimmed),
              act('transcript-cleaner', locale, 'Extract Text', '提取纯文本', '本文抽出', trimmed),
            ]
          : [
              act('transcript-cleaner', locale, 'Clean Transcript', '会议/字幕清洗', '議事録整形', trimmed),
              act('word-frequency-readability', locale, 'Word Count', '字数统计', '文字数カウント', plainText),
            ]

      return {
        kind: 'transcript-subtitle',
        badge,
        title: loc(locale, `${cleanLines.length} lines extracted`, `已提取 ${cleanLines.length} 行纯文本（去时间戳）`, `${cleanLines.length} 行の本文を抽出`),
        summary: cleanLines[0].slice(0, 72),
        fields: [
          { label: loc(locale, 'Lines', '有效行数', '有効行数'), value: `${cleanLines.length}`, tone: 'accent' },
          { label: loc(locale, 'Chars', '纯文本字数', '本文文字数'), value: `${plainText.length}` },
        ],
        previewCode: plainText.slice(0, 320),
        primaryCopyLabel: loc(locale, 'Copy Plain Text', '复制去时间戳纯文本', '本文のみコピー'),
        primaryCopyValue: plainText,
        actions,
      }
    },
  },

  // 5. Everyday Name / Option List (paste only, after structured-doc)
  {
    id: 'item-list',
    priority: 8,
    modes: ['paste'],
    quickCheck: (s) => s.length >= 6 && s.length <= 20_000 && s.includes('\n'),
    detect: ({ trimmed, locale }) => {
      const rawLines = trimmed.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
      if (rawLines.length < 3 || rawLines.length > 200) return null

      const items = rawLines.map((l) => l.replace(LIST_BULLET_RE, '').trim()).filter(Boolean)
      if (items.length < 3) return null

      let totalLen = 0
      let codeLike = 0
      for (const item of items) {
        if (item.length > 80) return null
        totalLen += item.length
        if (/[{};=<>]/.test(item)) codeLike++
      }
      if (totalLen / items.length > 36 || codeLike > items.length * 0.25) return null

      const unique = Array.from(new Set(items))
      const dupes = items.length - unique.length
      const cleanList = unique.join('\n')

      return {
        kind: 'item-list',
        badge: loc(locale, 'LIST', '名单 / 清单', 'リスト'),
        title: loc(
          locale,
          `${items.length} items${dupes > 0 ? ` (${dupes} dup)` : ''}`,
          `${items.length} 个条目${dupes > 0 ? `（含 ${dupes} 项重复）` : ''}`,
          `${items.length} 件の項目${dupes > 0 ? `（重複 ${dupes} 件）` : ''}`,
        ),
        summary: items.slice(0, 4).join(' · ') + (items.length > 4 ? ' …' : ''),
        fields: [
          { label: loc(locale, 'Total / Unique', '总数 / 去重后', '総数 / 重複除去後'), value: `${items.length} / ${unique.length}`, tone: 'accent' },
        ],
        primaryCopyLabel: dupes > 0
          ? loc(locale, 'Copy Deduplicated', '复制去重清单', '重複除去コピー')
          : loc(locale, 'Copy Clean List', '复制整理清单', 'リストをコピー'),
        primaryCopyValue: cleanList,
        actions: [
          act('spin-wheel', locale, 'Spin Wheel', '大转盘抽选', 'ルーレット', cleanList),
          act('random-picker', locale, 'Random Picker', '名单抽签', 'ランダム抽選', cleanList),
          act('team-shuffler', locale, 'Team Shuffler', '随机分组', 'チーム分け', cleanList),
          act('text-line-tools', locale, 'Sort & Dedupe', '行排序去重', '行ソート・重複除去', trimmed),
        ],
      }
    },
  },

  // 6. General Prose / Article Fallback (paste only, lowest priority)
  {
    id: 'plain-text-summary',
    priority: 4,
    modes: ['paste'],
    quickCheck: (s) => s.length >= 24 && s.length <= MAX_SCAN,
    detect: ({ trimmed, locale }) => {
      const sample = trimmed.slice(0, 8000)
      const cjk = (sample.match(/[\u4E00-\u9FFF]/g) ?? []).length
      const kana = (sample.match(/[\u3040-\u30FF]/g) ?? []).length
      const latin = (sample.match(/[A-Za-z]/g) ?? []).length
      const letters = cjk + kana + latin
      if (letters < 10) return null

      const badge =
        kana >= 3 && kana / letters >= 0.08
          ? loc(locale, 'Japanese', '日语文本', '日本語テキスト')
          : cjk > 0 && latin / letters >= 0.18 && cjk / letters >= 0.12
            ? loc(locale, 'CJK + English', '中英混排', '日中英混在')
            : cjk / letters >= 0.3
              ? loc(locale, 'Chinese', '中文文本', '中国語テキスト')
              : loc(locale, 'English / Latin', '英文文本', '英語テキスト')

      const fullCjk = (trimmed.match(/[\u4E00-\u9FFF\u3040-\u30FF]/g) ?? []).length
      const latinWords = (trimmed.match(/[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g) ?? []).length
      const wordUnits = fullCjk + latinWords
      const nonSpace = trimmed.replace(/\s+/g, '').length
      const readMin = Math.max(1, Math.round(wordUnits / 300))
      const estTokens = Math.max(1, Math.ceil(fullCjk * 0.7 + Math.max(0, trimmed.length - fullCjk) / 4))

      const actions: OmniToolAction[] = [
        act('word-frequency-readability', locale, 'Word Count', '字数与可读性', '文字数・可読性', trimmed),
        kana >= 3
          ? act('japanese-kana-romaji', locale, 'Kana / Romaji', '假名 / 罗马音', 'かな・ローマ字', trimmed)
          : act('smart-typography-fixer', locale, 'Fix Typography', '排版标点规范', '表記・記号整形', trimmed),
      ]
      if (CONTACT_RE.test(trimmed)) {
        actions.push(act('email-phone-url-extractor', locale, 'Extract Contacts', '提取邮箱/手机/链接', '連絡先・URL抽出', trimmed))
      }
      actions.push(act('llm-token-counter', locale, 'Token Counter', 'Token 估算', 'トークン計算', trimmed))

      return {
        kind: 'plain-text-summary',
        badge,
        title: loc(locale, `${wordUnits.toLocaleString()} words · ~${readMin} min read`, `${wordUnits.toLocaleString()} 字词 · 阅读约 ${readMin} 分钟`, `${wordUnits.toLocaleString()} 語/文字 · 読了約 ${readMin} 分`),
        summary: trimmed.replace(/\s+/g, ' ').slice(0, 72),
        fields: [
          { label: loc(locale, 'Chars', '非空字符', '文字数'), value: nonSpace.toLocaleString(), tone: 'accent' },
          { label: loc(locale, 'Est. Tokens', '估算 Token', '推定トークン'), value: `~${estTokens.toLocaleString()}` },
        ],
        primaryCopyLabel: loc(locale, 'Copy Text', '复制文本', 'テキストをコピー'),
        primaryCopyValue: trimmed,
        actions: actions.slice(0, 4),
      }
    },
  },
]

export function registerEverydayTextDetectors(): void {
  for (const detector of EVERYDAY_TEXT_DETECTORS) {
    registerTextDetector(detector)
  }
}
