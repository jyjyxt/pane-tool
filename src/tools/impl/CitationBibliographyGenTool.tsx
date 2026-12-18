import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Check,
  Copy,
  Download,
  FileCode2,
  FileText,
  Globe,
  GraduationCap,
  Import,
  ListPlus,
  Plus,
  RotateCcw,
  ScrollText,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  CopyButton,
  StatTile,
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

type SourceType = 'journal' | 'book' | 'conference' | 'website' | 'thesis'
type ThesisLevel = 'phd' | 'masters'
type CitationFormatId =
  | 'gbt7714'
  | 'apa'
  | 'mla'
  | 'chicago'
  | 'ieee'
  | 'bibtex'
  | 'ris'
type OutputFilter = 'all' | 'academic' | 'machine'
type SortMode = 'insertion' | 'author-asc' | 'year-desc' | 'year-asc'

interface AuthorEntry {
  id: string
  firstName: string
  lastName: string
}

interface CitationRecord {
  id: string
  sourceType: SourceType
  thesisLevel: ThesisLevel
  title: string
  authors: AuthorEntry[]
  year: string
  journal: string
  conference: string
  publisher: string
  siteName: string
  volume: string
  issue: string
  pages: string
  edition: string
  location: string
  doi: string
  url: string
  accessDate: string
  citationKey: string
  createdAt: number
}

interface FormattedPart {
  text: string
  italic?: boolean
}

interface RenderedCitation {
  parts: FormattedPart[]
  plain: string
  html: string
  markdown: string
  inText?: {
    parenthetical: string
    narrative?: string
  }
}

const STORAGE_KEY = 'panetool.citation-bibliography-gen.v1'
const CJK_REGEX = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af]/
const STOP_WORDS = new Set([
  'a',
  'an',
  'the',
  'of',
  'in',
  'on',
  'for',
  'to',
  'and',
  'or',
  'with',
  'by',
  'from',
  'at',
  'as',
  'is',
  'are',
  'via',
  'using',
  'towards',
  'toward',
])

const MONTHS_SHORT = [
  'Jan.',
  'Feb.',
  'Mar.',
  'Apr.',
  'May',
  'June',
  'July',
  'Aug.',
  'Sept.',
  'Oct.',
  'Nov.',
  'Dec.',
]

const MONTHS_FULL = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]

function uid(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}_${Date.now().toString(36)}`
}

function isCjk(text: string): boolean {
  return CJK_REGEX.test(text)
}

function isAuthorCjk(author: AuthorEntry): boolean {
  return isCjk(author.firstName) || isCjk(author.lastName)
}

function isAuthorValid(author: AuthorEntry): boolean {
  return Boolean(author.firstName.trim() || author.lastName.trim())
}

function isCorporateAuthor(author: AuthorEntry): boolean {
  const first = author.firstName.trim()
  const last = author.lastName.trim()
  return Boolean(last && !first && !isCjk(last))
}

function getCjkFullName(author: AuthorEntry): string {
  return `${author.lastName.trim()}${author.firstName.trim()}`
}

function getInitials(firstName: string, withPeriods: boolean): string {
  const tokens = firstName
    .trim()
    .split(/[\s-]+/)
    .filter(Boolean)
  const initials = tokens.map((token) => {
    const clean = token.replace(/\.+$/, '')
    const ch = clean.charAt(0).toUpperCase()
    return withPeriods ? `${ch}.` : ch
  })
  return initials.join(' ')
}

function stripEndPeriod(text: string): string {
  return text.trim().replace(/\.+$/, '')
}

function cleanDoi(raw: string): string {
  return raw
    .trim()
    .replace(/^https?:\/\/(dx\.)?doi\.org\//i, '')
    .replace(/^doi:\s*/i, '')
    .trim()
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function escapeBibtex(text: string): string {
  return text
    .replace(/\\/g, '\\textbackslash ')
    .replace(/&/g, '\\&')
    .replace(/%/g, '\\%')
    .replace(/#/g, '\\#')
    .replace(/_/g, '\\_')
}

function buildRendered(
  parts: FormattedPart[],
  inText?: { parenthetical: string; narrative?: string },
): RenderedCitation {
  const filtered = parts.filter((p) => p.text.length > 0)
  const plain = filtered.map((p) => p.text).join('')
  const html = filtered
    .map((p) => (p.italic ? `<em>${escapeHtml(p.text)}</em>` : escapeHtml(p.text)))
    .join('')
  const markdown = filtered
    .map((p) => (p.italic ? `*${p.text}*` : p.text))
    .join('')
  return { parts: filtered, plain, html, markdown, inText }
}

function parseIsoDate(iso: string): { year: number; month: number; day: number } | null {
  const match = iso.trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/)
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  if (month < 1 || month > 12 || day < 1 || day > 31) return null
  return { year, month, day }
}

function formatDateLong(iso: string): string {
  const d = parseIsoDate(iso)
  if (!d) return iso.trim()
  return `${MONTHS_FULL[d.month - 1]} ${d.day}, ${d.year}`
}

function formatDateMla(iso: string): string {
  const d = parseIsoDate(iso)
  if (!d) return iso.trim()
  return `${d.day} ${MONTHS_SHORT[d.month - 1]} ${d.year}`
}

function formatDateIeee(iso: string): string {
  const d = parseIsoDate(iso)
  if (!d) return iso.trim()
  return `${MONTHS_SHORT[d.month - 1]} ${d.day}, ${d.year}`
}

function formatEditionApa(edition: string): string {
  const e = edition.trim()
  if (!e) return ''
  if (/ed\.?$/i.test(e) || /版/.test(e)) return e
  if (/^\d+$/.test(e)) {
    const n = Number(e)
    const suffix =
      n % 100 >= 11 && n % 100 <= 13
        ? 'th'
        : n % 10 === 1
          ? 'st'
          : n % 10 === 2
            ? 'nd'
            : n % 10 === 3
              ? 'rd'
              : 'th'
    return `${n}${suffix} ed.`
  }
  return `${e} ed.`
}

function generateCitationKey(record: CitationRecord): string {
  const custom = record.citationKey.trim().replace(/[^A-Za-z0-9_:-]/g, '')
  if (custom) return custom

  const validAuthors = record.authors.filter(isAuthorValid)
  let authorSlug = 'ref'
  if (validAuthors.length > 0) {
    const first = validAuthors[0]
    const rawSurname = first.lastName.trim() || first.firstName.trim()
    const asciiSurname = rawSurname
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '')
    if (asciiSurname) {
      authorSlug = asciiSurname.slice(0, 14)
    } else if (isCjk(rawSurname)) {
      authorSlug = 'cjk'
    }
  }

  const yearDigits = record.year.trim().match(/\d{4}/)?.[0] ?? 'nd'

  const titleWords = record.title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w))

  const keyword = titleWords[0] ? titleWords[0].slice(0, 14) : record.sourceType
  return `${authorSlug}${yearDigits}${keyword}`
}

function getRecordSortAuthor(record: CitationRecord): string {
  const valid = record.authors.filter(isAuthorValid)
  if (valid.length === 0) return record.title.trim().toLowerCase()
  const first = valid[0]
  if (isAuthorCjk(first)) return getCjkFullName(first)
  return `${first.lastName} ${first.firstName}`.trim().toLowerCase()
}

function getSourceMarker(sourceType: SourceType): string {
  switch (sourceType) {
    case 'journal':
      return '[J]'
    case 'book':
      return '[M]'
    case 'conference':
      return '[C]'
    case 'website':
      return '[EB/OL]'
    case 'thesis':
      return '[D]'
  }
}

function getBibtexType(record: CitationRecord): string {
  switch (record.sourceType) {
    case 'journal':
      return '@article'
    case 'book':
      return '@book'
    case 'conference':
      return '@inproceedings'
    case 'website':
      return '@misc'
    case 'thesis':
      return record.thesisLevel === 'masters' ? '@mastersthesis' : '@phdthesis'
  }
}

// ============================================================================
// 1. GB/T 7714-2015 Formatter
// ============================================================================
function formatGbt7714Author(author: AuthorEntry): string {
  if (isAuthorCjk(author)) return getCjkFullName(author)
  if (isCorporateAuthor(author)) return author.lastName.trim()
  const last = author.lastName.trim().toUpperCase()
  const initials = getInitials(author.firstName, false)
  if (last && initials) return `${last} ${initials}`
  return last || author.firstName.trim().toUpperCase()
}

function formatGbt7714(record: CitationRecord, indexPrefix?: number): RenderedCitation {
  const validAuthors = record.authors.filter(isAuthorValid)
  const recordIsCjk =
    validAuthors.some(isAuthorCjk) || (validAuthors.length === 0 && isCjk(record.title))

  let authorsStr = ''
  if (validAuthors.length > 0) {
    const shown = validAuthors.slice(0, 3).map(formatGbt7714Author)
    if (validAuthors.length > 3) {
      authorsStr = `${shown.join(', ')}, ${recordIsCjk ? '等' : 'et al'}`
    } else {
      authorsStr = shown.join(', ')
    }
  }

  const title = stripEndPeriod(record.title) || 'Untitled'
  const marker = getSourceMarker(record.sourceType)
  const year = record.year.trim()
  const vol = record.volume.trim()
  const issue = record.issue.trim()
  const pages = record.pages.trim()
  const doi = cleanDoi(record.doi)
  const url = record.url.trim()
  const location = record.location.trim()
  const publisher = record.publisher.trim()
  const edition = record.edition.trim()
  const accessDate = record.accessDate.trim()

  const segments: string[] = []
  const prefix = typeof indexPrefix === 'number' ? `[${indexPrefix}] ` : ''
  const head = authorsStr ? `${prefix}${authorsStr}. ${title}${marker}` : `${prefix}${title}${marker}`

  if (record.sourceType === 'journal') {
    const journal = stripEndPeriod(record.journal)
    let pubPart = journal ? `${journal}` : ''
    if (year) {
      pubPart += pubPart ? `, ${year}` : year
    }
    if (vol && issue) {
      pubPart += `, ${vol}(${issue})`
    } else if (vol) {
      pubPart += `, ${vol}`
    } else if (issue) {
      pubPart += `(${issue})`
    }
    if (pages) {
      pubPart += `: ${pages}`
    }
    segments.push(`${head}.`)
    if (pubPart) segments.push(`${pubPart}.`)
    if (doi) segments.push(`DOI: ${doi}.`)
    else if (url) segments.push(`${url}.`)
  } else if (record.sourceType === 'book') {
    segments.push(`${head}.`)
    if (edition) {
      segments.push(`${stripEndPeriod(edition)}.`)
    }
    let pub = ''
    if (location && publisher) pub = `${location}: ${publisher}`
    else pub = publisher || location
    if (year) pub += pub ? `, ${year}` : year
    if (pages) pub += `: ${pages}`
    if (pub) segments.push(`${pub}.`)
    if (doi) segments.push(`DOI: ${doi}.`)
  } else if (record.sourceType === 'conference') {
    const conf = stripEndPeriod(record.conference)
    let main = conf ? `${head}//${conf}.` : `${head}.`
    segments.push(main)
    let pub = ''
    if (location && publisher) pub = `${location}: ${publisher}`
    else pub = publisher || location
    if (year) pub += pub ? `, ${year}` : year
    if (pages) pub += `: ${pages}`
    if (pub) segments.push(`${pub}.`)
    if (doi) segments.push(`DOI: ${doi}.`)
  } else if (record.sourceType === 'website') {
    segments.push(`${head}.`)
    const site = stripEndPeriod(record.siteName)
    let dateChunk = ''
    if (site && year) dateChunk = `${site}, ${year}`
    else dateChunk = site || year
    if (accessDate) {
      dateChunk += `[${accessDate}]`
    }
    if (dateChunk) segments.push(`${dateChunk}.`)
    if (url) segments.push(`${url}.`)
  } else {
    // thesis
    segments.push(`${head}.`)
    let pub = ''
    if (location && publisher) pub = `${location}: ${publisher}`
    else pub = publisher || location
    if (year) pub += pub ? `, ${year}` : year
    if (pub) segments.push(`${pub}.`)
  }

  return buildRendered([{ text: segments.join(' ') }])
}

// ============================================================================
// 2. APA 7th Edition Formatter
// ============================================================================
function formatApaAuthor(author: AuthorEntry): string {
  if (isAuthorCjk(author)) return getCjkFullName(author)
  if (isCorporateAuthor(author)) return author.lastName.trim()
  const last = author.lastName.trim()
  const initials = getInitials(author.firstName, true)
  if (last && initials) return `${last}, ${initials}`
  return last || author.firstName.trim()
}

function getSurnameForInText(author: AuthorEntry): string {
  if (isAuthorCjk(author)) return getCjkFullName(author)
  return author.lastName.trim() || author.firstName.trim()
}

function formatApa(record: CitationRecord): RenderedCitation {
  const validAuthors = record.authors.filter(isAuthorValid)
  const allCjk = validAuthors.length > 0 && validAuthors.every(isAuthorCjk)
  const formattedAuthors = validAuthors.map(formatApaAuthor)

  let authorsStr = ''
  if (formattedAuthors.length === 1) {
    authorsStr = formattedAuthors[0]
  } else if (formattedAuthors.length === 2) {
    authorsStr = `${formattedAuthors[0]}, & ${formattedAuthors[1]}`
  } else if (formattedAuthors.length > 2 && formattedAuthors.length <= 20) {
    authorsStr = `${formattedAuthors.slice(0, -1).join(', ')}, & ${formattedAuthors[formattedAuthors.length - 1]}`
  } else if (formattedAuthors.length > 20) {
    authorsStr = `${formattedAuthors.slice(0, 19).join(', ')}, ... ${formattedAuthors[formattedAuthors.length - 1]}`
  }

  const yearText = record.year.trim() || 'n.d.'
  const title = stripEndPeriod(record.title) || 'Untitled'
  const doi = cleanDoi(record.doi)
  const url = record.url.trim()
  const doiOrUrl = doi ? `https://doi.org/${doi}` : url
  const parts: FormattedPart[] = []

  if (authorsStr) {
    parts.push({ text: `${authorsStr} (${yearText}). ` })
  } else {
    parts.push({ text: '' })
  }

  if (record.sourceType === 'journal') {
    if (!authorsStr) {
      parts.push({ text: `${title}. (${yearText}). ` })
    } else {
      parts.push({ text: `${title}. ` })
    }
    const journal = stripEndPeriod(record.journal)
    if (journal) {
      parts.push({ text: journal, italic: true })
    }
    const vol = record.volume.trim()
    const issue = record.issue.trim()
    const pages = record.pages.trim()
    if (vol) {
      parts.push({ text: journal ? ', ' : '' })
      parts.push({ text: vol, italic: true })
      if (issue) parts.push({ text: `(${issue})` })
    } else if (issue) {
      parts.push({ text: journal ? `, (${issue})` : `(${issue})` })
    }
    if (pages) {
      parts.push({ text: `, ${pages}` })
    }
    if (journal || vol || issue || pages) {
      parts.push({ text: '.' })
    }
    if (doiOrUrl) parts.push({ text: ` ${doiOrUrl}` })
  } else if (record.sourceType === 'book') {
    const ed = formatEditionApa(record.edition)
    if (!authorsStr) {
      parts.push({ text: title, italic: true })
      if (ed) parts.push({ text: ` (${ed})` })
      parts.push({ text: `. (${yearText}).` })
    } else {
      parts.push({ text: title, italic: true })
      if (ed) parts.push({ text: ` (${ed})` })
      parts.push({ text: '.' })
    }
    if (record.publisher.trim()) {
      parts.push({ text: ` ${stripEndPeriod(record.publisher)}.` })
    }
    if (doiOrUrl) parts.push({ text: ` ${doiOrUrl}` })
  } else if (record.sourceType === 'conference') {
    if (!authorsStr) {
      parts.push({ text: `${title}. (${yearText}). ` })
    } else {
      parts.push({ text: `${title}. ` })
    }
    const conf = stripEndPeriod(record.conference)
    const pages = record.pages.trim()
    if (conf) {
      parts.push({ text: 'In ' })
      parts.push({ text: conf, italic: true })
      if (pages) parts.push({ text: ` (pp. ${pages})` })
      parts.push({ text: '.' })
    } else if (pages) {
      parts.push({ text: `(pp. ${pages}).` })
    }
    if (record.publisher.trim()) {
      parts.push({ text: ` ${stripEndPeriod(record.publisher)}.` })
    }
    if (doiOrUrl) parts.push({ text: ` ${doiOrUrl}` })
  } else if (record.sourceType === 'website') {
    if (!authorsStr) {
      parts.push({ text: title, italic: true })
      parts.push({ text: `. (${yearText}).` })
    } else {
      parts.push({ text: title, italic: true })
      parts.push({ text: '.' })
    }
    const site = stripEndPeriod(record.siteName)
    if (site && site.toLowerCase() !== authorsStr.toLowerCase()) {
      parts.push({ text: ` ${site}.` })
    }
    if (record.accessDate.trim() && url) {
      parts.push({ text: ` Retrieved ${formatDateLong(record.accessDate)}, from ${url}` })
    } else if (url) {
      parts.push({ text: ` ${url}` })
    }
  } else {
    // thesis
    const degreeLabel =
      record.thesisLevel === 'masters' ? "Master's thesis" : 'Doctoral dissertation'
    const inst = stripEndPeriod(record.publisher)
    if (!authorsStr) {
      parts.push({ text: title, italic: true })
      parts.push({ text: ` [${inst ? `${degreeLabel}, ${inst}` : degreeLabel}]. (${yearText}).` })
    } else {
      parts.push({ text: title, italic: true })
      parts.push({ text: ` [${inst ? `${degreeLabel}, ${inst}` : degreeLabel}].` })
    }
    if (doiOrUrl) parts.push({ text: ` ${doiOrUrl}` })
  }

  // APA 7th In-Text Citations
  let parenthetical = ''
  let narrative = ''
  if (validAuthors.length === 0) {
    const shortTitle = title.length > 28 ? `${title.slice(0, 28)}…` : title
    parenthetical = `("${shortTitle}," ${yearText})`
    narrative = `"${shortTitle}" (${yearText})`
  } else if (validAuthors.length === 1) {
    const s1 = getSurnameForInText(validAuthors[0])
    parenthetical = `(${s1}, ${yearText})`
    narrative = `${s1} (${yearText})`
  } else if (validAuthors.length === 2) {
    const s1 = getSurnameForInText(validAuthors[0])
    const s2 = getSurnameForInText(validAuthors[1])
    parenthetical = `(${s1} & ${s2}, ${yearText})`
    narrative = allCjk ? `${s1}与${s2} (${yearText})` : `${s1} and ${s2} (${yearText})`
  } else {
    const s1 = getSurnameForInText(validAuthors[0])
    parenthetical = allCjk ? `(${s1}等, ${yearText})` : `(${s1} et al., ${yearText})`
    narrative = allCjk ? `${s1}等 (${yearText})` : `${s1} et al. (${yearText})`
  }

  return buildRendered(parts, { parenthetical, narrative })
}

// ============================================================================
// 3. MLA 9th Edition Formatter
// ============================================================================
function formatWesternInverted(author: AuthorEntry): string {
  if (isAuthorCjk(author)) return getCjkFullName(author)
  if (isCorporateAuthor(author)) return author.lastName.trim()
  const last = author.lastName.trim()
  const first = author.firstName.trim()
  if (last && first) return `${last}, ${first}`
  return last || first
}

function formatWesternNatural(author: AuthorEntry): string {
  if (isAuthorCjk(author)) return getCjkFullName(author)
  if (isCorporateAuthor(author)) return author.lastName.trim()
  return `${author.firstName.trim()} ${author.lastName.trim()}`.trim()
}

function formatMla(record: CitationRecord): RenderedCitation {
  const validAuthors = record.authors.filter(isAuthorValid)
  let authorsStr = ''
  if (validAuthors.length === 1) {
    authorsStr = formatWesternInverted(validAuthors[0])
  } else if (validAuthors.length === 2) {
    authorsStr = `${formatWesternInverted(validAuthors[0])}, and ${formatWesternNatural(validAuthors[1])}`
  } else if (validAuthors.length >= 3) {
    authorsStr = `${formatWesternInverted(validAuthors[0])}, et al`
  }

  const title = stripEndPeriod(record.title) || 'Untitled'
  const year = record.year.trim()
  const vol = record.volume.trim()
  const issue = record.issue.trim()
  const pages = record.pages.trim()
  const doi = cleanDoi(record.doi)
  const url = record.url.trim()
  const publisher = stripEndPeriod(record.publisher)
  const parts: FormattedPart[] = []

  if (authorsStr) {
    parts.push({ text: `${stripEndPeriod(authorsStr)}. ` })
  }

  if (record.sourceType === 'journal') {
    parts.push({ text: `"${title}." ` })
    const journal = stripEndPeriod(record.journal)
    if (journal) parts.push({ text: journal, italic: true })
    const tail: string[] = []
    if (vol) tail.push(`vol. ${vol}`)
    if (issue) tail.push(`no. ${issue}`)
    if (year) tail.push(year)
    if (pages) tail.push(`pp. ${pages}`)
    if (tail.length > 0) {
      parts.push({ text: `${journal ? ', ' : ''}${tail.join(', ')}.` })
    } else if (journal) {
      parts.push({ text: '.' })
    }
    if (doi) parts.push({ text: ` https://doi.org/${doi}.` })
    else if (url) parts.push({ text: ` ${url}.` })
  } else if (record.sourceType === 'book') {
    parts.push({ text: title, italic: true })
    parts.push({ text: '.' })
    const tail: string[] = []
    if (record.edition.trim()) tail.push(formatEditionApa(record.edition))
    if (publisher) tail.push(publisher)
    if (year) tail.push(year)
    if (tail.length > 0) parts.push({ text: ` ${tail.join(', ')}.` })
  } else if (record.sourceType === 'conference') {
    parts.push({ text: `"${title}." ` })
    const conf = stripEndPeriod(record.conference)
    if (conf) parts.push({ text: conf, italic: true })
    const tail: string[] = []
    if (publisher) tail.push(publisher)
    if (year) tail.push(year)
    if (pages) tail.push(`pp. ${pages}`)
    if (tail.length > 0) {
      parts.push({ text: `${conf ? ', ' : ''}${tail.join(', ')}.` })
    } else if (conf) {
      parts.push({ text: '.' })
    }
    if (doi) parts.push({ text: ` https://doi.org/${doi}.` })
    else if (url) parts.push({ text: ` ${url}.` })
  } else if (record.sourceType === 'website') {
    parts.push({ text: `"${title}." ` })
    const site = stripEndPeriod(record.siteName)
    if (site) parts.push({ text: site, italic: true })
    const tail: string[] = []
    if (year) tail.push(year)
    if (url) tail.push(url)
    if (tail.length > 0) {
      parts.push({ text: `${site ? ', ' : ''}${tail.join(', ')}.` })
    } else if (site) {
      parts.push({ text: '.' })
    }
    if (record.accessDate.trim()) {
      parts.push({ text: ` Accessed ${formatDateMla(record.accessDate)}.` })
    }
  } else {
    // thesis
    parts.push({ text: title, italic: true })
    parts.push({ text: '.' })
    if (year) parts.push({ text: ` ${year}.` })
    const degree = record.thesisLevel === 'masters' ? "Master's thesis" : 'PhD dissertation'
    if (publisher) parts.push({ text: ` ${publisher}, ${degree}.` })
    else parts.push({ text: ` ${degree}.` })
  }

  // MLA 9th In-Text
  const pageSuffix = pages ? ` ${pages}` : ''
  let parenthetical = ''
  if (validAuthors.length === 0) {
    const shortTitle = title.length > 24 ? `${title.slice(0, 24)}…` : title
    parenthetical = `("${shortTitle}"${pageSuffix})`
  } else if (validAuthors.length === 1) {
    parenthetical = `(${getSurnameForInText(validAuthors[0])}${pageSuffix})`
  } else if (validAuthors.length === 2) {
    parenthetical = `(${getSurnameForInText(validAuthors[0])} and ${getSurnameForInText(validAuthors[1])}${pageSuffix})`
  } else {
    parenthetical = `(${getSurnameForInText(validAuthors[0])} et al.${pageSuffix})`
  }

  return buildRendered(parts, { parenthetical })
}

// ============================================================================
// 4. Chicago 17th (Author-Date) Formatter
// ============================================================================
function formatChicago(record: CitationRecord): RenderedCitation {
  const validAuthors = record.authors.filter(isAuthorValid)
  let authorsStr = ''
  if (validAuthors.length === 1) {
    authorsStr = formatWesternInverted(validAuthors[0])
  } else if (validAuthors.length === 2) {
    authorsStr = `${formatWesternInverted(validAuthors[0])}, and ${formatWesternNatural(validAuthors[1])}`
  } else if (validAuthors.length >= 3 && validAuthors.length <= 10) {
    const first = formatWesternInverted(validAuthors[0])
    const middle = validAuthors.slice(1, -1).map(formatWesternNatural)
    const last = formatWesternNatural(validAuthors[validAuthors.length - 1])
    authorsStr = `${[first, ...middle].join(', ')}, and ${last}`
  } else if (validAuthors.length > 10) {
    const first = formatWesternInverted(validAuthors[0])
    const rest = validAuthors.slice(1, 7).map(formatWesternNatural)
    authorsStr = `${[first, ...rest].join(', ')}, et al`
  }

  const year = record.year.trim() || 'n.d.'
  const title = stripEndPeriod(record.title) || 'Untitled'
  const doi = cleanDoi(record.doi)
  const url = record.url.trim()
  const publisher = stripEndPeriod(record.publisher)
  const location = stripEndPeriod(record.location)
  const vol = record.volume.trim()
  const issue = record.issue.trim()
  const pages = record.pages.trim()
  const parts: FormattedPart[] = []

  if (authorsStr) {
    parts.push({ text: `${stripEndPeriod(authorsStr)}. ${year}. ` })
  } else {
    parts.push({ text: `${year}. ` })
  }

  if (record.sourceType === 'journal') {
    parts.push({ text: `"${title}." ` })
    const journal = stripEndPeriod(record.journal)
    if (journal) parts.push({ text: journal, italic: true })
    let ref = ''
    if (vol) ref += ` ${vol}`
    if (issue) ref += ` (${issue})`
    if (pages) ref += `: ${pages}`
    if (ref || journal) parts.push({ text: `${ref}.` })
    if (doi) parts.push({ text: ` https://doi.org/${doi}.` })
    else if (url) parts.push({ text: ` ${url}.` })
  } else if (record.sourceType === 'book') {
    parts.push({ text: title, italic: true })
    parts.push({ text: '.' })
    if (record.edition.trim()) {
      parts.push({ text: ` ${stripEndPeriod(formatEditionApa(record.edition))}.` })
    }
    const pub = location && publisher ? `${location}: ${publisher}` : publisher || location
    if (pub) parts.push({ text: ` ${pub}.` })
    if (doi) parts.push({ text: ` https://doi.org/${doi}.` })
  } else if (record.sourceType === 'conference') {
    parts.push({ text: `"${title}." ` })
    const conf = stripEndPeriod(record.conference)
    if (conf) {
      parts.push({ text: 'In ' })
      parts.push({ text: conf, italic: true })
      if (pages) parts.push({ text: `, ${pages}` })
      parts.push({ text: '.' })
    } else if (pages) {
      parts.push({ text: `${pages}.` })
    }
    const pub = location && publisher ? `${location}: ${publisher}` : publisher || location
    if (pub) parts.push({ text: ` ${pub}.` })
    if (doi) parts.push({ text: ` https://doi.org/${doi}.` })
  } else if (record.sourceType === 'website') {
    parts.push({ text: `"${title}."` })
    const site = stripEndPeriod(record.siteName)
    if (site) parts.push({ text: ` ${site}.` })
    if (record.accessDate.trim()) {
      parts.push({ text: ` Accessed ${formatDateLong(record.accessDate)}.` })
    }
    if (url) parts.push({ text: ` ${url}.` })
  } else {
    // thesis
    parts.push({ text: `"${title}."` })
    const degree = record.thesisLevel === 'masters' ? "Master's thesis" : 'PhD diss.'
    if (publisher) parts.push({ text: ` ${degree}, ${publisher}.` })
    else parts.push({ text: ` ${degree}.` })
  }

  let parenthetical = ''
  if (validAuthors.length === 0) {
    const shortTitle = title.length > 24 ? `${title.slice(0, 24)}…` : title
    parenthetical = `("${shortTitle}" ${year})`
  } else if (validAuthors.length === 1) {
    parenthetical = `(${getSurnameForInText(validAuthors[0])} ${year})`
  } else if (validAuthors.length === 2) {
    parenthetical = `(${getSurnameForInText(validAuthors[0])} and ${getSurnameForInText(validAuthors[1])} ${year})`
  } else {
    parenthetical = `(${getSurnameForInText(validAuthors[0])} et al. ${year})`
  }

  return buildRendered(parts, { parenthetical })
}

// ============================================================================
// 5. IEEE Formatter
// ============================================================================
function formatIeeeAuthor(author: AuthorEntry): string {
  if (isAuthorCjk(author)) return getCjkFullName(author)
  if (isCorporateAuthor(author)) return author.lastName.trim()
  const initials = getInitials(author.firstName, true)
  const last = author.lastName.trim()
  if (initials && last) return `${initials} ${last}`
  return last || author.firstName.trim()
}

function formatIeee(record: CitationRecord, indexNum = 1): RenderedCitation {
  const validAuthors = record.authors.filter(isAuthorValid)
  let authorsStr = ''
  if (validAuthors.length === 1) {
    authorsStr = formatIeeeAuthor(validAuthors[0])
  } else if (validAuthors.length === 2) {
    authorsStr = `${formatIeeeAuthor(validAuthors[0])} and ${formatIeeeAuthor(validAuthors[1])}`
  } else if (validAuthors.length >= 3 && validAuthors.length <= 6) {
    const formatted = validAuthors.map(formatIeeeAuthor)
    authorsStr = `${formatted.slice(0, -1).join(', ')}, and ${formatted[formatted.length - 1]}`
  } else if (validAuthors.length > 6) {
    authorsStr = `${formatIeeeAuthor(validAuthors[0])} et al.`
  }

  const title = stripEndPeriod(record.title) || 'Untitled'
  const year = record.year.trim()
  const vol = record.volume.trim()
  const issue = record.issue.trim()
  const pages = record.pages.trim()
  const doi = cleanDoi(record.doi)
  const url = record.url.trim()
  const location = stripEndPeriod(record.location)
  const publisher = stripEndPeriod(record.publisher)

  const parts: FormattedPart[] = [{ text: `[${indexNum}] ` }]
  if (authorsStr) {
    parts.push({ text: `${authorsStr}, ` })
  }

  if (record.sourceType === 'journal') {
    parts.push({ text: `"${title}," ` })
    const journal = stripEndPeriod(record.journal)
    if (journal) parts.push({ text: journal, italic: true })
    const tail: string[] = []
    if (vol) tail.push(`vol. ${vol}`)
    if (issue) tail.push(`no. ${issue}`)
    if (pages) tail.push(`pp. ${pages}`)
    if (year) tail.push(year)
    if (doi) tail.push(`doi: ${doi}`)
    if (tail.length > 0) {
      parts.push({ text: `${journal ? ', ' : ''}${tail.join(', ')}.` })
    } else if (journal) {
      parts.push({ text: '.' })
    }
  } else if (record.sourceType === 'book') {
    parts.push({ text: title, italic: true })
    if (record.edition.trim()) {
      parts.push({ text: `, ${formatEditionApa(record.edition)}` })
    }
    parts.push({ text: '.' })
    const pub = location && publisher ? `${location}: ${publisher}` : publisher || location
    const tail = [pub, year].filter(Boolean).join(', ')
    if (tail) parts.push({ text: ` ${tail}.` })
  } else if (record.sourceType === 'conference') {
    parts.push({ text: `"${title}," ` })
    const conf = stripEndPeriod(record.conference)
    if (conf) {
      parts.push({ text: 'in ' })
      parts.push({ text: conf, italic: true })
    }
    const tail: string[] = []
    if (location) tail.push(location)
    if (year) tail.push(year)
    if (pages) tail.push(`pp. ${pages}`)
    if (doi) tail.push(`doi: ${doi}`)
    if (tail.length > 0) {
      parts.push({ text: `${conf ? ', ' : ''}${tail.join(', ')}.` })
    } else if (conf) {
      parts.push({ text: '.' })
    }
  } else if (record.sourceType === 'website') {
    parts.push({ text: `"${title},"` })
    const meta = [stripEndPeriod(record.siteName), year].filter(Boolean).join(', ')
    if (meta) parts.push({ text: ` ${meta}.` })
    if (url) parts.push({ text: ` [Online]. Available: ${url}.` })
    if (record.accessDate.trim()) {
      parts.push({ text: ` [Accessed: ${formatDateIeee(record.accessDate)}].` })
    }
  } else {
    // thesis
    parts.push({ text: `"${title},"` })
    const degree = record.thesisLevel === 'masters' ? 'M.S. thesis' : 'Ph.D. dissertation'
    const tail = [degree, publisher, location, year].filter(Boolean).join(', ')
    if (tail) parts.push({ text: ` ${tail}.` })
  }

  return buildRendered(parts, { parenthetical: `[${indexNum}]` })
}

// ============================================================================
// 6. BibTeX (.bib) Formatter
// ============================================================================
function formatBibtexAuthor(author: AuthorEntry): string {
  if (isAuthorCjk(author)) return `{${getCjkFullName(author)}}`
  if (isCorporateAuthor(author)) return `{${escapeBibtex(author.lastName.trim())}}`
  const last = escapeBibtex(author.lastName.trim())
  const first = escapeBibtex(author.firstName.trim())
  if (last && first) return `${last}, ${first}`
  return last || first
}

function formatBibtex(record: CitationRecord): string {
  const entryType = getBibtexType(record)
  const key = generateCitationKey(record)
  const validAuthors = record.authors.filter(isAuthorValid)
  const fields: Array<[string, string]> = []

  if (validAuthors.length > 0) {
    fields.push(['author', validAuthors.map(formatBibtexAuthor).join(' and ')])
  }
  if (record.title.trim()) {
    fields.push(['title', `{${escapeBibtex(record.title.trim())}}`])
  }

  if (record.sourceType === 'journal' && record.journal.trim()) {
    fields.push(['journal', escapeBibtex(record.journal.trim())])
  } else if (record.sourceType === 'conference' && record.conference.trim()) {
    fields.push(['booktitle', escapeBibtex(record.conference.trim())])
  } else if (record.sourceType === 'website' && record.siteName.trim()) {
    fields.push(['howpublished', escapeBibtex(record.siteName.trim())])
  } else if (record.sourceType === 'thesis' && record.publisher.trim()) {
    fields.push(['school', escapeBibtex(record.publisher.trim())])
  }

  if (
    (record.sourceType === 'book' || record.sourceType === 'conference') &&
    record.publisher.trim()
  ) {
    fields.push(['publisher', escapeBibtex(record.publisher.trim())])
  }

  if (record.year.trim()) fields.push(['year', record.year.trim()])
  if (record.volume.trim()) fields.push(['volume', escapeBibtex(record.volume.trim())])
  if (record.issue.trim()) fields.push(['number', escapeBibtex(record.issue.trim())])
  if (record.pages.trim()) {
    const bibPages = record.pages.trim().replace(/\s*[-–—]\s*/, '--')
    fields.push(['pages', bibPages])
  }
  if (record.edition.trim() && record.sourceType === 'book') {
    fields.push(['edition', escapeBibtex(record.edition.trim())])
  }
  if (record.location.trim() && record.sourceType !== 'journal' && record.sourceType !== 'website') {
    fields.push(['address', escapeBibtex(record.location.trim())])
  }
  const doi = cleanDoi(record.doi)
  if (doi) fields.push(['doi', doi])
  if (record.url.trim()) fields.push(['url', record.url.trim()])
  if (record.accessDate.trim() && record.sourceType === 'website') {
    fields.push(['note', `Accessed: ${record.accessDate.trim()}`])
  }

  const lines = fields.map(([k, v], i) => {
    const pad = k.padEnd(12, ' ')
    const comma = i < fields.length - 1 ? ',' : ''
    return `  ${pad} = {${v}}${comma}`
  })

  return `${entryType}{${key},\n${lines.join('\n')}\n}`
}

// ============================================================================
// 7. RIS (.ris) Formatter
// ============================================================================
function formatRis(record: CitationRecord): string {
  const tyMap: Record<SourceType, string> = {
    journal: 'JOUR',
    book: 'BOOK',
    conference: 'CONF',
    website: 'ELEC',
    thesis: 'THES',
  }

  const lines: string[] = [`TY  - ${tyMap[record.sourceType]}`]
  lines.push(`ID  - ${generateCitationKey(record)}`)

  const validAuthors = record.authors.filter(isAuthorValid)
  for (const author of validAuthors) {
    if (isAuthorCjk(author)) {
      lines.push(`AU  - ${getCjkFullName(author)}`)
    } else if (isCorporateAuthor(author)) {
      lines.push(`AU  - ${author.lastName.trim()}`)
    } else {
      const last = author.lastName.trim()
      const first = author.firstName.trim()
      lines.push(`AU  - ${last && first ? `${last}, ${first}` : last || first}`)
    }
  }

  if (record.title.trim()) lines.push(`TI  - ${record.title.trim()}`)
  if (record.sourceType === 'journal' && record.journal.trim()) {
    lines.push(`JO  - ${record.journal.trim()}`)
  } else if (record.sourceType === 'conference' && record.conference.trim()) {
    lines.push(`T2  - ${record.conference.trim()}`)
  } else if (record.sourceType === 'website' && record.siteName.trim()) {
    lines.push(`T2  - ${record.siteName.trim()}`)
  }

  if (record.publisher.trim()) lines.push(`PB  - ${record.publisher.trim()}`)
  if (record.location.trim()) lines.push(`CY  - ${record.location.trim()}`)
  if (record.year.trim()) lines.push(`PY  - ${record.year.trim()}`)
  if (record.volume.trim()) lines.push(`VL  - ${record.volume.trim()}`)
  if (record.issue.trim()) lines.push(`IS  - ${record.issue.trim()}`)

  if (record.pages.trim()) {
    const [sp, ep] = record.pages.trim().split(/[-–—]+/)
    if (sp?.trim()) lines.push(`SP  - ${sp.trim()}`)
    if (ep?.trim()) lines.push(`EP  - ${ep.trim()}`)
  }

  if (record.edition.trim()) lines.push(`ET  - ${record.edition.trim()}`)
  const doi = cleanDoi(record.doi)
  if (doi) lines.push(`DO  - ${doi}`)
  if (record.url.trim()) lines.push(`UR  - ${record.url.trim()}`)
  if (record.accessDate.trim()) lines.push(`Y2  - ${record.accessDate.trim()}`)

  lines.push('ER  - ')
  return lines.join('\n')
}

// ============================================================================
// Pure-JS BibTeX Parser (supports single or multi-entry paste!)
// ============================================================================
function unescapeBibtexValue(raw: string): string {
  let s = raw.trim()
  while (s.startsWith('{') && s.endsWith('}')) {
    let depth = 0
    let wrapsWhole = true
    for (let i = 0; i < s.length; i++) {
      if (s[i] === '{') depth++
      else if (s[i] === '}') depth--
      if (depth === 0 && i < s.length - 1) {
        wrapsWhole = false
        break
      }
    }
    if (wrapsWhole) s = s.slice(1, -1).trim()
    else break
  }
  return s
    .replace(/\\&/g, '&')
    .replace(/\\%/g, '%')
    .replace(/\\#/g, '#')
    .replace(/\\_/g, '_')
    .replace(/--+/g, '-')
    .replace(/[{}]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function parseBibtexAuthors(raw: string): AuthorEntry[] {
  const parts = raw
    .split(/\s+and\s+/i)
    .map((p) => p.trim())
    .filter(Boolean)

  if (parts.length === 0) return [{ id: uid('auth'), firstName: '', lastName: '' }]

  return parts.map((part) => {
    const isProtectedCorp =
      part.startsWith('{') && part.endsWith('}') && !part.includes(',') && !isCjk(part)
    const cleaned = unescapeBibtexValue(part)

    if (isCjk(cleaned)) {
      return { id: uid('auth'), firstName: '', lastName: cleaned.replace(/,\s*/g, '') }
    }
    if (isProtectedCorp) {
      return { id: uid('auth'), firstName: '', lastName: cleaned }
    }
    if (cleaned.includes(',')) {
      const [last, ...rest] = cleaned.split(',')
      return {
        id: uid('auth'),
        lastName: last.trim(),
        firstName: rest.join(',').trim(),
      }
    }
    const tokens = cleaned.split(/\s+/).filter(Boolean)
    if (tokens.length === 1) {
      return { id: uid('auth'), firstName: '', lastName: tokens[0] }
    }
    return {
      id: uid('auth'),
      firstName: tokens.slice(0, -1).join(' '),
      lastName: tokens[tokens.length - 1],
    }
  })
}

function parseBibtexEntries(input: string): CitationRecord[] {
  const results: CitationRecord[] = []
  const cleanedInput = input.replace(/^\s*%.*$/gm, '')
  const headerRegex = /@([a-zA-Z]+)\s*[{(]\s*([^,\s]+)\s*,/g

  let match: RegExpExecArray | null
  while ((match = headerRegex.exec(cleanedInput)) !== null) {
    const rawType = match[1].toLowerCase()
    const key = match[2].trim()
    const startIdx = match.index + match[0].length
    const openChar = cleanedInput[cleanedInput.indexOf(match[1], match.index) + match[1].length]
    const closeChar = openChar === '(' ? ')' : '}'

    let depth = 1
    let i = startIdx
    let inQuotes = false
    while (i < cleanedInput.length && depth > 0) {
      const ch = cleanedInput[i]
      if (ch === '"' && cleanedInput[i - 1] !== '\\') {
        inQuotes = !inQuotes
      } else if (!inQuotes) {
        if (ch === '{' || (openChar === '(' && ch === '(')) depth++
        else if (ch === '}' || (closeChar === ')' && ch === ')')) depth--
      }
      i++
    }

    const body = cleanedInput.slice(startIdx, Math.max(startIdx, i - 1))
    headerRegex.lastIndex = i

    const fields: Record<string, string> = {}
    let pos = 0
    while (pos < body.length) {
      while (pos < body.length && /[\s,]/.test(body[pos])) pos++
      if (pos >= body.length) break

      const nameStart = pos
      while (pos < body.length && /[A-Za-z0-9_-]/.test(body[pos])) pos++
      const fieldName = body.slice(nameStart, pos).toLowerCase()
      if (!fieldName) {
        pos++
        continue
      }

      while (pos < body.length && /\s/.test(body[pos])) pos++
      if (body[pos] !== '=') {
        while (pos < body.length && body[pos] !== ',') pos++
        continue
      }
      pos++ // skip '='
      while (pos < body.length && /\s/.test(body[pos])) pos++

      let val = ''
      if (body[pos] === '{') {
        let braceDepth = 1
        const vStart = pos + 1
        pos++
        while (pos < body.length && braceDepth > 0) {
          if (body[pos] === '{') braceDepth++
          else if (body[pos] === '}') braceDepth--
          pos++
        }
        val = body.slice(vStart, Math.max(vStart, pos - 1))
      } else if (body[pos] === '"') {
        const vStart = pos + 1
        pos++
        while (pos < body.length && !(body[pos] === '"' && body[pos - 1] !== '\\')) {
          pos++
        }
        val = body.slice(vStart, pos)
        if (body[pos] === '"') pos++
      } else {
        const vStart = pos
        while (pos < body.length && body[pos] !== ',' && body[pos] !== '\n') pos++
        val = body.slice(vStart, pos).trim()
      }

      fields[fieldName] = val.trim()
    }

    let sourceType: SourceType = 'journal'
    let thesisLevel: ThesisLevel = 'phd'
    if (rawType === 'article') sourceType = 'journal'
    else if (rawType === 'book' || rawType === 'inbook' || rawType === 'incollection') {
      sourceType = 'book'
    } else if (
      rawType === 'inproceedings' ||
      rawType === 'conference' ||
      rawType === 'proceedings'
    ) {
      sourceType = 'conference'
    } else if (rawType === 'phdthesis') {
      sourceType = 'thesis'
      thesisLevel = 'phd'
    } else if (rawType === 'mastersthesis') {
      sourceType = 'thesis'
      thesisLevel = 'masters'
    } else {
      sourceType = 'website'
    }

    const accessFromNote = fields.note?.match(/(\d{4}-\d{2}-\d{2})/)?.[1] ?? ''
    const urlVal = fields.url
      ? fields.url.replace(/^[{}]+|[{}]+$/g, '').trim()
      : ''
    const doiVal = fields.doi
      ? fields.doi.replace(/^[{}]+|[{}]+$/g, '').trim()
      : ''

    results.push({
      id: uid('cit'),
      sourceType,
      thesisLevel,
      title: unescapeBibtexValue(fields.title ?? ''),
      authors: parseBibtexAuthors(fields.author ?? ''),
      year: unescapeBibtexValue(fields.year ?? ''),
      journal: unescapeBibtexValue(fields.journal ?? fields.journaltitle ?? ''),
      conference: unescapeBibtexValue(fields.booktitle ?? ''),
      publisher: unescapeBibtexValue(
        fields.publisher ?? fields.school ?? fields.institution ?? fields.organization ?? '',
      ),
      siteName: unescapeBibtexValue(fields.howpublished ?? fields.organization ?? ''),
      volume: unescapeBibtexValue(fields.volume ?? ''),
      issue: unescapeBibtexValue(fields.number ?? fields.issue ?? ''),
      pages: unescapeBibtexValue(fields.pages ?? ''),
      edition: unescapeBibtexValue(fields.edition ?? ''),
      location: unescapeBibtexValue(fields.address ?? fields.location ?? ''),
      doi: doiVal,
      url: urlVal,
      accessDate: unescapeBibtexValue(fields.urldate ?? accessFromNote),
      citationKey: key,
      createdAt: Date.now() + results.length,
    })
  }

  return results
}

// ============================================================================
// 4 Built-in Quick Presets
// ============================================================================
const PRESETS: Record<'attention' | 'deeplearning' | 'cjkJournal' | 'mdnWeb', Omit<CitationRecord, 'id' | 'createdAt'>> = {
  attention: {
    sourceType: 'conference',
    thesisLevel: 'phd',
    title: 'Attention Is All You Need',
    authors: [
      { id: 'p1_1', firstName: 'Ashish', lastName: 'Vaswani' },
      { id: 'p1_2', firstName: 'Noam', lastName: 'Shazeer' },
      { id: 'p1_3', firstName: 'Niki', lastName: 'Parmar' },
      { id: 'p1_4', firstName: 'Jakob', lastName: 'Uszkoreit' },
      { id: 'p1_5', firstName: 'Llion', lastName: 'Jones' },
      { id: 'p1_6', firstName: 'Aidan N.', lastName: 'Gomez' },
      { id: 'p1_7', firstName: 'Łukasz', lastName: 'Kaiser' },
      { id: 'p1_8', firstName: 'Illia', lastName: 'Polosukhin' },
    ],
    year: '2017',
    journal: '',
    conference: 'Advances in Neural Information Processing Systems (NeurIPS)',
    publisher: 'Curran Associates, Inc.',
    siteName: '',
    volume: '30',
    issue: '',
    pages: '5998-6008',
    edition: '',
    location: 'Long Beach, CA',
    doi: '10.48550/arXiv.1706.03762',
    url: 'https://proceedings.neurips.cc/paper/2017/hash/3f5ee243547dee91fbd053c1c4a845aa-Abstract.html',
    accessDate: '',
    citationKey: 'vaswani2017attention',
  },
  deeplearning: {
    sourceType: 'book',
    thesisLevel: 'phd',
    title: 'Deep Learning',
    authors: [
      { id: 'p2_1', firstName: 'Ian', lastName: 'Goodfellow' },
      { id: 'p2_2', firstName: 'Yoshua', lastName: 'Bengio' },
      { id: 'p2_3', firstName: 'Aaron', lastName: 'Courville' },
    ],
    year: '2016',
    journal: '',
    conference: '',
    publisher: 'MIT Press',
    siteName: '',
    volume: '',
    issue: '',
    pages: '',
    edition: '1st ed.',
    location: 'Cambridge, MA',
    doi: '',
    url: 'https://www.deeplearningbook.org/',
    accessDate: '',
    citationKey: 'goodfellow2016deep',
  },
  cjkJournal: {
    sourceType: 'journal',
    thesisLevel: 'phd',
    title: '基于大语言模型检索增强生成的学术文献综述方法研究',
    authors: [
      { id: 'p3_1', firstName: '', lastName: '陈明' },
      { id: 'p3_2', firstName: '', lastName: '林思远' },
      { id: 'p3_3', firstName: '', lastName: '周嘉禾' },
      { id: 'p3_4', firstName: '', lastName: '吴启帆' },
    ],
    year: '2024',
    journal: '计算机学报',
    conference: '',
    publisher: '',
    siteName: '',
    volume: '47',
    issue: '8',
    pages: '1721-1738',
    edition: '',
    location: '',
    doi: '10.11897/SP.J.1016.2024.01721',
    url: '',
    accessDate: '',
    citationKey: 'chen2024rag',
  },
  mdnWeb: {
    sourceType: 'website',
    thesisLevel: 'phd',
    title: 'Fetch API - Web APIs',
    authors: [{ id: 'p4_1', firstName: '', lastName: 'MDN Contributors' }],
    year: '2025',
    journal: '',
    conference: '',
    publisher: '',
    siteName: 'MDN Web Docs',
    volume: '',
    issue: '',
    pages: '',
    edition: '',
    location: '',
    doi: '',
    url: 'https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API',
    accessDate: '2026-04-01',
    citationKey: 'mdn2025fetch',
  },
}

const SAMPLE_BIBTEX_IMPORT = `@article{he2016deep,
  author  = {He, Kaiming and Zhang, Xiangyu and Ren, Shaoqing and Sun, Jian},
  title   = {Deep Residual Learning for Image Recognition},
  journal = {IEEE Conference on Computer Vision and Pattern Recognition (CVPR)},
  year    = {2016},
  pages   = {770--778},
  doi     = {10.1109/CVPR.2016.90}
}`

function clonePreset(
  key: keyof typeof PRESETS,
  offset = 0,
): CitationRecord {
  const base = PRESETS[key]
  return {
    ...base,
    id: uid('cit'),
    authors: base.authors.map((a) => ({ ...a, id: uid('auth') })),
    createdAt: Date.now() + offset,
  }
}

function createEmptyRecord(sourceType: SourceType = 'journal'): CitationRecord {
  return {
    id: uid('cit'),
    sourceType,
    thesisLevel: 'phd',
    title: '',
    authors: [{ id: uid('auth'), firstName: '', lastName: '' }],
    year: '',
    journal: '',
    conference: '',
    publisher: '',
    siteName: '',
    volume: '',
    issue: '',
    pages: '',
    edition: '',
    location: '',
    doi: '',
    url: '',
    accessDate: '',
    citationKey: '',
    createdAt: Date.now(),
  }
}

function downloadTextFile(filename: string, content: string, mime = 'text/plain;charset=utf-8'): void {
  if (typeof window === 'undefined') return
  const blob = new Blob([content], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

async function copyRichHtml(html: string, plain: string): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.clipboard) return false
  try {
    if (typeof ClipboardItem !== 'undefined' && navigator.clipboard.write) {
      const item = new ClipboardItem({
        'text/html': new Blob([html], { type: 'text/html' }),
        'text/plain': new Blob([plain], { type: 'text/plain' }),
      })
      await navigator.clipboard.write([item])
      return true
    }
    await navigator.clipboard.writeText(plain)
    return true
  } catch {
    try {
      await navigator.clipboard.writeText(plain)
      return true
    } catch {
      return false
    }
  }
}

function formatEntryForStyle(
  record: CitationRecord,
  style: CitationFormatId,
  indexNum: number,
  numberGbt: boolean,
): RenderedCitation {
  switch (style) {
    case 'gbt7714':
      return formatGbt7714(record, numberGbt ? indexNum : undefined)
    case 'apa':
      return formatApa(record)
    case 'mla':
      return formatMla(record)
    case 'chicago':
      return formatChicago(record)
    case 'ieee':
      return formatIeee(record, indexNum)
    case 'bibtex': {
      const text = formatBibtex(record)
      return buildRendered([{ text }])
    }
    case 'ris': {
      const text = formatRis(record)
      return buildRendered([{ text }])
    }
  }
}

function renderFormattedParts(parts: FormattedPart[]) {
  return parts.map((part, idx) =>
    part.italic ? (
      <em key={idx} className="italic">
        {part.text}
      </em>
    ) : (
      <span key={idx}>{part.text}</span>
    ),
  )
}

interface CopyBundle {
  presetsLabel: string
  presetAttention: string
  presetDeepLearning: string
  presetCjkJournal: string
  presetMdnWeb: string
  importBibtexBtn: string
  resetBtn: string
  statSourceType: string
  statAuthors: string
  statAuthorsCjk: string
  statAuthorsWest: string
  statAuthorsMixed: string
  statCitationKey: string
  statBibList: string
  statBibUnit: string
  importerTitle: string
  importerEyebrow: string
  importerHint: string
  importerPlaceholder: string
  importerLoadSample: string
  importerParseEditor: string
  importerImportAll: string
  importerSuccessSingle: string
  importerSuccessBatch: string
  importerError: string
  formEyebrow: string
  formTitle: string
  editingBanner: string
  cancelEdit: string
  sourceTypeLabel: string
  sourceJournal: string
  sourceBook: string
  sourceConference: string
  sourceWebsite: string
  sourceThesis: string
  thesisLevelLabel: string
  thesisPhd: string
  thesisMasters: string
  authorsLabel: string
  authorsHint: string
  firstNamePlaceholder: string
  lastNamePlaceholder: string
  addAuthor: string
  titleLabel: string
  titlePlaceholder: string
  yearLabel: string
  yearPlaceholder: string
  citationKeyLabel: string
  citationKeyHint: string
  journalLabel: string
  journalPlaceholder: string
  conferenceLabel: string
  conferencePlaceholder: string
  publisherLabel: string
  publisherPlaceholder: string
  institutionLabel: string
  institutionPlaceholder: string
  siteNameLabel: string
  siteNamePlaceholder: string
  volumeLabel: string
  issueLabel: string
  pagesLabel: string
  pagesPlaceholder: string
  editionLabel: string
  editionPlaceholder: string
  locationLabel: string
  locationPlaceholder: string
  accessDateLabel: string
  todayBtn: string
  doiLabel: string
  urlLabel: string
  addToBib: string
  updateInBib: string
  addAsNew: string
  outputsEyebrow: string
  outputsTitle: string
  showInText: string
  filterAll: string
  filterAcademic: string
  filterMachine: string
  copyRich: string
  copiedRich: string
  copyPlain: string
  inTextParenthetical: string
  inTextNarrative: string
  inTextLabel: string
  downloadFile: string
  bibEyebrow: string
  bibTitle: string
  bibStyleLabel: string
  bibSortLabel: string
  sortInsertion: string
  sortAuthorAsc: string
  sortYearDesc: string
  sortYearAsc: string
  numberGbtToggle: string
  copyAllBtn: string
  clearListBtn: string
  bibEmptyTitle: string
  bibEmptyDesc: string
  bibAddCurrent: string
  bibLoadAllPresets: string
  editEntryBtn: string
  removeEntryBtn: string
  formatLabels: Record<CitationFormatId, string>
  formatNotes: Record<CitationFormatId, string>
}

const COPY: Record<LocaleId, CopyBundle> = {
  en: {
    presetsLabel: 'Quick Presets',
    presetAttention: 'Attention (NeurIPS)',
    presetDeepLearning: 'Deep Learning (Book)',
    presetCjkJournal: 'Chinese Journal (GB/T)',
    presetMdnWeb: 'MDN Web Docs',
    importBibtexBtn: 'Paste BibTeX',
    resetBtn: 'Reset',
    statSourceType: 'Source Type',
    statAuthors: 'Authors',
    statAuthorsCjk: 'CJK name rules',
    statAuthorsWest: 'Western name rules',
    statAuthorsMixed: 'Mixed CJK + Western',
    statCitationKey: 'Citation Key',
    statBibList: 'Bibliography List',
    statBibUnit: 'saved entries',
    importerTitle: 'Quick BibTeX Importer',
    importerEyebrow: 'IMPORT',
    importerHint: 'Paste one or multiple @article, @book, @inproceedings, @misc, or @phdthesis blocks',
    importerPlaceholder: '@article{key2025,\n  author = {Doe, Jane and Smith, John},\n  title  = {Example Paper},\n  year   = {2025}\n}',
    importerLoadSample: 'Load Sample BibTeX',
    importerParseEditor: 'Populate Editor',
    importerImportAll: 'Import All to List',
    importerSuccessSingle: 'Parsed BibTeX entry into editor.',
    importerSuccessBatch: 'Imported entries into Bibliography List.',
    importerError: 'No valid BibTeX @entry{key, ...} block detected.',
    formEyebrow: 'METADATA EDITOR',
    formTitle: 'Structured Reference Details',
    editingBanner: 'Editing saved entry',
    cancelEdit: 'Cancel Edit',
    sourceTypeLabel: 'Source Type',
    sourceJournal: 'Journal',
    sourceBook: 'Book',
    sourceConference: 'Conference',
    sourceWebsite: 'Website',
    sourceThesis: 'Thesis',
    thesisLevelLabel: 'Degree Level',
    thesisPhd: 'Ph.D. Dissertation (@phdthesis)',
    thesisMasters: "Master's Thesis (@mastersthesis)",
    authorsLabel: 'Authors',
    authorsHint: 'Western: First + Last · CJK / Org: full name in Last (or split)',
    firstNamePlaceholder: 'First / Given (e.g. Ashish)',
    lastNamePlaceholder: 'Last / CJK Full (e.g. Vaswani / 吴恩达)',
    addAuthor: 'Add Author',
    titleLabel: 'Title',
    titlePlaceholder: 'Paper, book, webpage, or thesis title',
    yearLabel: 'Year',
    yearPlaceholder: '2025',
    citationKeyLabel: 'Citation Key',
    citationKeyHint: 'Auto if blank',
    journalLabel: 'Journal Name',
    journalPlaceholder: 'Nature / IEEE TPAMI / 计算机学报',
    conferenceLabel: 'Conference / Proceedings',
    conferencePlaceholder: 'Advances in Neural Information Processing Systems',
    publisherLabel: 'Publisher',
    publisherPlaceholder: 'MIT Press / Springer / ACM',
    institutionLabel: 'University / Institution',
    institutionPlaceholder: 'Stanford University / Tsinghua University',
    siteNameLabel: 'Website / Organization',
    siteNamePlaceholder: 'MDN Web Docs / W3C',
    volumeLabel: 'Volume',
    issueLabel: 'Issue',
    pagesLabel: 'Pages',
    pagesPlaceholder: '123-145',
    editionLabel: 'Edition',
    editionPlaceholder: '2nd ed.',
    locationLabel: 'City / Location',
    locationPlaceholder: 'Cambridge, MA',
    accessDateLabel: 'Access Date',
    todayBtn: 'Today',
    doiLabel: 'DOI',
    urlLabel: 'URL',
    addToBib: 'Add to Bibliography',
    updateInBib: 'Update Saved Entry',
    addAsNew: 'Add as New',
    outputsEyebrow: 'LIVE 7-FORMAT OUTPUT',
    outputsTitle: 'Formatted Citations & Export Blocks',
    showInText: 'Show In-Text Citations',
    filterAll: 'All (7)',
    filterAcademic: 'Academic (5)',
    filterMachine: 'BibTeX / RIS (2)',
    copyRich: 'Copy Rich',
    copiedRich: 'Rich Copied',
    copyPlain: 'Copy Text',
    inTextParenthetical: 'Parenthetical',
    inTextNarrative: 'Narrative',
    inTextLabel: 'In-Text',
    downloadFile: 'Download',
    bibEyebrow: 'BATCH MANAGER · LOCALSTORAGE',
    bibTitle: 'Working Bibliography List',
    bibStyleLabel: 'Active Style',
    bibSortLabel: 'Sort Order',
    sortInsertion: 'Insertion Order (Manual)',
    sortAuthorAsc: 'Author (A–Z)',
    sortYearDesc: 'Year (Newest First)',
    sortYearAsc: 'Year (Oldest First)',
    numberGbtToggle: 'Number GB/T [1]',
    copyAllBtn: 'Copy All',
    clearListBtn: 'Clear List',
    bibEmptyTitle: 'Your bibliography list is empty',
    bibEmptyDesc: 'Add your current citation above, import a BibTeX batch, or load all 4 presets to test multi-entry sorting and batch export.',
    bibAddCurrent: 'Add Current Entry',
    bibLoadAllPresets: 'Load All 4 Presets',
    editEntryBtn: 'Edit',
    removeEntryBtn: 'Remove',
    formatLabels: {
      gbt7714: 'GB/T 7714-2015',
      apa: 'APA 7th Edition',
      mla: 'MLA 9th Edition',
      chicago: 'Chicago 17th (Author-Date)',
      ieee: 'IEEE',
      bibtex: 'BibTeX (.bib)',
      ris: 'RIS (.ris)',
    },
    formatNotes: {
      gbt7714: 'Chinese National Standard · Uppercase surname + initials · et al / 等',
      apa: 'American Psychological Association · Italicized container & volume',
      mla: 'Modern Language Association · Works Cited & parenthetical',
      chicago: 'Chicago Manual of Style · Author-Date reference list',
      ieee: 'Institute of Electrical and Electronics Engineers · Numbered [1]',
      bibtex: 'LaTeX / Overleaf / BibLaTeX compatible with escaped entities',
      ris: 'EndNote / Zotero / Mendeley standard tagged import format',
    },
  },
  'zh-CN': {
    presetsLabel: '快速预设',
    presetAttention: 'Attention 论文',
    presetDeepLearning: 'Deep Learning 专著',
    presetCjkJournal: '中文核心期刊 (GB/T)',
    presetMdnWeb: 'MDN 网页标准',
    importBibtexBtn: '粘贴 BibTeX 导入',
    resetBtn: '重置表单',
    statSourceType: '文献类型',
    statAuthors: '作者人数',
    statAuthorsCjk: '中文/CJK 姓名规则',
    statAuthorsWest: '西文姓名规则',
    statAuthorsMixed: '中英混合规则',
    statCitationKey: '引用键 (Key)',
    statBibList: '参考文献列表',
    statBibUnit: '条已保存文献',
    importerTitle: '快速 BibTeX 解析导入',
    importerEyebrow: '一键导入',
    importerHint: '粘贴一条或多条 @article、@book、@inproceedings、@misc、@phdthesis 片段',
    importerPlaceholder: '@article{key2025,\n  author = {张伟 and 李娜},\n  title  = {示例论文标题},\n  year   = {2025}\n}',
    importerLoadSample: '载入示例 BibTeX',
    importerParseEditor: '解析到表单',
    importerImportAll: '全部导入文献列表',
    importerSuccessSingle: '已将 BibTeX 条目解析填充到表单。',
    importerSuccessBatch: '已批量导入到参考文献列表。',
    importerError: '未检测到有效的 BibTeX @entry{key, ...} 格式。',
    formEyebrow: '元数据编辑',
    formTitle: '结构化文献信息',
    editingBanner: '正在编辑列表中的文献',
    cancelEdit: '取消编辑',
    sourceTypeLabel: '文献类型',
    sourceJournal: '期刊论文',
    sourceBook: '图书专著',
    sourceConference: '会议论文',
    sourceWebsite: '网页 / 在线文档',
    sourceThesis: '学位论文',
    thesisLevelLabel: '学位级别',
    thesisPhd: '博士学位论文 (@phdthesis)',
    thesisMasters: '硕士学位论文 (@mastersthesis)',
    authorsLabel: '作者列表',
    authorsHint: '西文填名+姓；中文/日文或机构名可直接填在“姓/全名”栏，也可拆分填写',
    firstNamePlaceholder: '名 / Given (如 Ashish)',
    lastNamePlaceholder: '姓 / 中文全名 (如 Vaswani / 吴恩达)',
    addAuthor: '添加作者',
    titleLabel: '文献标题',
    titlePlaceholder: '论文、图书、网页或学位论文标题',
    yearLabel: '出版年份',
    yearPlaceholder: '2025',
    citationKeyLabel: '自定义引用键',
    citationKeyHint: '留空自动生成',
    journalLabel: '期刊名称',
    journalPlaceholder: '计算机学报 / Nature / IEEE TPAMI',
    conferenceLabel: '会议 / 论文集名称',
    conferencePlaceholder: 'Advances in Neural Information Processing Systems',
    publisherLabel: '出版社',
    publisherPlaceholder: 'MIT Press / 清华大学出版社',
    institutionLabel: '授予单位 / 高校',
    institutionPlaceholder: '清华大学 / Stanford University',
    siteNameLabel: '网站 / 机构名称',
    siteNamePlaceholder: 'MDN Web Docs / W3C',
    volumeLabel: '卷 (Vol.)',
    issueLabel: '期 (No.)',
    pagesLabel: '页码范围',
    pagesPlaceholder: '1721-1738',
    editionLabel: '版次',
    editionPlaceholder: '第2版 / 2nd ed.',
    locationLabel: '出版地 / 城市',
    locationPlaceholder: '北京 / Cambridge, MA',
    accessDateLabel: '引用 / 访问日期',
    todayBtn: '今天',
    doiLabel: 'DOI',
    urlLabel: '网址 URL',
    addToBib: '添加到参考文献列表',
    updateInBib: '保存修改到列表',
    addAsNew: '另存为新条目',
    outputsEyebrow: '7 种格式实时输出',
    outputsTitle: '学术引用预览与机器格式',
    showInText: '显示文中引用 (In-Text)',
    filterAll: '全部 (7)',
    filterAcademic: '学术样式 (5)',
    filterMachine: 'BibTeX / RIS (2)',
    copyRich: '复制富文本',
    copiedRich: '已复制斜体格式',
    copyPlain: '复制纯文本',
    inTextParenthetical: '括号引用',
    inTextNarrative: '叙事引用',
    inTextLabel: '文中引用',
    downloadFile: '下载',
    bibEyebrow: '多条文献批量管理 · 本地持久化',
    bibTitle: '参考文献工作台',
    bibStyleLabel: '统一输出格式',
    bibSortLabel: '排序方式',
    sortInsertion: '添加顺序（可手动调序）',
    sortAuthorAsc: '按第一作者 (A–Z)',
    sortYearDesc: '按年份（最新优先）',
    sortYearAsc: '按年份（最早优先）',
    numberGbtToggle: 'GB/T 添加 [1] 编号',
    copyAllBtn: '一键复制全部',
    clearListBtn: '清空列表',
    bibEmptyTitle: '参考文献列表暂无条目',
    bibEmptyDesc: '点击上方“添加到参考文献列表”、粘贴导入 BibTeX，或一键载入全部 4 条内置预设体验批量排序与导出。',
    bibAddCurrent: '加入当前文献',
    bibLoadAllPresets: '载入全部 4 条预设',
    editEntryBtn: '编辑',
    removeEntryBtn: '删除',
    formatLabels: {
      gbt7714: 'GB/T 7714-2015',
      apa: 'APA 第 7 版',
      mla: 'MLA 第 9 版',
      chicago: 'Chicago 第 17 版 (作者-日期)',
      ieee: 'IEEE 标准',
      bibtex: 'BibTeX (.bib)',
      ris: 'RIS (.ris)',
    },
    formatNotes: {
      gbt7714: '中国国家标准 · 西文姓大写+首字母缩写 · 超过3人自动加 等 / et al',
      apa: '心理学与社科通用 · 期刊名与卷号自动斜体 · 含文中括号与叙事引用',
      mla: '人文与文学常用 · 自动区分书名斜体与文章双引号',
      chicago: '芝加哥作者-日期体例 · 适用于跨学科学术出版',
      ieee: '电子电气与计算机工程标准 · 带 [1] 顺序编号',
      bibtex: 'LaTeX / Overleaf 专用 · 自动转义特殊字符并生成引用键',
      ris: 'EndNote / Zotero / Mendeley 通用标签化导入格式',
    },
  },
  ja: {
    presetsLabel: 'クイックプリセット',
    presetAttention: 'Attention 論文',
    presetDeepLearning: 'Deep Learning 書籍',
    presetCjkJournal: 'CJK 学術誌 (GB/T)',
    presetMdnWeb: 'MDN Web 仕様',
    importBibtexBtn: 'BibTeX 貼り付け読込',
    resetBtn: 'リセット',
    statSourceType: '文献タイプ',
    statAuthors: '著者数',
    statAuthorsCjk: 'CJK 氏名ルール',
    statAuthorsWest: '欧文氏名ルール',
    statAuthorsMixed: 'CJK＋欧文混在',
    statCitationKey: '引用キー',
    statBibList: '参考文献リスト',
    statBibUnit: '件保存済み',
    importerTitle: 'BibTeX クイックインポート',
    importerEyebrow: 'インポート',
    importerHint: '@article / @book / @inproceedings / @misc / @phdthesis を1件または複数貼り付け',
    importerPlaceholder: '@article{key2025,\n  author = {山田太郎 and 佐藤花子},\n  title  = {サンプル論文},\n  year   = {2025}\n}',
    importerLoadSample: 'サンプル BibTeX 読込',
    importerParseEditor: 'フォームへ反映',
    importerImportAll: 'すべてリストへ追加',
    importerSuccessSingle: 'BibTeX をフォームへ読み込みました。',
    importerSuccessBatch: '参考文献リストへ一括追加しました。',
    importerError: '有効な BibTeX (@entry{key, ...}) が見つかりませんでした。',
    formEyebrow: 'メタデータ編集',
    formTitle: '構造化書誌情報フォーム',
    editingBanner: '保存済み文献を編集中',
    cancelEdit: '編集をキャンセル',
    sourceTypeLabel: '文献タイプ',
    sourceJournal: '学術雑誌',
    sourceBook: '書籍',
    sourceConference: '国際会議論文',
    sourceWebsite: 'Web サイト',
    sourceThesis: '学位論文',
    thesisLevelLabel: '学位区分',
    thesisPhd: '博士論文 (@phdthesis)',
    thesisMasters: '修士論文 (@mastersthesis)',
    authorsLabel: '著者リスト',
    authorsHint: '欧文: 名＋姓 · 日本語/中国語・団体名: 姓欄にフルネーム（分割も可）',
    firstNamePlaceholder: '名 / Given (例: Ashish)',
    lastNamePlaceholder: '姓 / CJK フルネーム (例: Vaswani / 山田太郎)',
    addAuthor: '著者を追加',
    titleLabel: 'タイトル',
    titlePlaceholder: '論文・書籍・Web ページ・学位論文のタイトル',
    yearLabel: '発行年',
    yearPlaceholder: '2025',
    citationKeyLabel: '引用キー',
    citationKeyHint: '空欄で自動生成',
    journalLabel: '学術誌名',
    journalPlaceholder: 'Nature / IEEE TPAMI / 情報処理学会論文誌',
    conferenceLabel: '会議・予稿集名',
    conferencePlaceholder: 'Advances in Neural Information Processing Systems',
    publisherLabel: '出版社',
    publisherPlaceholder: 'MIT Press / Springer',
    institutionLabel: '大学・研究機関',
    institutionPlaceholder: '東京大学 / Stanford University',
    siteNameLabel: 'サイト・団体名',
    siteNamePlaceholder: 'MDN Web Docs / W3C',
    volumeLabel: '巻 (Vol.)',
    issueLabel: '号 (No.)',
    pagesLabel: 'ページ範囲',
    pagesPlaceholder: '123-145',
    editionLabel: '版 (Edition)',
    editionPlaceholder: '2nd ed.',
    locationLabel: '出版地 / 都市',
    locationPlaceholder: 'Cambridge, MA',
    accessDateLabel: '参照日',
    todayBtn: '今日',
    doiLabel: 'DOI',
    urlLabel: 'URL',
    addToBib: '参考文献リストに追加',
    updateInBib: '保存済みエントリを更新',
    addAsNew: '新規として追加',
    outputsEyebrow: '7形式リアルタイム出力',
    outputsTitle: '書誌フォーマット＆データ出力',
    showInText: '本文中引用を表示',
    filterAll: 'すべて (7)',
    filterAcademic: '学術スタイル (5)',
    filterMachine: 'BibTeX / RIS (2)',
    copyRich: '書式付きコピー',
    copiedRich: 'コピー完了',
    copyPlain: 'テキストコピー',
    inTextParenthetical: '括弧内引用',
    inTextNarrative: '文中引用',
    inTextLabel: '本文中',
    downloadFile: '保存',
    bibEyebrow: '一括管理 · ローカル保存',
    bibTitle: '参考文献リストマネージャー',
    bibStyleLabel: '出力スタイル',
    bibSortLabel: '並び替え',
    sortInsertion: '追加順（手動並び替え可）',
    sortAuthorAsc: '著者名 (A–Z)',
    sortYearDesc: '発行年（新しい順）',
    sortYearAsc: '発行年（古い順）',
    numberGbtToggle: 'GB/T に [1] 番号を付与',
    copyAllBtn: 'すべてコピー',
    clearListBtn: 'リストを空にする',
    bibEmptyTitle: '参考文献リストはまだ空です',
    bibEmptyDesc: '上の「参考文献リストに追加」ボタン、BibTeX インポート、または4種のプリセット一括読込ですぐに試せます。',
    bibAddCurrent: '現在の文献を追加',
    bibLoadAllPresets: '4プリセットを一括読込',
    editEntryBtn: '編集',
    removeEntryBtn: '削除',
    formatLabels: {
      gbt7714: 'GB/T 7714-2015',
      apa: 'APA 第7版',
      mla: 'MLA 第9版',
      chicago: 'Chicago 第17版 (著者-年)',
      ieee: 'IEEE',
      bibtex: 'BibTeX (.bib)',
      ris: 'RIS (.ris)',
    },
    formatNotes: {
      gbt7714: '中国国家規格 · 欧文姓大文字＋イニシャル · 4名以上で et al / 等',
      apa: '米国心理学会スタイル · 誌名と巻号をイタリック表記',
      mla: '現代語学協会スタイル · 本文中引用付き',
      chicago: 'シカゴマニュアル（著者-年方式）',
      ieee: '電気電子技術者協会スタイル · [1] 番号付き',
      bibtex: 'LaTeX / Overleaf 向け（特殊文字エスケープ済み）',
      ris: 'EndNote / Zotero / Mendeley インポート対応',
    },
  },
}

function RichCopyButton({
  html,
  plain,
  label,
  copiedLabel,
}: {
  html: string
  plain: string
  label: string
  copiedLabel: string
}) {
  const [copied, setCopied] = useState(false)

  const handleClick = async () => {
    const ok = await copyRichHtml(html, plain)
    if (ok) {
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1600)
    }
  }

  return (
    <ToolButton
      variant={copied ? 'primary' : 'secondary'}
      size="sm"
      onClick={handleClick}
      disabled={!plain}
    >
      {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
      <span>{copied ? copiedLabel : label}</span>
    </ToolButton>
  )
}

export function CitationBibliographyGenTool() {
  const copy = useLocalizedCopy(COPY)

  const [record, setRecord] = useState<CitationRecord>(() => ({
    ...PRESETS.attention,
    id: 'initial_attention',
    authors: PRESETS.attention.authors.map((a) => ({ ...a })),
    createdAt: 1,
  }))

  const [editingBibId, setEditingBibId] = useState<string | null>(null)
  const [showImporter, setShowImporter] = useState(false)
  const [bibtexInput, setBibtexInput] = useState('')
  const [importFeedback, setImportFeedback] = useState<{
    tone: 'success' | 'danger'
    text: string
  } | null>(null)

  const [showInText, setShowInText] = useState(true)
  const [outputFilter, setOutputFilter] = useState<OutputFilter>('all')

  // Bibliography list persisted in localStorage (SSR-safe hydration)
  const [bibliography, setBibliography] = useState<CitationRecord[]>([])
  const hydratedRef = useRef(false)
  const [bibStyle, setBibStyle] = useState<CitationFormatId>('apa')
  const [sortMode, setSortMode] = useState<SortMode>('insertion')
  const [numberGbtInList, setNumberGbtInList] = useState(true)

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY)
      if (saved) {
        const parsed: unknown = JSON.parse(saved)
        if (Array.isArray(parsed)) {
          setBibliography(parsed as CitationRecord[])
        }
      }
    } catch {
      // ignore storage read error
    } finally {
      hydratedRef.current = true
    }
  }, [])

  useEffect(() => {
    if (!hydratedRef.current) return
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(bibliography))
    } catch {
      // ignore quota error
    }
  }, [bibliography])

  const computedKey = useMemo(() => generateCitationKey(record), [record])

  const validAuthors = useMemo(
    () => record.authors.filter(isAuthorValid),
    [record.authors],
  )

  const authorScriptSub = useMemo(() => {
    if (validAuthors.length === 0) return copy.statAuthorsWest
    const cjkCount = validAuthors.filter(isAuthorCjk).length
    if (cjkCount === validAuthors.length) return copy.statAuthorsCjk
    if (cjkCount === 0) return copy.statAuthorsWest
    return copy.statAuthorsMixed
  }, [validAuthors, copy])

  // Live 7-format outputs for the active editor record
  const outputs = useMemo(() => {
    return {
      gbt7714: formatGbt7714(record),
      apa: formatApa(record),
      mla: formatMla(record),
      chicago: formatChicago(record),
      ieee: formatIeee(record, 1),
      bibtex: formatBibtex(record),
      ris: formatRis(record),
    }
  }, [record])

  // Sorted bibliography list
  const sortedBibliography = useMemo(() => {
    const items = [...bibliography]
    if (sortMode === 'author-asc') {
      items.sort((a, b) => getRecordSortAuthor(a).localeCompare(getRecordSortAuthor(b)))
    } else if (sortMode === 'year-desc') {
      items.sort((a, b) => (Number(b.year) || 0) - (Number(a.year) || 0))
    } else if (sortMode === 'year-asc') {
      items.sort((a, b) => (Number(a.year) || 9999) - (Number(b.year) || 9999))
    }
    return items
  }, [bibliography, sortMode])

  const renderedBibliography = useMemo(() => {
    return sortedBibliography.map((entry, idx) => ({
      entry,
      rendered: formatEntryForStyle(entry, bibStyle, idx + 1, numberGbtInList),
    }))
  }, [sortedBibliography, bibStyle, numberGbtInList])

  const batchCopyText = useMemo(() => {
    const sep = bibStyle === 'bibtex' || bibStyle === 'ris' ? '\n\n' : '\n'
    return renderedBibliography.map((item) => item.rendered.plain).join(sep)
  }, [renderedBibliography, bibStyle])

  // Handlers
  const updateField = <K extends keyof CitationRecord>(field: K, value: CitationRecord[K]) => {
    setRecord((prev) => ({ ...prev, [field]: value }))
  }

  const updateAuthor = (id: string, field: 'firstName' | 'lastName', value: string) => {
    setRecord((prev) => ({
      ...prev,
      authors: prev.authors.map((a) => (a.id === id ? { ...a, [field]: value } : a)),
    }))
  }

  const addAuthor = () => {
    setRecord((prev) => ({
      ...prev,
      authors: [...prev.authors, { id: uid('auth'), firstName: '', lastName: '' }],
    }))
  }

  const removeAuthor = (id: string) => {
    setRecord((prev) => {
      const next = prev.authors.filter((a) => a.id !== id)
      return {
        ...prev,
        authors: next.length > 0 ? next : [{ id: uid('auth'), firstName: '', lastName: '' }],
      }
    })
  }

  const moveAuthor = (index: number, delta: -1 | 1) => {
    setRecord((prev) => {
      const target = index + delta
      if (target < 0 || target >= prev.authors.length) return prev
      const copyArr = [...prev.authors]
      const temp = copyArr[index]
      copyArr[index] = copyArr[target]
      copyArr[target] = temp
      return { ...prev, authors: copyArr }
    })
  }

  const loadPreset = (key: keyof typeof PRESETS) => {
    setEditingBibId(null)
    setRecord(clonePreset(key))
  }

  const handleReset = () => {
    setEditingBibId(null)
    setRecord(createEmptyRecord(record.sourceType))
  }

  const handleSetToday = () => {
    const now = new Date()
    const yyyy = now.getFullYear()
    const mm = String(now.getMonth() + 1).padStart(2, '0')
    const dd = String(now.getDate()).padStart(2, '0')
    updateField('accessDate', `${yyyy}-${mm}-${dd}`)
  }

  const handleParseBibtexToEditor = () => {
    const parsed = parseBibtexEntries(bibtexInput)
    if (parsed.length === 0) {
      setImportFeedback({ tone: 'danger', text: copy.importerError })
      return
    }
    setEditingBibId(null)
    setRecord(parsed[0])
    setImportFeedback({
      tone: 'success',
      text: `${copy.importerSuccessSingle} (${parsed[0].citationKey || generateCitationKey(parsed[0])})`,
    })
  }

  const handleImportAllBibtex = () => {
    const parsed = parseBibtexEntries(bibtexInput)
    if (parsed.length === 0) {
      setImportFeedback({ tone: 'danger', text: copy.importerError })
      return
    }
    setBibliography((prev) => [...prev, ...parsed])
    setImportFeedback({
      tone: 'success',
      text: `${copy.importerSuccessBatch} (+${parsed.length})`,
    })
  }

  const handleAddOrUpdateBibliography = (asNew = false) => {
    const normalized: CitationRecord = {
      ...record,
      id: editingBibId && !asNew ? editingBibId : uid('cit'),
      authors: record.authors.map((a) => ({ ...a })),
      createdAt: editingBibId && !asNew ? record.createdAt : Date.now(),
    }

    if (editingBibId && !asNew) {
      setBibliography((prev) =>
        prev.map((item) => (item.id === editingBibId ? normalized : item)),
      )
      setEditingBibId(null)
    } else {
      setBibliography((prev) => [...prev, normalized])
    }
  }

  const handleLoadEntryToEditor = (entry: CitationRecord) => {
    setEditingBibId(entry.id)
    setRecord({
      ...entry,
      authors:
        entry.authors.length > 0
          ? entry.authors.map((a) => ({ ...a }))
          : [{ id: uid('auth'), firstName: '', lastName: '' }],
    })
  }

  const handleRemoveBibEntry = (id: string) => {
    setBibliography((prev) => prev.filter((item) => item.id !== id))
    if (editingBibId === id) setEditingBibId(null)
  }

  const handleMoveBibEntry = (index: number, delta: -1 | 1) => {
    if (sortMode !== 'insertion') return
    setBibliography((prev) => {
      const target = index + delta
      if (target < 0 || target >= prev.length) return prev
      const next = [...prev]
      const tmp = next[index]
      next[index] = next[target]
      next[target] = tmp
      return next
    })
  }

  const handleLoadAllPresetsToBib = () => {
    const batch: CitationRecord[] = [
      clonePreset('attention', 1),
      clonePreset('deeplearning', 2),
      clonePreset('cjkJournal', 3),
      clonePreset('mdnWeb', 4),
    ]
    setBibliography((prev) => [...prev, ...batch])
  }

  const handleExportBatch = (ext: 'bib' | 'ris' | 'md' | 'txt') => {
    if (sortedBibliography.length === 0) return
    if (ext === 'bib') {
      const content = sortedBibliography.map((r) => formatBibtex(r)).join('\n\n') + '\n'
      downloadTextFile('references.bib', content, 'application/x-bibtex;charset=utf-8')
    } else if (ext === 'ris') {
      const content = sortedBibliography.map((r) => formatRis(r)).join('\n\n') + '\n'
      downloadTextFile('references.ris', content, 'application/x-research-info-systems;charset=utf-8')
    } else if (ext === 'md') {
      const header = `# References (${copy.formatLabels[bibStyle]})\n\n`
      const body =
        bibStyle === 'bibtex' || bibStyle === 'ris'
          ? `\`\`\`${bibStyle === 'bibtex' ? 'bibtex' : 'text'}\n${batchCopyText}\n\`\`\`\n`
          : renderedBibliography
              .map((item) => `- ${item.rendered.markdown}`)
              .join('\n') + '\n'
      downloadTextFile('references.md', header + body, 'text/markdown;charset=utf-8')
    } else {
      downloadTextFile('references.txt', `${batchCopyText}\n`, 'text/plain;charset=utf-8')
    }
  }

  const sourceOptions: Array<{
    id: SourceType
    label: string
    marker: string
    icon: typeof FileText
  }> = [
    { id: 'journal', label: copy.sourceJournal, marker: '[J]', icon: ScrollText },
    { id: 'book', label: copy.sourceBook, marker: '[M]', icon: BookOpen },
    { id: 'conference', label: copy.sourceConference, marker: '[C]', icon: Users },
    { id: 'website', label: copy.sourceWebsite, marker: '[EB/OL]', icon: Globe },
    { id: 'thesis', label: copy.sourceThesis, marker: '[D]', icon: GraduationCap },
  ]

  const academicCards: Array<{
    id: 'gbt7714' | 'apa' | 'mla' | 'chicago' | 'ieee'
    rendered: RenderedCitation
    badge: string
    tone: 'accent' | 'accent2' | 'neutral'
  }> = [
    {
      id: 'gbt7714',
      rendered: outputs.gbt7714,
      badge: getSourceMarker(record.sourceType),
      tone: 'accent',
    },
    { id: 'apa', rendered: outputs.apa, badge: 'APA 7', tone: 'accent2' },
    { id: 'mla', rendered: outputs.mla, badge: 'MLA 9', tone: 'neutral' },
    { id: 'chicago', rendered: outputs.chicago, badge: 'CHICAGO 17', tone: 'neutral' },
    { id: 'ieee', rendered: outputs.ieee, badge: 'IEEE [1]', tone: 'accent2' },
  ]

  const showAcademic = outputFilter === 'all' || outputFilter === 'academic'
  const showMachine = outputFilter === 'all' || outputFilter === 'machine'

  return (
    <div className="space-y-5">
      {/* Top Quick Presets & KPI Strip */}
      <ToolPanel>
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="pt-label mr-1 inline-flex items-center gap-1">
              <Sparkles className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
              {copy.presetsLabel}
            </span>
            <ToolButton variant="secondary" size="sm" onClick={() => loadPreset('attention')}>
              {copy.presetAttention}
            </ToolButton>
            <ToolButton variant="secondary" size="sm" onClick={() => loadPreset('deeplearning')}>
              {copy.presetDeepLearning}
            </ToolButton>
            <ToolButton variant="secondary" size="sm" onClick={() => loadPreset('cjkJournal')}>
              {copy.presetCjkJournal}
            </ToolButton>
            <ToolButton variant="secondary" size="sm" onClick={() => loadPreset('mdnWeb')}>
              {copy.presetMdnWeb}
            </ToolButton>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <ToolButton
              variant={showImporter ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => {
                setShowImporter((v) => !v)
                setImportFeedback(null)
              }}
            >
              <Import className="h-3.5 w-3.5" />
              <span>{copy.importBibtexBtn}</span>
            </ToolButton>
            <ToolButton variant="ghost" size="sm" onClick={handleReset}>
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{copy.resetBtn}</span>
            </ToolButton>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatTile
            label={copy.statSourceType}
            value={`${getSourceMarker(record.sourceType)} ${sourceOptions.find((s) => s.id === record.sourceType)?.label ?? ''}`}
            sub={getBibtexType(record)}
          />
          <StatTile
            label={copy.statAuthors}
            value={validAuthors.length}
            sub={authorScriptSub}
          />
          <StatTile
            label={copy.statCitationKey}
            value={computedKey}
            sub={record.year.trim() || 'n.d.'}
          />
          <StatTile
            label={copy.statBibList}
            value={bibliography.length}
            sub={copy.statBibUnit}
          />
        </div>
      </ToolPanel>

      {/* Collapsible Quick BibTeX Importer */}
      {showImporter && (
        <ToolPanel
          eyebrow={copy.importerEyebrow}
          title={copy.importerTitle}
          actions={
            <ToolButton
              variant="ghost"
              size="sm"
              onClick={() => {
                setBibtexInput(SAMPLE_BIBTEX_IMPORT)
                setImportFeedback(null)
              }}
            >
              <FileCode2 className="h-3.5 w-3.5" />
              <span>{copy.importerLoadSample}</span>
            </ToolButton>
          }
        >
          <ToolField label="BibTeX Input" hint={copy.importerHint}>
            <ToolTextarea
              rows={6}
              value={bibtexInput}
              onChange={(e) => setBibtexInput(e.target.value)}
              placeholder={copy.importerPlaceholder}
              className="pt-mono text-xs"
            />
          </ToolField>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <ToolButton
                variant="primary"
                size="sm"
                onClick={handleParseBibtexToEditor}
                disabled={!bibtexInput.trim()}
              >
                <Import className="h-3.5 w-3.5" />
                <span>{copy.importerParseEditor}</span>
              </ToolButton>
              <ToolButton
                variant="secondary"
                size="sm"
                onClick={handleImportAllBibtex}
                disabled={!bibtexInput.trim()}
              >
                <ListPlus className="h-3.5 w-3.5" />
                <span>{copy.importerImportAll}</span>
              </ToolButton>
            </div>
            {importFeedback && (
              <ToolBadge tone={importFeedback.tone}>{importFeedback.text}</ToolBadge>
            )}
          </div>
        </ToolPanel>
      )}

      {/* Two-Column Main Workspace */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Left: Structured Metadata Editor */}
        <div className="xl:col-span-5">
          <ToolPanel
            eyebrow={copy.formEyebrow}
            title={copy.formTitle}
            actions={
              editingBibId ? (
                <div className="flex items-center gap-2">
                  <ToolBadge tone="accent">{copy.editingBanner}</ToolBadge>
                  <ToolButton
                    variant="ghost"
                    size="sm"
                    onClick={() => setEditingBibId(null)}
                  >
                    {copy.cancelEdit}
                  </ToolButton>
                </div>
              ) : undefined
            }
          >
            <div className="space-y-4">
              {/* Source Type Selector */}
              <ToolField label={copy.sourceTypeLabel}>
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5 xl:grid-cols-3">
                  {sourceOptions.map((opt) => {
                    const Icon = opt.icon
                    const active = record.sourceType === opt.id
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => updateField('sourceType', opt.id)}
                        className="flex cursor-pointer items-center justify-between gap-1.5 border px-2.5 py-2 text-left text-xs font-medium transition-colors"
                        style={{
                          borderColor: active ? 'var(--pt-accent)' : 'var(--pt-border-subtle)',
                          background: active ? 'var(--pt-accent)' : 'var(--pt-surface-elevated)',
                          color: active ? 'var(--pt-accent-ink)' : 'var(--pt-ink)',
                          borderRadius: 'var(--pt-radius-btn)',
                        }}
                      >
                        <span className="inline-flex items-center gap-1.5 truncate">
                          <Icon className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">{opt.label}</span>
                        </span>
                        <span className="pt-mono text-[10px] opacity-80">{opt.marker}</span>
                      </button>
                    )
                  })}
                </div>
              </ToolField>

              {/* Thesis Degree Level */}
              {record.sourceType === 'thesis' && (
                <ToolField label={copy.thesisLevelLabel}>
                  <ToolSelect
                    value={record.thesisLevel}
                    onChange={(e) =>
                      updateField('thesisLevel', e.target.value as ThesisLevel)
                    }
                  >
                    <option value="phd">{copy.thesisPhd}</option>
                    <option value="masters">{copy.thesisMasters}</option>
                  </ToolSelect>
                </ToolField>
              )}

              {/* Dynamic Multi-Author List */}
              <ToolField
                label={copy.authorsLabel}
                hint={copy.authorsHint}
                actions={
                  <ToolButton variant="secondary" size="sm" onClick={addAuthor}>
                    <Plus className="h-3.5 w-3.5" />
                    <span>{copy.addAuthor}</span>
                  </ToolButton>
                }
              >
                <div className="space-y-2">
                  {record.authors.map((author, idx) => (
                    <div
                      key={author.id}
                      className="flex flex-wrap items-center gap-1.5 border p-2 sm:flex-nowrap"
                      style={{
                        borderColor: 'var(--pt-border-subtle)',
                        background: 'var(--pt-surface-elevated)',
                        borderRadius: 'var(--pt-radius-input)',
                      }}
                    >
                      <span className="pt-mono w-6 shrink-0 text-center text-[11px] font-semibold text-[var(--pt-ink-muted)]">
                        #{idx + 1}
                      </span>
                      <ToolInput
                        value={author.firstName}
                        onChange={(e) => updateAuthor(author.id, 'firstName', e.target.value)}
                        placeholder={copy.firstNamePlaceholder}
                        className="min-w-0 flex-1 py-1.5 text-xs"
                        aria-label={`${copy.firstNamePlaceholder} #${idx + 1}`}
                      />
                      <ToolInput
                        value={author.lastName}
                        onChange={(e) => updateAuthor(author.id, 'lastName', e.target.value)}
                        placeholder={copy.lastNamePlaceholder}
                        className="min-w-0 flex-1 py-1.5 text-xs"
                        aria-label={`${copy.lastNamePlaceholder} #${idx + 1}`}
                      />
                      <div className="flex shrink-0 items-center gap-0.5">
                        <ToolButton
                          variant="ghost"
                          size="sm"
                          className="!px-1.5 !py-1"
                          onClick={() => moveAuthor(idx, -1)}
                          disabled={idx === 0}
                          title="Move up"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </ToolButton>
                        <ToolButton
                          variant="ghost"
                          size="sm"
                          className="!px-1.5 !py-1"
                          onClick={() => moveAuthor(idx, 1)}
                          disabled={idx === record.authors.length - 1}
                          title="Move down"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </ToolButton>
                        <ToolButton
                          variant="ghost"
                          size="sm"
                          className="!px-1.5 !py-1"
                          onClick={() => removeAuthor(author.id)}
                          title="Remove author"
                        >
                          <Trash2 className="h-3.5 w-3.5 text-[var(--pt-danger)]" />
                        </ToolButton>
                      </div>
                    </div>
                  ))}
                </div>
              </ToolField>

              {/* Title */}
              <ToolField label={copy.titleLabel}>
                <ToolInput
                  value={record.title}
                  onChange={(e) => updateField('title', e.target.value)}
                  placeholder={copy.titlePlaceholder}
                />
              </ToolField>

              {/* Year + Custom Citation Key */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <ToolField label={copy.yearLabel}>
                  <ToolInput
                    value={record.year}
                    onChange={(e) => updateField('year', e.target.value)}
                    placeholder={copy.yearPlaceholder}
                  />
                </ToolField>
                <ToolField label={copy.citationKeyLabel} hint={copy.citationKeyHint}>
                  <ToolInput
                    value={record.citationKey}
                    onChange={(e) => updateField('citationKey', e.target.value)}
                    placeholder={computedKey}
                    className="pt-mono"
                  />
                </ToolField>
              </div>

              {/* Source-specific Container Fields */}
              {record.sourceType === 'journal' && (
                <>
                  <ToolField label={copy.journalLabel}>
                    <ToolInput
                      value={record.journal}
                      onChange={(e) => updateField('journal', e.target.value)}
                      placeholder={copy.journalPlaceholder}
                    />
                  </ToolField>
                  <div className="grid grid-cols-3 gap-2.5">
                    <ToolField label={copy.volumeLabel}>
                      <ToolInput
                        value={record.volume}
                        onChange={(e) => updateField('volume', e.target.value)}
                        placeholder="47"
                      />
                    </ToolField>
                    <ToolField label={copy.issueLabel}>
                      <ToolInput
                        value={record.issue}
                        onChange={(e) => updateField('issue', e.target.value)}
                        placeholder="8"
                      />
                    </ToolField>
                    <ToolField label={copy.pagesLabel}>
                      <ToolInput
                        value={record.pages}
                        onChange={(e) => updateField('pages', e.target.value)}
                        placeholder={copy.pagesPlaceholder}
                      />
                    </ToolField>
                  </div>
                </>
              )}

              {record.sourceType === 'book' && (
                <>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <ToolField label={copy.publisherLabel}>
                      <ToolInput
                        value={record.publisher}
                        onChange={(e) => updateField('publisher', e.target.value)}
                        placeholder={copy.publisherPlaceholder}
                      />
                    </ToolField>
                    <ToolField label={copy.locationLabel}>
                      <ToolInput
                        value={record.location}
                        onChange={(e) => updateField('location', e.target.value)}
                        placeholder={copy.locationPlaceholder}
                      />
                    </ToolField>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <ToolField label={copy.editionLabel}>
                      <ToolInput
                        value={record.edition}
                        onChange={(e) => updateField('edition', e.target.value)}
                        placeholder={copy.editionPlaceholder}
                      />
                    </ToolField>
                    <ToolField label={copy.pagesLabel}>
                      <ToolInput
                        value={record.pages}
                        onChange={(e) => updateField('pages', e.target.value)}
                        placeholder={copy.pagesPlaceholder}
                      />
                    </ToolField>
                  </div>
                </>
              )}

              {record.sourceType === 'conference' && (
                <>
                  <ToolField label={copy.conferenceLabel}>
                    <ToolInput
                      value={record.conference}
                      onChange={(e) => updateField('conference', e.target.value)}
                      placeholder={copy.conferencePlaceholder}
                    />
                  </ToolField>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <ToolField label={copy.publisherLabel}>
                      <ToolInput
                        value={record.publisher}
                        onChange={(e) => updateField('publisher', e.target.value)}
                        placeholder={copy.publisherPlaceholder}
                      />
                    </ToolField>
                    <ToolField label={copy.locationLabel}>
                      <ToolInput
                        value={record.location}
                        onChange={(e) => updateField('location', e.target.value)}
                        placeholder={copy.locationPlaceholder}
                      />
                    </ToolField>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <ToolField label={copy.volumeLabel}>
                      <ToolInput
                        value={record.volume}
                        onChange={(e) => updateField('volume', e.target.value)}
                        placeholder="30"
                      />
                    </ToolField>
                    <ToolField label={copy.pagesLabel}>
                      <ToolInput
                        value={record.pages}
                        onChange={(e) => updateField('pages', e.target.value)}
                        placeholder={copy.pagesPlaceholder}
                      />
                    </ToolField>
                  </div>
                </>
              )}

              {record.sourceType === 'website' && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <ToolField label={copy.siteNameLabel}>
                    <ToolInput
                      value={record.siteName}
                      onChange={(e) => updateField('siteName', e.target.value)}
                      placeholder={copy.siteNamePlaceholder}
                    />
                  </ToolField>
                  <ToolField
                    label={copy.accessDateLabel}
                    actions={
                      <button
                        type="button"
                        onClick={handleSetToday}
                        className="cursor-pointer text-[11px] font-semibold text-[var(--pt-accent)] underline-offset-2 hover:underline"
                      >
                        {copy.todayBtn}
                      </button>
                    }
                  >
                    <ToolInput
                      type="date"
                      value={record.accessDate}
                      onChange={(e) => updateField('accessDate', e.target.value)}
                    />
                  </ToolField>
                </div>
              )}

              {record.sourceType === 'thesis' && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <ToolField label={copy.institutionLabel}>
                    <ToolInput
                      value={record.publisher}
                      onChange={(e) => updateField('publisher', e.target.value)}
                      placeholder={copy.institutionPlaceholder}
                    />
                  </ToolField>
                  <ToolField label={copy.locationLabel}>
                    <ToolInput
                      value={record.location}
                      onChange={(e) => updateField('location', e.target.value)}
                      placeholder={copy.locationPlaceholder}
                    />
                  </ToolField>
                </div>
              )}

              {/* DOI & URL */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {record.sourceType !== 'website' && (
                  <ToolField label={copy.doiLabel}>
                    <ToolInput
                      value={record.doi}
                      onChange={(e) => updateField('doi', e.target.value)}
                      placeholder="10.1145/..."
                      className="pt-mono text-xs"
                    />
                  </ToolField>
                )}
                <ToolField
                  label={copy.urlLabel}
                  className={record.sourceType === 'website' ? 'sm:col-span-2' : ''}
                >
                  <ToolInput
                    value={record.url}
                    onChange={(e) => updateField('url', e.target.value)}
                    placeholder="https://..."
                    className="pt-mono text-xs"
                  />
                </ToolField>
              </div>

              {/* Add / Update Bibliography CTA */}
              <div
                className="flex flex-wrap items-center gap-2 border-t pt-3.5"
                style={{ borderColor: 'var(--pt-border-subtle)' }}
              >
                <ToolButton
                  variant="primary"
                  onClick={() => handleAddOrUpdateBibliography(false)}
                  disabled={!record.title.trim()}
                >
                  <ListPlus className="h-4 w-4" />
                  <span>{editingBibId ? copy.updateInBib : copy.addToBib}</span>
                </ToolButton>
                {editingBibId && (
                  <ToolButton
                    variant="secondary"
                    onClick={() => handleAddOrUpdateBibliography(true)}
                    disabled={!record.title.trim()}
                  >
                    <Plus className="h-4 w-4" />
                    <span>{copy.addAsNew}</span>
                  </ToolButton>
                )}
              </div>
            </div>
          </ToolPanel>
        </div>

        {/* Right: Simultaneous 7-Format Live Output */}
        <div className="xl:col-span-7">
          <ToolPanel
            eyebrow={copy.outputsEyebrow}
            title={copy.outputsTitle}
            actions={
              <div className="flex flex-wrap items-center gap-3">
                <ToolToggle
                  checked={showInText}
                  onChange={setShowInText}
                  label={copy.showInText}
                />
                <div className="flex items-center gap-1">
                  {(
                    [
                      ['all', copy.filterAll],
                      ['academic', copy.filterAcademic],
                      ['machine', copy.filterMachine],
                    ] as Array<[OutputFilter, string]>
                  ).map(([id, label]) => (
                    <ToolButton
                      key={id}
                      variant={outputFilter === id ? 'primary' : 'ghost'}
                      size="sm"
                      onClick={() => setOutputFilter(id)}
                    >
                      {label}
                    </ToolButton>
                  ))}
                </div>
              </div>
            }
          >
            <div className="space-y-3.5">
              {/* 5 Academic Citation Style Cards */}
              {showAcademic &&
                academicCards.map((card) => (
                  <div
                    key={card.id}
                    className="border p-3.5 transition-colors"
                    style={{
                      borderColor: 'var(--pt-border-subtle)',
                      background: 'var(--pt-surface-elevated)',
                      borderRadius: 'var(--pt-radius-card)',
                    }}
                  >
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <ToolBadge tone={card.tone}>{card.badge}</ToolBadge>
                        <span className="text-sm font-bold text-[var(--pt-ink)]">
                          {copy.formatLabels[card.id]}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {card.rendered.parts.some((p) => p.italic) && (
                          <RichCopyButton
                            html={card.rendered.html}
                            plain={card.rendered.plain}
                            label={copy.copyRich}
                            copiedLabel={copy.copiedRich}
                          />
                        )}
                        <CopyButton value={card.rendered.plain} label={copy.copyPlain} />
                      </div>
                    </div>

                    <p className="mb-2 text-[11px] text-[var(--pt-ink-muted)]">
                      {copy.formatNotes[card.id]}
                    </p>

                    <div
                      className="border p-3 text-sm leading-relaxed text-[var(--pt-ink)] select-all"
                      style={{
                        borderColor: 'var(--pt-border-subtle)',
                        background: 'var(--pt-surface)',
                        borderRadius: 'var(--pt-radius-input)',
                      }}
                    >
                      {renderFormattedParts(card.rendered.parts)}
                    </div>

                    {/* In-Text Citation Chips (APA / MLA / Chicago / IEEE) */}
                    {showInText && card.rendered.inText && (
                      <div className="mt-2.5 flex flex-wrap items-center gap-2">
                        <span className="pt-label">{copy.inTextLabel}:</span>
                        <span
                          className="inline-flex items-center gap-1.5 border px-2 py-1 text-xs text-[var(--pt-ink)]"
                          style={{
                            borderColor: 'var(--pt-border-subtle)',
                            background: 'var(--pt-surface-alt)',
                            borderRadius: 'var(--pt-radius-pill)',
                          }}
                        >
                          {card.rendered.inText.narrative && (
                            <span className="text-[10px] font-semibold uppercase text-[var(--pt-ink-muted)]">
                              {copy.inTextParenthetical}
                            </span>
                          )}
                          <span className="pt-mono">{card.rendered.inText.parenthetical}</span>
                          <CopyButton
                            value={card.rendered.inText.parenthetical}
                            label=""
                            className="!px-1.5 !py-0.5"
                          />
                        </span>
                        {card.rendered.inText.narrative && (
                          <span
                            className="inline-flex items-center gap-1.5 border px-2 py-1 text-xs text-[var(--pt-ink)]"
                            style={{
                              borderColor: 'var(--pt-border-subtle)',
                              background: 'var(--pt-surface-alt)',
                              borderRadius: 'var(--pt-radius-pill)',
                            }}
                          >
                            <span className="text-[10px] font-semibold uppercase text-[var(--pt-ink-muted)]">
                              {copy.inTextNarrative}
                            </span>
                            <span className="pt-mono">{card.rendered.inText.narrative}</span>
                            <CopyButton
                              value={card.rendered.inText.narrative}
                              label=""
                              className="!px-1.5 !py-0.5"
                            />
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                ))}

              {/* 2 Machine Formats: BibTeX & RIS */}
              {showMachine && (
                <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
                  {/* BibTeX Card */}
                  <div
                    className="flex flex-col border p-3.5"
                    style={{
                      borderColor: 'var(--pt-border-subtle)',
                      background: 'var(--pt-surface-elevated)',
                      borderRadius: 'var(--pt-radius-card)',
                    }}
                  >
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <ToolBadge tone="accent">{getBibtexType(record)}</ToolBadge>
                        <span className="text-sm font-bold text-[var(--pt-ink)]">
                          {copy.formatLabels.bibtex}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <ToolButton
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            downloadTextFile(
                              `${computedKey}.bib`,
                              `${outputs.bibtex}\n`,
                              'application/x-bibtex;charset=utf-8',
                            )
                          }
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>.bib</span>
                        </ToolButton>
                        <CopyButton value={outputs.bibtex} />
                      </div>
                    </div>
                    <p className="mb-2 text-[11px] text-[var(--pt-ink-muted)]">
                      {copy.formatNotes.bibtex}
                    </p>
                    <pre className="pt-code-output flex-1 overflow-x-auto p-3 pt-mono text-[11px] leading-relaxed whitespace-pre text-[var(--pt-ink)]">
                      {outputs.bibtex}
                    </pre>
                  </div>

                  {/* RIS Card */}
                  <div
                    className="flex flex-col border p-3.5"
                    style={{
                      borderColor: 'var(--pt-border-subtle)',
                      background: 'var(--pt-surface-elevated)',
                      borderRadius: 'var(--pt-radius-card)',
                    }}
                  >
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <ToolBadge tone="accent2">RIS</ToolBadge>
                        <span className="text-sm font-bold text-[var(--pt-ink)]">
                          {copy.formatLabels.ris}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <ToolButton
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            downloadTextFile(
                              `${computedKey}.ris`,
                              `${outputs.ris}\n`,
                              'application/x-research-info-systems;charset=utf-8',
                            )
                          }
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>.ris</span>
                        </ToolButton>
                        <CopyButton value={outputs.ris} />
                      </div>
                    </div>
                    <p className="mb-2 text-[11px] text-[var(--pt-ink-muted)]">
                      {copy.formatNotes.ris}
                    </p>
                    <pre className="pt-code-output flex-1 overflow-x-auto p-3 pt-mono text-[11px] leading-relaxed whitespace-pre text-[var(--pt-ink)]">
                      {outputs.ris}
                    </pre>
                  </div>
                </div>
              )}
            </div>
          </ToolPanel>
        </div>
      </div>

      {/* Bottom Panel: Multi-Entry Bibliography List Manager */}
      <ToolPanel
        eyebrow={copy.bibEyebrow}
        title={`${copy.bibTitle} (${bibliography.length})`}
        actions={
          bibliography.length > 0 ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <CopyButton value={batchCopyText} label={copy.copyAllBtn} />
              <ToolButton
                variant="secondary"
                size="sm"
                onClick={() => handleExportBatch('bib')}
              >
                <Download className="h-3.5 w-3.5" />
                <span>.bib</span>
              </ToolButton>
              <ToolButton
                variant="secondary"
                size="sm"
                onClick={() => handleExportBatch('ris')}
              >
                <Download className="h-3.5 w-3.5" />
                <span>.ris</span>
              </ToolButton>
              <ToolButton
                variant="secondary"
                size="sm"
                onClick={() => handleExportBatch('md')}
              >
                <Download className="h-3.5 w-3.5" />
                <span>.md</span>
              </ToolButton>
              <ToolButton
                variant="secondary"
                size="sm"
                onClick={() => handleExportBatch('txt')}
              >
                <Download className="h-3.5 w-3.5" />
                <span>.txt</span>
              </ToolButton>
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => {
                  setBibliography([])
                  setEditingBibId(null)
                }}
              >
                <Trash2 className="h-3.5 w-3.5 text-[var(--pt-danger)]" />
                <span>{copy.clearListBtn}</span>
              </ToolButton>
            </div>
          ) : undefined
        }
      >
        {bibliography.length === 0 ? (
          <div
            className="flex flex-col items-center justify-center border border-dashed px-4 py-8 text-center"
            style={{
              borderColor: 'var(--pt-border-subtle)',
              background: 'var(--pt-surface-elevated)',
              borderRadius: 'var(--pt-radius-card)',
            }}
          >
            <BookOpen className="mb-2 h-7 w-7 text-[var(--pt-ink-muted)]" />
            <div className="text-sm font-bold text-[var(--pt-ink)]">{copy.bibEmptyTitle}</div>
            <p className="mt-1 max-w-xl text-xs text-[var(--pt-ink-muted)]">
              {copy.bibEmptyDesc}
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <ToolButton
                variant="primary"
                size="sm"
                onClick={() => handleAddOrUpdateBibliography(true)}
                disabled={!record.title.trim()}
              >
                <ListPlus className="h-3.5 w-3.5" />
                <span>{copy.bibAddCurrent}</span>
              </ToolButton>
              <ToolButton
                variant="secondary"
                size="sm"
                onClick={handleLoadAllPresetsToBib}
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>{copy.bibLoadAllPresets}</span>
              </ToolButton>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {/* List Style & Sort Toolbar */}
            <div className="flex flex-wrap items-end gap-3">
              <ToolField label={copy.bibStyleLabel} className="min-w-[200px] flex-1 sm:flex-none">
                <ToolSelect
                  value={bibStyle}
                  onChange={(e) => setBibStyle(e.target.value as CitationFormatId)}
                >
                  {(Object.keys(copy.formatLabels) as CitationFormatId[]).map((fid) => (
                    <option key={fid} value={fid}>
                      {copy.formatLabels[fid]}
                    </option>
                  ))}
                </ToolSelect>
              </ToolField>

              <ToolField label={copy.bibSortLabel} className="min-w-[210px] flex-1 sm:flex-none">
                <ToolSelect
                  value={sortMode}
                  onChange={(e) => setSortMode(e.target.value as SortMode)}
                >
                  <option value="insertion">{copy.sortInsertion}</option>
                  <option value="author-asc">{copy.sortAuthorAsc}</option>
                  <option value="year-desc">{copy.sortYearDesc}</option>
                  <option value="year-asc">{copy.sortYearAsc}</option>
                </ToolSelect>
              </ToolField>

              {bibStyle === 'gbt7714' && (
                <div className="pb-2">
                  <ToolToggle
                    checked={numberGbtInList}
                    onChange={setNumberGbtInList}
                    label={copy.numberGbtToggle}
                  />
                </div>
              )}
            </div>

            {/* Rendered Bibliography Items */}
            <div className="space-y-2">
              {renderedBibliography.map(({ entry, rendered }, idx) => {
                const isEditing = editingBibId === entry.id
                const isCode = bibStyle === 'bibtex' || bibStyle === 'ris'
                return (
                  <div
                    key={entry.id}
                    className="flex flex-col justify-between gap-3 border p-3 sm:flex-row sm:items-start"
                    style={{
                      borderColor: isEditing ? 'var(--pt-accent)' : 'var(--pt-border-subtle)',
                      background: 'var(--pt-surface-elevated)',
                      borderRadius: 'var(--pt-radius-card)',
                    }}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                        <ToolBadge tone={isEditing ? 'accent' : 'neutral'}>
                          #{idx + 1} · {getSourceMarker(entry.sourceType)}
                        </ToolBadge>
                        <span className="pt-mono text-[11px] text-[var(--pt-ink-muted)]">
                          {generateCitationKey(entry)}
                        </span>
                      </div>
                      {isCode ? (
                        <pre className="pt-code-output overflow-x-auto p-2.5 pt-mono text-[11px] leading-relaxed whitespace-pre text-[var(--pt-ink)]">
                          {rendered.plain}
                        </pre>
                      ) : (
                        <div className="text-sm leading-relaxed text-[var(--pt-ink)]">
                          {renderFormattedParts(rendered.parts)}
                        </div>
                      )}
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-1">
                      <CopyButton value={rendered.plain} label="" className="!px-2" />
                      {sortMode === 'insertion' && (
                        <>
                          <ToolButton
                            variant="ghost"
                            size="sm"
                            className="!px-1.5"
                            onClick={() => handleMoveBibEntry(idx, -1)}
                            disabled={idx === 0}
                            title="Move up"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </ToolButton>
                          <ToolButton
                            variant="ghost"
                            size="sm"
                            className="!px-1.5"
                            onClick={() => handleMoveBibEntry(idx, 1)}
                            disabled={idx === renderedBibliography.length - 1}
                            title="Move down"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </ToolButton>
                        </>
                      )}
                      <ToolButton
                        variant="secondary"
                        size="sm"
                        onClick={() => handleLoadEntryToEditor(entry)}
                      >
                        {copy.editEntryBtn}
                      </ToolButton>
                      <ToolButton
                        variant="ghost"
                        size="sm"
                        className="!px-2"
                        onClick={() => handleRemoveBibEntry(entry.id)}
                        title={copy.removeEntryBtn}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-[var(--pt-danger)]" />
                      </ToolButton>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </ToolPanel>
    </div>
  )
}
