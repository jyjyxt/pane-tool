import {
  Check,
  Link2,
  Maximize2,
  Minimize2,
  Moon,
  RotateCw,
  SlidersHorizontal,
  Sun,
  SunDim,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
  ToolToggle,
  cn,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { trackToolOutput } from '#/lib/analytics'
import { useTheme } from '#/themes/ThemeProvider'
import {
  SHADOW_PUPPET_CHIME_MODES,
  SHADOW_PUPPET_SCENES,
  ShadowPuppetClock,
  isShadowPuppetScene,
  unlockGongAudio,
} from '#/tools/time/ShadowPuppetClock'
import type {
  ShadowPuppetChimeMode,
  ShadowPuppetScene,
} from '#/tools/time/ShadowPuppetClock'
import {
  TeletextClock,
  isTeletextPageId,
} from '#/tools/time/TeletextClock'
import type { TeletextPageId } from '#/tools/time/TeletextClock'
import {
  formatClockParts,
  getIsoWeekAndDayOfYear,
  isTypingTarget,
  pad2,
  safeLoadStorage,
  safeSaveStorage,
} from '#/tools/time/timeFormat'
import type { YmdParts } from '#/tools/time/timeFormat'
import { useFullscreenStage, useWakeLock } from '#/tools/time/useFullscreenWakeLock'

type ClockStyle =
  | 'flip'
  | 'digital'
  | 'editorial'
  | 'analog'
  | 'shadow-puppet'
  | 'teletext'
type ScaleSize = 'compact' | 'large' | 'giant'

const CLOCK_STYLES: readonly ClockStyle[] = [
  'flip',
  'digital',
  'editorial',
  'analog',
  'shadow-puppet',
  'teletext',
]
const SCALE_SIZES: readonly ScaleSize[] = ['compact', 'large', 'giant']

const STORAGE_KEY = 'panetool:fullscreen-clock:v1'
const MAX_CAPTION_LENGTH = 80

const TIMEZONE_OPTIONS = [
  'local',
  'UTC',
  'America/New_York',
  'America/Chicago',
  'America/Los_Angeles',
  'Europe/London',
  'Europe/Paris',
  'Europe/Berlin',
  'Asia/Dubai',
  'Asia/Kolkata',
  'Asia/Singapore',
  'Asia/Shanghai',
  'Asia/Tokyo',
  'Asia/Seoul',
  'Australia/Sydney',
  'Pacific/Auckland',
] as const

type TimeZoneOption = (typeof TIMEZONE_OPTIONS)[number]

const VALID_TIMEZONES = new Set<string>(TIMEZONE_OPTIONS)
const TIMEZONE_BY_LOWER = new Map<string, TimeZoneOption>(
  TIMEZONE_OPTIONS.map((tz) => [tz.toLowerCase(), tz]),
)

const STYLE_ALIASES: Record<string, ClockStyle> = {
  flip: 'flip',
  digital: 'digital',
  mono: 'digital',
  editorial: 'editorial',
  serif: 'editorial',
  analog: 'analog',
  dial: 'analog',
  'shadow-puppet': 'shadow-puppet',
  shadow: 'shadow-puppet',
  puppet: 'shadow-puppet',
  piying: 'shadow-puppet',
  teletext: 'teletext',
  ceefax: 'teletext',
  oracle: 'teletext',
  ttx: 'teletext',
}

const SCALE_ALIASES: Record<string, ScaleSize> = {
  compact: 'compact',
  standard: 'compact',
  sm: 'compact',
  large: 'large',
  md: 'large',
  giant: 'giant',
  lg: 'giant',
  xl: 'giant',
}

function parseQueryBool(
  params: URLSearchParams,
  keys: readonly string[],
): boolean | undefined {
  for (const key of keys) {
    if (!params.has(key)) continue
    const raw = (params.get(key) ?? '').trim().toLowerCase()
    if (raw === '' || raw === '1' || raw === 'true' || raw === 'yes' || raw === 'on') {
      return true
    }
    if (raw === '0' || raw === 'false' || raw === 'no' || raw === 'off') {
      return false
    }
  }
  return undefined
}

interface ParsedUrlOverrides {
  hasAny: boolean
  prefs: Partial<ClockPreferences>
  autoFullscreen: boolean
  teletextPage?: TeletextPageId
}

function parseClockUrlOverrides(search: string): ParsedUrlOverrides {
  if (!search) return { hasAny: false, prefs: {}, autoFullscreen: false }
  const params = new URLSearchParams(search)
  const prefs: Partial<ClockPreferences> = {}
  let hasAny = false

  const rawStyle = (params.get('style') ?? params.get('face') ?? '').trim().toLowerCase()
  if (rawStyle && Object.prototype.hasOwnProperty.call(STYLE_ALIASES, rawStyle)) {
    prefs.style = STYLE_ALIASES[rawStyle]
    hasAny = true
  }

  const rawScene = (params.get('scene') ?? '').trim().toLowerCase()
  if (rawScene && isShadowPuppetScene(rawScene)) {
    prefs.shadowScene = rawScene
    hasAny = true
  }

  const rawScale = (params.get('scale') ?? params.get('size') ?? '').trim().toLowerCase()
  if (rawScale && Object.prototype.hasOwnProperty.call(SCALE_ALIASES, rawScale)) {
    prefs.scale = SCALE_ALIASES[rawScale]
    hasAny = true
  }

  const rawTz = (params.get('tz') ?? params.get('timezone') ?? '').trim().toLowerCase()
  if (rawTz) {
    const matchedTz = TIMEZONE_BY_LOWER.get(rawTz)
    if (matchedTz) {
      prefs.timeZone = matchedTz
      hasAny = true
    }
  }

  const use24h = parseQueryBool(params, ['24h', 'h24'])
  if (use24h !== undefined) {
    prefs.use24h = use24h
    hasAny = true
  }

  const showSeconds = parseQueryBool(params, ['seconds', 'sec'])
  if (showSeconds !== undefined) {
    prefs.showSeconds = showSeconds
    hasAny = true
  }

  const showDate = parseQueryBool(params, ['date'])
  if (showDate !== undefined) {
    prefs.showDate = showDate
    hasAny = true
  }

  const showTimezone = parseQueryBool(params, ['info', 'meta'])
  if (showTimezone !== undefined) {
    prefs.showTimezone = showTimezone
    hasAny = true
  }

  const blinkColon = parseQueryBool(params, ['blink'])
  if (blinkColon !== undefined) {
    prefs.blinkColon = blinkColon
    hasAny = true
  }

  const dimMode = parseQueryBool(params, ['dim'])
  if (dimMode !== undefined) {
    prefs.dimMode = dimMode
    hasAny = true
  }

  const rawCaption = params.get('caption') ?? params.get('title')
  if (rawCaption !== null) {
    prefs.caption = rawCaption.slice(0, MAX_CAPTION_LENGTH)
    hasAny = true
  }

  const rawPage = (params.get('page') ?? params.get('p') ?? '')
    .trim()
    .toUpperCase()
    .replace(/^P/, '')
  let teletextPage: TeletextPageId | undefined
  if (rawPage && isTeletextPageId(rawPage)) {
    teletextPage = rawPage
    hasAny = true
  }

  const autoFullscreen = parseQueryBool(params, ['fullscreen', 'fs']) === true
  if (autoFullscreen) hasAny = true

  return { hasAny, prefs, autoFullscreen, teletextPage }
}

const ANALOG_TICKS = Array.from({ length: 60 }, (_, i) => {
  const major = i % 5 === 0
  const angle = (i * 6 * Math.PI) / 180
  const r1 = major ? 88 : 96
  const r2 = 102
  return {
    index: i,
    major,
    x1: 120 + r1 * Math.sin(angle),
    y1: 120 - r1 * Math.cos(angle),
    x2: 120 + r2 * Math.sin(angle),
    y2: 120 - r2 * Math.cos(angle),
  }
})

interface ClockPreferences {
  style: ClockStyle
  scale: ScaleSize
  use24h: boolean
  showSeconds: boolean
  showDate: boolean
  showTimezone: boolean
  blinkColon: boolean
  keepAwake: boolean
  caption: string
  timeZone: TimeZoneOption
  dimMode: boolean
  shadowScene: ShadowPuppetScene
}

const DEFAULT_PREFS: ClockPreferences = {
  style: 'flip',
  scale: 'large',
  use24h: true,
  showSeconds: true,
  showDate: true,
  showTimezone: true,
  blinkColon: false,
  keepAwake: true,
  caption: '',
  timeZone: 'local',
  dimMode: false,
  shadowScene: 'pine',
}

function sanitizePreferences(raw: unknown): ClockPreferences {
  if (!raw || typeof raw !== 'object') return DEFAULT_PREFS
  const obj = raw as Record<string, unknown>
  const style = CLOCK_STYLES.includes(obj.style as ClockStyle)
    ? (obj.style as ClockStyle)
    : DEFAULT_PREFS.style
  const scale = SCALE_SIZES.includes(obj.scale as ScaleSize)
    ? (obj.scale as ScaleSize)
    : DEFAULT_PREFS.scale
  const timeZone =
    typeof obj.timeZone === 'string' && VALID_TIMEZONES.has(obj.timeZone)
      ? (obj.timeZone as TimeZoneOption)
      : DEFAULT_PREFS.timeZone
  const caption =
    typeof obj.caption === 'string'
      ? obj.caption.slice(0, MAX_CAPTION_LENGTH)
      : DEFAULT_PREFS.caption
  const shadowScene =
    typeof obj.shadowScene === 'string' && isShadowPuppetScene(obj.shadowScene)
      ? obj.shadowScene
      : DEFAULT_PREFS.shadowScene

  return {
    style,
    scale,
    use24h: typeof obj.use24h === 'boolean' ? obj.use24h : DEFAULT_PREFS.use24h,
    showSeconds:
      typeof obj.showSeconds === 'boolean' ? obj.showSeconds : DEFAULT_PREFS.showSeconds,
    showDate: typeof obj.showDate === 'boolean' ? obj.showDate : DEFAULT_PREFS.showDate,
    showTimezone:
      typeof obj.showTimezone === 'boolean' ? obj.showTimezone : DEFAULT_PREFS.showTimezone,
    blinkColon:
      typeof obj.blinkColon === 'boolean' ? obj.blinkColon : DEFAULT_PREFS.blinkColon,
    keepAwake:
      typeof obj.keepAwake === 'boolean' ? obj.keepAwake : DEFAULT_PREFS.keepAwake,
    caption,
    timeZone,
    dimMode: typeof obj.dimMode === 'boolean' ? obj.dimMode : DEFAULT_PREFS.dimMode,
    shadowScene,
  }
}

interface ResolvedClockData {
  hours: string
  minutes: string
  seconds: string
  period: 'AM' | 'PM' | null
  hours24: number
  minutesNum: number
  secondsNum: number
  ymd: YmdParts
  dateKey: string
}

function getClockDataInTimeZone(
  date: Date,
  use24h: boolean,
  timeZone: TimeZoneOption,
): ResolvedClockData {
  if (timeZone !== 'local') {
    try {
      const parts = new Intl.DateTimeFormat('en-US', {
        timeZone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hourCycle: 'h23',
      }).formatToParts(date)

      let y = date.getFullYear()
      let m = date.getMonth() + 1
      let d = date.getDate()
      let h24 = date.getHours()
      let min = date.getMinutes()
      let sec = date.getSeconds()

      for (const part of parts) {
        const num = Number(part.value)
        if (!Number.isFinite(num)) continue
        if (part.type === 'year') y = num
        else if (part.type === 'month') m = num
        else if (part.type === 'day') d = num
        else if (part.type === 'hour') h24 = num === 24 ? 0 : num
        else if (part.type === 'minute') min = num
        else if (part.type === 'second') sec = num
      }

      const period: 'AM' | 'PM' | null = use24h ? null : h24 >= 12 ? 'PM' : 'AM'
      const hDisplay = use24h ? h24 : h24 % 12 || 12

      return {
        hours: pad2(hDisplay),
        minutes: pad2(min),
        seconds: pad2(sec),
        period,
        hours24: h24,
        minutesNum: min,
        secondsNum: sec,
        ymd: { y, m, d },
        dateKey: `${y}-${m}-${d}`,
      }
    } catch {
      // Fall back to local time if Intl timezone formatting fails
    }
  }

  const localParts = formatClockParts(date, use24h)
  const y = date.getFullYear()
  const m = date.getMonth() + 1
  const d = date.getDate()
  return {
    hours: localParts.hours,
    minutes: localParts.minutes,
    seconds: localParts.seconds,
    period: localParts.period,
    hours24: date.getHours(),
    minutesNum: localParts.minutesNum,
    secondsNum: localParts.secondsNum,
    ymd: { y, m, d },
    dateKey: `${y}-${m}-${d}`,
  }
}

const COPY: Record<
  LocaleId,
  {
    dateLocale: string
    settingsTitle: string
    settingsBtn: string
    styles: Record<ClockStyle, string>
    scaleLabel: string
    scales: Record<ScaleSize, string>
    timezoneLabel: string
    localTimezone: string
    use24h: string
    showSeconds: string
    showDate: string
    showTimezone: string
    blinkColon: string
    keepAwake: string
    dimMode: string
    dimShort: string
    darkModeShort: string
    lightModeShort: string
    wakeActive: string
    captionLabel: string
    captionPlaceholder: string
    fullscreen: string
    nativeFullscreen: string
    rotateLandscape: string
    exitFullscreen: string
    copyLink: string
    copiedLink: string
    shortcutsHint: string
    dayOfYear: (day: number, week: number) => string
    shadowSceneLabel: string
    shadowScenes: Record<ShadowPuppetScene, string>
    shadowChimeLabel: string
    shadowChimes: Record<ShadowPuppetChimeMode, string>
    shadowEyebrow: string
    shadowTitle: string
    shadowLead: string
    shadowReadHeading: string
    shadowReadScroll: string
    shadowReadBeads: string
    shadowWorksHeading: string
    shadowWorksHistory: string
    shadowWorksFaces: string
    shadowWorksTechnique: string
    shadowWorksInteract: string
    teletextEyebrow: string
    teletextTitle: string
    teletextLead: string
    teletextReadHeading: string
    teletextReadMosaic: string
    teletextReadHeader: string
    teletextWorksHeading: string
    teletextWorksHistory: string
    teletextWorksEncoding: string
    teletextWorksFastext: string
  }
> = {
  en: {
    dateLocale: 'en-US',
    settingsTitle: 'Clock Style & Options',
    settingsBtn: 'Settings',
    styles: {
      flip: 'Flip Card',
      digital: 'Digital Mono',
      editorial: 'Editorial Display',
      analog: 'Analog Dial',
      'shadow-puppet': 'Shadow Puppet',
      teletext: 'Teletext',
    },
    scaleLabel: 'Clock Size',
    scales: {
      compact: 'Standard',
      large: 'Large',
      giant: 'Giant',
    },
    timezoneLabel: 'Timezone',
    localTimezone: 'Local Time',
    use24h: '24-hour clock',
    showSeconds: 'Show seconds',
    showDate: 'Show date & weekday',
    showTimezone: 'Show timezone & week #',
    blinkColon: 'Pulse colon separator',
    keepAwake: 'Keep screen awake (Wake Lock)',
    dimMode: 'Night dim mode (bedside / studio)',
    dimShort: 'Dim',
    darkModeShort: 'Dark',
    lightModeShort: 'Light',
    wakeActive: 'Awake',
    captionLabel: 'Optional Banner / Room Label',
    captionPlaceholder: 'e.g. Deep Work · Exam Hall · Studio Desk',
    fullscreen: 'Fullscreen',
    nativeFullscreen: 'OS Fullscreen',
    rotateLandscape: 'Rotate',
    exitFullscreen: 'Exit Fullscreen',
    copyLink: 'Copy Link',
    copiedLink: 'Copied',
    shortcutsHint:
      'Double-click clock or press F for fullscreen · H to toggle HUD · Esc to exit · Alt+T / Alt+D to switch theme & dark mode',
    dayOfYear: (day, week) => `Day ${day} · Week ${week}`,
    shadowSceneLabel: 'Theatre Backdrop',
    shadowScenes: {
      pine: 'Pine & Crane',
      lotus: 'Lotus Pond',
      rain: 'Bamboo Rain',
    },
    shadowChimeLabel: 'Soundscape Cadence',
    shadowChimes: {
      off: 'Mute',
      rhythm: 'Bead + 10s Gong',
      gong: 'Every-Sec Gong',
      minute: 'Minute Gong',
    },
    shadowEyebrow: 'Theatre Notes',
    shadowTitle: 'Shadow Puppet Theatre',
    shadowLead:
      'Jewel-coloured leather puppets on a lamplit linen screen: a scholar holds up a scroll with the time, a crane strikes a gong every second, and a string of beads counts them off.',
    shadowReadHeading: 'How to read it',
    shadowReadScroll:
      'The scroll held up by the scholar shows hours on the upper line and minutes on the lower, with a live vermilion Twelve-Shichen earthly-branch seal (子–亥) in the lower-left corner; tap the scroll or enable date to reveal the traditional Shichen & date colophon.',
    shadowReadBeads:
      'The seconds are counted by the string of sixty beads across the top of the screen: each second the crane strikes the gong and one bead slides from the right-hand group to the left-hand group, so the number of beads on the left is the current second. Every tenth bead is a larger diamond, so the left group can be counted in tens. All the beads return to the right at the start of each minute.',
    shadowWorksHeading: 'How it works',
    shadowWorksHistory:
      'Chinese shadow play (piying, 皮影戏, “leather-shadow theatre”) was flourishing by the Song dynasty (960–1279) and was inscribed by UNESCO as Intangible Cultural Heritage in 2011. Puppets are cut from scraped, translucent hide dyed in clear red, green, yellow and black, pierced with fine openwork, joined at the limbs, and worked with thin rods against a backlit linen screen.',
    shadowWorksFaces:
      'Role types are recognisable by the cut of the face: young scholars and heroines usually have an “open” face cut away to a fine outline so the lamp shines through it, while cranes — symbols of long life — are beloved animal figures.',
    shadowWorksTechnique:
      'The puppets are drawn with translucent gradients and a multiply blend so the screen’s warm lamplight filters naturally through overlapping dyed leather; Night Dim tightens the lamp into an intimate lone candle glow, and three backdrops (Pine, Lotus Pond, Bamboo Rain) frame the stage.',
    shadowWorksInteract:
      'Interactive stage: glide your pointer to gently shift the rear oil lamp with parallax depth; click the bronze gong to strike it, the scroll or scholar to bow and toggle the Shichen colophon, the crane to flutter its wings, or the bead cord to pluck it.',
    teletextEyebrow: 'Everyday Objects & Signals',
    teletextTitle: 'Teletext Page',
    teletextLead:
      'A teletext page in forty-by-twenty-four character cells, eight colours and chunky block mosaics, with the time in the header row and a big mosaic clock filling the screen.',
    teletextReadHeading: 'How to read it',
    teletextReadMosaic:
      'The big cyan mosaic figures are the hour and minute on the 24-hour clock, and the smaller yellow pair below them the seconds.',
    teletextReadHeader:
      'As on real teletext, the time also sits at the right-hand end of the header row, in yellow: HH:MM:SS, after the page number and the date.',
    teletextWorksHeading: 'How it works',
    teletextWorksHistory:
      'Teletext hid pages of text in spare lines of the television signal’s vertical blanking interval. Launched by BBC Ceefax (1974) and ITV ORACLE under a shared British standard, each page held 24 rows of 40 character cells in eight RGB colours plus chunky 2×3 block mosaics.',
    teletextWorksEncoding:
      'This page is decoded cell by cell on those exact Level 1.0 rules: every colour or mode change occupies its own blank control cell, the banner uses double height and a “new background” code, and both clock numerals are packed from 2×3 mosaic blocks with CRT phosphor bloom and scan lines.',
    teletextWorksFastext:
      'Click the red, green, yellow, or cyan Fastext prompts on the bottom row (or remote buttons below) to switch live between P100 Clock, P101 Calendar, P200 World Time, and the P300 WST Test Card.',
  },
  'zh-CN': {
    dateLocale: 'zh-CN',
    settingsTitle: '时钟风格与选项',
    settingsBtn: '设置',
    styles: {
      flip: '翻页时钟',
      digital: '数字等宽',
      editorial: '主题衬线',
      analog: '指针表盘',
      'shadow-puppet': '皮影戏',
      teletext: '图文电视',
    },
    scaleLabel: '字号比例',
    scales: {
      compact: '标准',
      large: '大号',
      giant: '超大屏',
    },
    timezoneLabel: '显示时区',
    localTimezone: '本地时区',
    use24h: '24 小时制',
    showSeconds: '显示秒数',
    showDate: '显示日期与星期',
    showTimezone: '显示时区与周数',
    blinkColon: '冒号按秒律动',
    keepAwake: '防熄屏（保持屏幕常亮）',
    dimMode: '夜间柔光模式（床头 / 桌面）',
    dimShort: '柔光',
    darkModeShort: '深色',
    lightModeShort: '浅色',
    wakeActive: '防熄屏',
    captionLabel: '自定义顶部标语 / 场景标签',
    captionPlaceholder: '例如：专注自习中 · 考场计时 · 桌面时钟',
    fullscreen: '全屏',
    nativeFullscreen: '浏览器真全屏',
    rotateLandscape: '横屏',
    exitFullscreen: '退出全屏',
    copyLink: '直达链接',
    copiedLink: '已复制',
    shortcutsHint:
      '双击表盘或按 F 全屏切换 · H 隐藏/显示浮栏 · Esc 退出 · Alt+T / Alt+D 切换主题与深浅色',
    dayOfYear: (day, week) => `年内第 ${day} 天 · 第 ${week} 周`,
    shadowSceneLabel: '戏台景片',
    shadowScenes: {
      pine: '松鹤书院',
      lotus: '曲院荷塘',
      rain: '夜雨听竹',
    },
    shadowChimeLabel: '戏台声景节奏',
    shadowChimes: {
      off: '静音',
      rhythm: '拨珠 + 十秒小锣',
      gong: '逐秒铜锣',
      minute: '仅整分报锣',
    },
    shadowEyebrow: '戏台说明',
    shadowTitle: '皮影戏时钟 · Shadow Puppet Theatre',
    shadowLead:
      '油灯映照的麻布影窗上，宝石色调的透光皮影徐徐演时：书生高举卷轴示时分，仙鹤每秒轻击铜锣，影窗顶端的六十颗珠串随锣声逐一计秒。',
    shadowReadHeading: '如何读时',
    shadowReadScroll:
      '书生高举的竖幅卷轴上行为小时、下行为分钟，左下角朱红印章实时显示传统十二时辰（子至亥）；轻点卷轴或开启「显示日期」可在卷尾呈现时辰与日期落款。',
    shadowReadBeads:
      '秒数由影窗上方的一串六十颗珠子计数：每秒仙鹤轻啄铜锣，便有一颗珠子从右侧珠群滑向左侧，因此左侧珠子总数即当前秒数；每第十颗为较大的镂空菱形红珠，便于十进制一眼数清。每逢整分开始，全部珠子会顺滑回拨至右侧。',
    shadowWorksHeading: '皮影工艺与原理',
    shadowWorksHistory:
      '中国皮影戏自宋代（960–1279）已蔚然兴盛，并于 2011 年列入联合国教科文组织人类非物质文化遗产。影人以刮薄透光的驴、牛或羊皮刻制，施以明净的红、绿、黄、黑染料，精细镂空花纹，头、身与四肢以细线缀结，借颈杆与手杆紧贴背光麻布幕布操纵演出。',
    shadowWorksFaces:
      '影人行当可观脸谱雕法：青年书生与闺门旦多为「空脸」，脸部大面积镂空仅留秀逸线条，任灯光透亮面容；丹顶仙鹤寓意长寿祥瑞，亦是传统皮影中深受喜爱的瑞禽造型。',
    shadowWorksTechnique:
      '影人采用透光渐变与正片叠底（Multiply）叠加，还原染色薄皮对背后油灯暖光的滤色透亮；夜间柔光模式会收束灯芯，化作一盏暖红孤灯；支持「松鹤书院」「曲院荷塘」「夜雨听竹」三景切换。',
    shadowWorksInteract:
      '戏台微交互：移动光标可轻轻挪动幕后油灯并产生纵深视差；点击铜锣可手动敲响一记，点击书生或卷轴可作揖并切换时辰落款，点击仙鹤会展翅轻抖，轻点珠串可拨弦起波；逢刻钟与整点更有展翅报时演出。',
    teletextEyebrow: '日常物件与信号',
    teletextTitle: '图文电视页 · Teletext Page',
    teletextLead:
      '40×24 字符网格、8 种纯色与粗颗粒 2×3 块状马赛克构成的经典图文电视页面：顶栏实时滚动报时，醒目的青色与黄色马赛克大时钟铺满显像管屏幕。',
    teletextReadHeading: '如何读时',
    teletextReadMosaic:
      '画面中央巨大的青色马赛克数字为 24 小时制的小时与分钟，下方稍小的黄色马赛克数字为秒数。',
    teletextReadHeader:
      '与真实图文电视一样，屏幕最顶端标题行最右侧也以黄色显示实时 HH:MM:SS，紧随页码、频道名与日期之后。',
    teletextWorksHeading: '技术原理与复古规则',
    teletextWorksHistory:
      '图文电视（Teletext）将文本页面藏在模拟电视信号场消隐期（VBI）的空闲扫描行中。1974 年 BBC Ceefax 与 ITV ORACLE 依英国标准先后开播：每页固定 24 行 × 40 字符格，仅含红、绿、黄、蓝、品红、青、白与黑 8 色，图形由每格切分为 2×3 像素块的马赛克拼出。',
    teletextWorksEncoding:
      '本页严格按 Level 1.0 串行控制码逐格解码：每次换色或切换图形模式都会真实占用一个空白字符格，横幅采用倍高（Double Height）与「新背景（New Background）」指令绘制，时钟大字与小字均由 2×3 马赛克块拼合，并叠加 CRT 显像管荧光辉光与扫描线。',
    teletextWorksFastext:
      '底行红、绿、黄、青四色提示对应遥控器 Fastext 快捷按键——可直接点击屏幕底行或下方彩色按键，在 P100 时钟、P101 日历年历、P200 世界时区与 P300 信号测试卡之间切换。',
  },
  ja: {
    dateLocale: 'ja-JP',
    settingsTitle: '時計スタイルとオプション',
    settingsBtn: '設定',
    styles: {
      flip: 'フリップ時計',
      digital: 'デジタル等幅',
      editorial: 'テーマ書体',
      analog: 'アナログ文字盤',
      'shadow-puppet': '皮影戯',
      teletext: 'テレテキスト',
    },
    scaleLabel: '表示サイズ',
    scales: {
      compact: '標準',
      large: '大',
      giant: '特大',
    },
    timezoneLabel: 'タイムゾーン',
    localTimezone: 'ローカル時刻',
    use24h: '24時間表記',
    showSeconds: '秒を表示',
    showDate: '日付・曜日を表示',
    showTimezone: 'タイムゾーン・週番号を表示',
    blinkColon: 'コロンを秒ごとに点滅',
    keepAwake: '画面スリープを防止',
    dimMode: 'ナイト減光モード（ベッドサイド向け）',
    dimShort: '減光',
    darkModeShort: 'ダーク',
    lightModeShort: 'ライト',
    wakeActive: 'スリープ防止',
    captionLabel: '任意のキャプション／見出し',
    captionPlaceholder: '例：集中タイム・自習室・デスクトップ時計',
    fullscreen: '全画面',
    nativeFullscreen: 'OS全画面',
    rotateLandscape: '横回転',
    exitFullscreen: '全画面終了',
    copyLink: 'リンクコピー',
    copiedLink: 'コピー済',
    shortcutsHint:
      '時計をダブルクリックまたは F キーで全画面切替 · H でUI表示切替 · Esc で終了 · Alt+T / Alt+D でテーマ・ダーク切替',
    dayOfYear: (day, week) => `年間 ${day} 日目 · 第 ${week} 週`,
    shadowSceneLabel: '舞台背景',
    shadowScenes: {
      pine: '松鶴書院',
      lotus: '曲院蓮池',
      rain: '夜雨聴竹',
    },
    shadowChimeLabel: 'サウンドのリズム',
    shadowChimes: {
      off: '消音',
      rhythm: '珠音 + 10秒小鑼',
      gong: '毎秒銅鑼',
      minute: '毎分のみ',
    },
    shadowEyebrow: '舞台解説',
    shadowTitle: '皮影戯クロック（中国影絵芝居）',
    shadowLead:
      '油灯に照らされた麻布の幕に宝石色の皮影が浮かぶ時計。書生が時刻の巻物を掲げ、鶴が毎秒銅鑼を打ち、上部の60個の珠が秒を数えます。',
    shadowReadHeading: '読み方',
    shadowReadScroll:
      '書生が掲げる巻物は上段が「時」、下段が「分」を示し、左下の朱印に伝統の十二時辰（子〜亥）が灯ります。巻物をクリックするか日付表示をオンにすると時辰と日付の落款が現れます。',
    shadowReadBeads:
      '秒は幕上部に張られた 60 個の珠で数えます。毎秒、鶴が銅鑼を打つと同時に右側の群から左側の群へ珠が 1 つ滑り、左側の珠の数が現在の秒を表します。10 個ごとに大きな菱形の赤い珠になっているため、10 単位で素早く読み取れ、毎分の始まりにすべて右側へ戻ります。',
    shadowWorksHeading: '仕組みと背景',
    shadowWorksHistory:
      '中国の皮影戯（ひえいぎ）は宋代（960–1279）にはすでに隆盛し、2011 年にユネスコ無形文化遺産に登録されました。薄く漉いた透光性の皮を赤・緑・黄・黒に染め、繊細な透かし彫りを施して関節を結び、細い操り棒で背後から照らされた布幕に押し当てて演じます。',
    shadowWorksFaces:
      '役柄は顔の彫りで見分けられます。若い書生は輪郭だけを残して光を通す「空顔（抜け彫り）」が特徴で、長寿の象徴である鶴も親しまれる題材です。',
    shadowWorksTechnique:
      '影絵は透過グラデーションと乗算ブレンド（Multiply）で描画され、夜間減光モードでは一灯の蝋燭のように温かく光が絞られます。「松鶴書院」「曲院蓮池」「夜雨聴竹」の三景を切り替えられます。',
    shadowWorksInteract:
      'インタラクティブ舞台：ポインタを動かすと背後の油灯が視差とともに揺れ、銅鑼をクリックすると打ち鳴らせます。巻物や書生、鶴、珠の紐もクリックに反応します。',
    teletextEyebrow: '日常のモノと信号',
    teletextTitle: 'テレテキスト・ページ（文字多重放送）',
    teletextLead:
      '40×24 文字セル、8 色パレット、2×3 ブロックモザイクで組まれた文字放送ページ。ヘッダー行と画面中央の大きなモザイク時計が秒ごとに時を刻みます。',
    teletextReadHeading: '読み方',
    teletextReadMosaic:
      '中央の大きなシアン色のモザイク数字が 24 時間表記の「時・分」、その下の小さな黄色の数字が「秒」を示します。',
    teletextReadHeader:
      '実際のテレテキストと同様に、最上段ヘッダー行の右端にもページ番号と日付に続いて黄色の HH:MM:SS が表示されます。',
    teletextWorksHeading: '仕組み',
    teletextWorksHistory:
      'テレテキストはアナログ放送の垂直帰線消去期間（VBI）の空き走査線に文字情報を乗せる技術で、1974 年の BBC Ceefax や ITV ORACLE で広まりました。1 画面は 40 桁×24 行・8 色固定で、図形は 1 セルを 2×3 に分割したモザイク文字で描かれます。',
    teletextWorksEncoding:
      'この画面は Level 1.0 のシリアル制御コード規則どおりに 1 セルずつ復号しています。色切替は必ず空白 1 セルを消費し、見出しバナーは倍角（Double Height）と New Background 制御で構成され、ブラウン管風の蛍光グロウと走査線を重ねています。',
    teletextWorksFastext:
      '最下段の赤・緑・黄・シアンの Fastext 行（または下のカラーボタン）をクリックすると、P100 時計・P101 カレンダー・P200 世界時計・P300 テストカードを切り替えられます。',
  },
}

function FlipUnit({
  value,
  subLabel,
  isFullscreen,
  scale,
  showSeconds,
}: {
  value: string
  subLabel?: string | null
  isFullscreen: boolean
  scale: ScaleSize
  showSeconds: boolean
}) {
  const sizeClass = isFullscreen
    ? showSeconds
      ? scale === 'giant'
        ? 'h-[clamp(4.8rem,22vw,22rem)] w-[clamp(4.1rem,22vw,19.5rem)] text-[clamp(2.3rem,12vw,13rem)]'
        : scale === 'large'
          ? 'h-[clamp(4.5rem,18.5vw,17.5rem)] w-[clamp(3.9rem,19.5vw,15.5rem)] text-[clamp(2.1rem,10vw,10rem)]'
          : 'h-[clamp(4.2rem,15vw,13rem)] w-[clamp(3.7rem,16.5vw,11.5rem)] text-[clamp(1.9rem,8vw,7.4rem)]'
      : scale === 'giant'
        ? 'h-[clamp(6.8rem,30vw,26rem)] w-[clamp(6.2rem,34vw,23rem)] text-[clamp(3.6rem,18vw,15.5rem)]'
        : scale === 'large'
          ? 'h-[clamp(6rem,25vw,20rem)] w-[clamp(5.4rem,29vw,18rem)] text-[clamp(3.1rem,14.5vw,12rem)]'
          : 'h-[clamp(5.2rem,19vw,14.5rem)] w-[clamp(4.8rem,23vw,13rem)] text-[clamp(2.6rem,10.5vw,8.5rem)]'
    : showSeconds
      ? scale === 'giant'
        ? 'h-[clamp(5.2rem,19vw,10rem)] w-[clamp(4.5rem,22vw,9rem)] text-[clamp(2.4rem,10.5vw,4.5rem)] lg:h-[clamp(7.5rem,20svh,13.5rem)] lg:w-[clamp(6.5rem,17.5svh,12rem)] lg:text-[clamp(3.6rem,11svh,7.2rem)]'
        : scale === 'large'
          ? 'h-[clamp(4.8rem,17vw,8.5rem)] w-[clamp(4.2rem,20vw,7.6rem)] text-[clamp(2.1rem,9vw,3.75rem)] lg:h-[clamp(6.5rem,17svh,11.5rem)] lg:w-[clamp(5.6rem,15svh,10rem)] lg:text-[clamp(3rem,9svh,6rem)]'
          : 'h-[clamp(4.4rem,15vw,7rem)] w-[clamp(3.9rem,18vw,6.2rem)] text-[clamp(1.85rem,7.5vw,3rem)] lg:h-[clamp(5.5rem,14svh,9rem)] lg:w-[clamp(4.8rem,12.5svh,8rem)] lg:text-[clamp(2.5rem,7svh,4.5rem)]'
      : scale === 'giant'
        ? 'h-[clamp(6.5rem,24vw,10.5rem)] w-[clamp(5.8rem,28vw,9.5rem)] text-[clamp(3.2rem,13vw,4.8rem)] lg:h-[clamp(9rem,26svh,16rem)] lg:w-[clamp(8rem,23svh,14.5rem)] lg:text-[clamp(4.5rem,14svh,8.8rem)]'
        : scale === 'large'
          ? 'h-[clamp(5.8rem,21vw,9rem)] w-[clamp(5.2rem,24vw,8rem)] text-[clamp(2.8rem,11vw,4rem)] lg:h-[clamp(7.5rem,22svh,13.5rem)] lg:w-[clamp(6.6rem,19svh,12rem)] lg:text-[clamp(3.6rem,11.5svh,7.2rem)]'
          : 'h-[clamp(5rem,18vw,7.2rem)] w-[clamp(4.6rem,21vw,6.5rem)] text-[clamp(2.3rem,9vw,3.2rem)] lg:h-[clamp(6.2rem,17svh,10.5rem)] lg:w-[clamp(5.5rem,15svh,9.2rem)] lg:text-[clamp(2.9rem,8.8svh,5.4rem)]'

  return (
    <div
      className={cn(
        'relative flex shrink-0 items-center justify-center overflow-hidden border-2 border-[var(--pt-border-strong)] bg-[var(--pt-surface-elevated)] pt-mono font-bold tabular-nums text-[var(--pt-ink)] shadow-sm',
        sizeClass,
      )}
      style={{ borderRadius: 'var(--pt-radius-card)' }}
    >
      {/* Top subtle shade */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-[var(--pt-ink)] opacity-[0.04]"
      />
      {/* Classic Split-Flap Center Seam */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-1/2 z-10 h-[2px] -translate-y-1/2 bg-[var(--pt-border)] opacity-70"
      />
      <span className="relative z-0 leading-none">{value}</span>
      {subLabel && (
        <span className="absolute top-1.5 left-1.5 z-20 pt-mono text-[0.75rem] leading-none font-bold tracking-widest text-[var(--pt-accent)] sm:top-2 sm:left-2.5 sm:text-xs">
          {subLabel}
        </span>
      )}
    </div>
  )
}

function AnalogFace({
  hours24,
  minutes,
  seconds,
  showSeconds,
  isFullscreen,
  scale,
}: {
  hours24: number
  minutes: number
  seconds: number
  showSeconds: boolean
  isFullscreen: boolean
  scale: ScaleSize
}) {
  const m = minutes + seconds / 60
  const h = (hours24 % 12) + m / 60

  const hourAngle = h * 30
  const minAngle = m * 6
  const secAngle = seconds * 6

  const dialSizeClass = isFullscreen
    ? scale === 'giant'
      ? 'h-[min(82dvh,88vw)] w-[min(82dvh,88vw)]'
      : scale === 'large'
        ? 'h-[min(70dvh,82vw)] w-[min(70dvh,82vw)]'
        : 'h-[min(56dvh,72vw)] w-[min(56dvh,72vw)]'
    : scale === 'giant'
      ? 'h-72 w-72 sm:h-80 sm:w-80 lg:h-[clamp(280px,calc(100svh-24rem),420px)] lg:w-[clamp(280px,calc(100svh-24rem),420px)]'
      : scale === 'large'
        ? 'h-60 w-60 sm:h-72 sm:w-72 lg:h-[clamp(250px,calc(100svh-26rem),360px)] lg:w-[clamp(250px,calc(100svh-26rem),360px)]'
        : 'h-48 w-48 sm:h-56 sm:w-56 lg:h-[clamp(210px,calc(100svh-30rem),280px)] lg:w-[clamp(210px,calc(100svh-30rem),280px)]'

  return (
    <svg
      viewBox="0 0 240 240"
      className={cn('select-none', dialSizeClass)}
      role="img"
      aria-label={`${pad2(hours24)}:${pad2(minutes)}`}
    >
      <circle
        cx="120"
        cy="120"
        r="112"
        fill="var(--pt-surface-elevated)"
        stroke="var(--pt-border-strong)"
        strokeWidth="3"
      />
      <circle
        cx="120"
        cy="120"
        r="104"
        fill="none"
        stroke="var(--pt-border-subtle)"
        strokeWidth="1"
      />
      {ANALOG_TICKS.map((tick) => (
        <line
          key={tick.index}
          x1={tick.x1}
          y1={tick.y1}
          x2={tick.x2}
          y2={tick.y2}
          stroke={tick.major ? 'var(--pt-ink)' : 'var(--pt-ink-muted)'}
          strokeWidth={tick.major ? 2.6 : 1}
          strokeLinecap="square"
        />
      ))}
      {/* Hour Hand */}
      <line
        x1="120"
        y1="120"
        x2="120"
        y2="62"
        stroke="var(--pt-ink)"
        strokeWidth="5"
        strokeLinecap="round"
        transform={`rotate(${hourAngle} 120 120)`}
      />
      {/* Minute Hand */}
      <line
        x1="120"
        y1="120"
        x2="120"
        y2="38"
        stroke="var(--pt-ink)"
        strokeWidth="3.2"
        strokeLinecap="round"
        transform={`rotate(${minAngle} 120 120)`}
      />
      {/* Second Hand */}
      {showSeconds && (
        <g transform={`rotate(${secAngle} 120 120)`}>
          <line
            x1="120"
            y1="138"
            x2="120"
            y2="28"
            stroke="var(--pt-accent)"
            strokeWidth="1.8"
          />
        </g>
      )}
      <circle cx="120" cy="120" r="5" fill="var(--pt-accent)" />
    </svg>
  )
}

export function FullscreenClockTool() {
  const copy = useLocalizedCopy(COPY)
  const { resolvedColorMode, toggleDarkMode } = useTheme()
  const stageRef = useRef<HTMLDivElement>(null)
  const hudRef = useRef<HTMLDivElement>(null)
  const hudHoveredRef = useRef(false)
  const hudFocusedRef = useRef(false)
  const hideTimerRef = useRef<number | null>(null)

  const [now, setNow] = useState<Date | null>(null)
  const [hydrated, setHydrated] = useState(false)
  const [style, setStyle] = useState<ClockStyle>(DEFAULT_PREFS.style)
  const [scale, setScale] = useState<ScaleSize>(DEFAULT_PREFS.scale)
  const [use24h, setUse24h] = useState(DEFAULT_PREFS.use24h)
  const [showSeconds, setShowSeconds] = useState(DEFAULT_PREFS.showSeconds)
  const [showDate, setShowDate] = useState(DEFAULT_PREFS.showDate)
  const [showTimezone, setShowTimezone] = useState(DEFAULT_PREFS.showTimezone)
  const [blinkColon, setBlinkColon] = useState(DEFAULT_PREFS.blinkColon)
  const [keepAwake, setKeepAwake] = useState(DEFAULT_PREFS.keepAwake)
  const [caption, setCaption] = useState(DEFAULT_PREFS.caption)
  const [timeZone, setTimeZone] = useState<TimeZoneOption>(DEFAULT_PREFS.timeZone)
  const [dimMode, setDimMode] = useState(DEFAULT_PREFS.dimMode)
  const [shadowScene, setShadowScene] = useState<ShadowPuppetScene>(
    DEFAULT_PREFS.shadowScene,
  )
  const [chimeMode, setChimeMode] = useState<ShadowPuppetChimeMode>('off')
  const [teletextPage, setTeletextPage] = useState<TeletextPageId>('100')
  const [rotateLandscape, setRotateLandscape] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [linkCopied, setLinkCopied] = useState(false)
  const [controlsVisible, setControlsVisible] = useState(true)
  const openedViaUrlRef = useRef(false)
  const copyFeedbackTimerRef = useRef<number | null>(null)

  const handleSelectChimeMode = useCallback((next: ShadowPuppetChimeMode) => {
    if (next !== 'off') {
      unlockGongAudio()
    }
    setChimeMode(next)
  }, [])

  const onGongButtonClick = useCallback(() => {
    const idx = SHADOW_PUPPET_CHIME_MODES.indexOf(chimeMode)
    const next =
      SHADOW_PUPPET_CHIME_MODES[(idx + 1) % SHADOW_PUPPET_CHIME_MODES.length] ??
      'off'
    if (next !== 'off') {
      unlockGongAudio()
    }
    setChimeMode(next)
  }, [chimeMode])

  const onCycleShadowScene = useCallback(() => {
    setShadowScene((prev) => {
      const idx = SHADOW_PUPPET_SCENES.indexOf(prev)
      return SHADOW_PUPPET_SCENES[(idx + 1) % SHADOW_PUPPET_SCENES.length] ?? 'pine'
    })
  }, [])

  const fullscreen = useFullscreenStage(stageRef)
  const wakeLock = useWakeLock(keepAwake)

  // Hydrate saved clock preferences on mount, then apply URL query parameter overrides (?style=...&fullscreen=1)
  useEffect(() => {
    const loaded = sanitizePreferences(safeLoadStorage<unknown>(STORAGE_KEY, null))
    const urlOverrides =
      typeof window !== 'undefined'
        ? parseClockUrlOverrides(window.location.search)
        : { hasAny: false, prefs: {}, autoFullscreen: false }

    openedViaUrlRef.current = urlOverrides.hasAny
    const merged: ClockPreferences = {
      ...loaded,
      ...urlOverrides.prefs,
    }

    setStyle(merged.style)
    setScale(merged.scale)
    setUse24h(merged.use24h)
    setShowSeconds(merged.showSeconds)
    setShowDate(merged.showDate)
    setShowTimezone(merged.showTimezone)
    setBlinkColon(merged.blinkColon)
    setKeepAwake(merged.keepAwake)
    setCaption(merged.caption)
    setTimeZone(merged.timeZone)
    setDimMode(merged.dimMode)
    setShadowScene(merged.shadowScene)
    if (urlOverrides.teletextPage) {
      setTeletextPage(urlOverrides.teletextPage)
    }
    setHydrated(true)

    if (urlOverrides.autoFullscreen) {
      fullscreen.enterPseudo()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Persist clock preferences (skip overwriting user's saved defaults on initial kiosk/share URL load)
  useEffect(() => {
    if (!hydrated) return
    if (openedViaUrlRef.current) {
      openedViaUrlRef.current = false
      return
    }
    const prefs: ClockPreferences = {
      style,
      scale,
      use24h,
      showSeconds,
      showDate,
      showTimezone,
      blinkColon,
      keepAwake,
      caption,
      timeZone,
      dimMode,
      shadowScene,
    }
    safeSaveStorage(STORAGE_KEY, prefs)
  }, [
    hydrated,
    style,
    scale,
    use24h,
    showSeconds,
    showDate,
    showTimezone,
    blinkColon,
    keepAwake,
    caption,
    timeZone,
    dimMode,
    shadowScene,
  ])

  useEffect(() => {
    return () => {
      if (copyFeedbackTimerRef.current !== null) {
        window.clearTimeout(copyFeedbackTimerRef.current)
        copyFeedbackTimerRef.current = null
      }
    }
  }, [])

  const handleCopyFullscreenLink = useCallback(() => {
    if (typeof window === 'undefined') return
    const params = new URLSearchParams()
    params.set('style', style)
    params.set('fullscreen', '1')
    if (scale !== DEFAULT_PREFS.scale) params.set('scale', scale)
    if (timeZone !== DEFAULT_PREFS.timeZone) params.set('tz', timeZone)
    if (dimMode) params.set('dim', '1')
    if (style === 'shadow-puppet' && shadowScene !== DEFAULT_PREFS.shadowScene) {
      params.set('scene', shadowScene)
    }
    if (style === 'teletext' && teletextPage !== '100') {
      params.set('page', teletextPage)
    }
    if (!use24h) params.set('24h', '0')
    if (!showSeconds) params.set('seconds', '0')
    if (!showDate) params.set('date', '0')
    if (!showTimezone && style !== 'shadow-puppet') params.set('info', '0')
    if (blinkColon && style !== 'shadow-puppet') params.set('blink', '1')
    if (caption.trim()) params.set('caption', caption.trim())

    const url = `${window.location.origin}${window.location.pathname}?${params.toString()}`
    const markCopied = () => {
      trackToolOutput('copy')
      setLinkCopied(true)
      if (copyFeedbackTimerRef.current !== null) {
        window.clearTimeout(copyFeedbackTimerRef.current)
      }
      copyFeedbackTimerRef.current = window.setTimeout(() => {
        setLinkCopied(false)
        copyFeedbackTimerRef.current = null
      }, 2000)
    }

    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      void navigator.clipboard.writeText(url).then(markCopied).catch(() => {})
    } else {
      try {
        const ta = document.createElement('textarea')
        ta.value = url
        ta.style.position = 'fixed'
        ta.style.opacity = '0'
        document.body.appendChild(ta)
        ta.select()
        document.execCommand('copy')
        document.body.removeChild(ta)
        markCopied()
      } catch {
        // ignore copy errors
      }
    }
  }, [
    style,
    scale,
    timeZone,
    dimMode,
    shadowScene,
    teletextPage,
    use24h,
    showSeconds,
    showDate,
    showTimezone,
    blinkColon,
    caption,
  ])

  // Client-only live ticker — only updates state when the displayed second (or minute) changes
  const needSecondTick = showSeconds || blinkColon
  useEffect(() => {
    const stepMs = needSecondTick ? 1000 : 60_000
    const initial = Date.now()
    let lastBucket = Math.floor(initial / stepMs)
    setNow(new Date(initial))

    const id = window.setInterval(() => {
      const currentMs = Date.now()
      const bucket = Math.floor(currentMs / stepMs)
      if (bucket !== lastBucket) {
        lastBucket = bucket
        setNow(new Date(currentMs))
      }
    }, 250)
    return () => window.clearInterval(id)
  }, [needSecondTick])

  const scheduleHudHide = useCallback(() => {
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current)
      hideTimerRef.current = null
    }
    if (hudHoveredRef.current || hudFocusedRef.current) return
    hideTimerRef.current = window.setTimeout(() => {
      if (!hudHoveredRef.current && !hudFocusedRef.current) {
        setControlsVisible(false)
      }
    }, 2600)
  }, [])

  // Auto-hide fullscreen HUD when idle; wake on pointer/touch/keyboard and pause while HUD is hovered/focused
  useEffect(() => {
    if (!fullscreen.isFullscreen) {
      if (hideTimerRef.current !== null) {
        window.clearTimeout(hideTimerRef.current)
        hideTimerRef.current = null
      }
      hudHoveredRef.current = false
      hudFocusedRef.current = false
      setControlsVisible(true)
      setRotateLandscape(false)
      return
    }

    const wakeHud = (e?: Event) => {
      if (
        e instanceof KeyboardEvent &&
        e.key.toLowerCase() === 'h' &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey &&
        !isTypingTarget(e.target)
      ) {
        return
      }
      setControlsVisible(true)
      scheduleHudHide()
    }

    scheduleHudHide()
    window.addEventListener('mousemove', wakeHud)
    window.addEventListener('pointerdown', wakeHud)
    window.addEventListener('touchstart', wakeHud)
    window.addEventListener('keydown', wakeHud)
    return () => {
      if (hideTimerRef.current !== null) {
        window.clearTimeout(hideTimerRef.current)
        hideTimerRef.current = null
      }
      window.removeEventListener('mousemove', wakeHud)
      window.removeEventListener('pointerdown', wakeHud)
      window.removeEventListener('touchstart', wakeHud)
      window.removeEventListener('keydown', wakeHud)
    }
  }, [fullscreen.isFullscreen, scheduleHudHide])

  // Keep hidden fullscreen HUD non-interactive via `inert`
  useEffect(() => {
    const el = hudRef.current as (HTMLDivElement & { inert?: boolean }) | null
    if (!el) return
    el.inert = fullscreen.isFullscreen && !controlsVisible
  }, [fullscreen.isFullscreen, controlsVisible])

  // Keyboard F to enter native OS fullscreen; H to cleanly hide/show fullscreen HUD
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target) || e.metaKey || e.ctrlKey || e.altKey) return
      const key = e.key.toLowerCase()
      if (key === 'f') {
        e.preventDefault()
        if (fullscreen.isPseudoFullscreen && !fullscreen.isNativeFullscreen) {
          void fullscreen.enter()
        } else {
          fullscreen.toggle()
        }
      } else if (key === 'h' && fullscreen.isFullscreen) {
        e.preventDefault()
        if (hideTimerRef.current !== null) {
          window.clearTimeout(hideTimerRef.current)
          hideTimerRef.current = null
        }
        setControlsVisible((v) => !v)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [fullscreen])

  const clockData = useMemo(
    () => (now ? getClockDataInTimeZone(now, use24h, timeZone) : null),
    [now, use24h, timeZone],
  )

  const dateKey = clockData?.dateKey ?? ''
  const ymdY = clockData?.ymd.y ?? 0
  const ymdM = clockData?.ymd.m ?? 0
  const ymdD = clockData?.ymd.d ?? 0

  const dateLine = useMemo(() => {
    if (!dateKey || !ymdY) return ''
    try {
      const anchor = new Date(Date.UTC(ymdY, ymdM - 1, ymdD, 12, 0, 0))
      return new Intl.DateTimeFormat(copy.dateLocale, {
        timeZone: 'UTC',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        weekday: 'long',
      }).format(anchor)
    } catch {
      return `${ymdY}-${pad2(ymdM)}-${pad2(ymdD)}`
    }
  }, [dateKey, ymdY, ymdM, ymdD, copy.dateLocale])

  const tzInfo = useMemo(() => {
    if (!dateKey || !ymdY) return { tz: '', summary: '' }
    let resolvedTz = timeZone === 'local' ? 'Local' : timeZone
    if (timeZone === 'local') {
      try {
        resolvedTz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Local'
      } catch {
        resolvedTz = 'Local'
      }
    }
    const { dayOfYear, isoWeek } = getIsoWeekAndDayOfYear({
      y: ymdY,
      m: ymdM,
      d: ymdD,
    })
    return { tz: resolvedTz, summary: copy.dayOfYear(dayOfYear, isoWeek) }
  }, [dateKey, ymdY, ymdM, ymdD, timeZone, copy])

  const colonOpacity =
    blinkColon && clockData && clockData.secondsNum % 2 === 1
      ? 'opacity-25'
      : 'opacity-100'

  const hasPeriod = !use24h
  const digitalSizeClass = fullscreen.isFullscreen
    ? showSeconds
      ? hasPeriod
        ? scale === 'giant'
          ? 'text-[clamp(2.8rem,14vw,18rem)]'
          : scale === 'large'
            ? 'text-[clamp(2.4rem,11.5vw,14rem)]'
            : 'text-[clamp(2rem,8.8vw,10rem)]'
        : scale === 'giant'
          ? 'text-[clamp(3.2rem,16.5vw,21rem)]'
          : scale === 'large'
            ? 'text-[clamp(2.6rem,13vw,16rem)]'
            : 'text-[clamp(2.2rem,10vw,11.5rem)]'
      : hasPeriod
        ? scale === 'giant'
          ? 'text-[clamp(3.8rem,18vw,22rem)]'
          : scale === 'large'
            ? 'text-[clamp(3.2rem,14.5vw,16.5rem)]'
            : 'text-[clamp(2.6rem,11vw,12rem)]'
        : scale === 'giant'
          ? 'text-[clamp(4.5rem,24vw,26rem)]'
          : scale === 'large'
            ? 'text-[clamp(3.8rem,19vw,19.5rem)]'
            : 'text-[clamp(3rem,14vw,14rem)]'
    : showSeconds
      ? hasPeriod
        ? scale === 'giant'
          ? 'text-[clamp(2.1rem,8.5vw,5.4rem)] lg:text-[clamp(3.6rem,11.5svh,8rem)]'
          : scale === 'large'
            ? 'text-[clamp(1.9rem,7.5vw,4.5rem)] lg:text-[clamp(3rem,9.5svh,6.6rem)]'
            : 'text-[clamp(1.7rem,6vw,3.6rem)] lg:text-[clamp(2.5rem,7.5svh,5rem)]'
        : scale === 'giant'
          ? 'text-[clamp(2.4rem,9.5vw,6.2rem)] lg:text-[clamp(4.2rem,13.5svh,9.5rem)]'
          : scale === 'large'
            ? 'text-[clamp(2.1rem,8vw,5rem)] lg:text-[clamp(3.5rem,11svh,7.6rem)]'
            : 'text-[clamp(1.85rem,6.5vw,3.8rem)] lg:text-[clamp(2.8rem,8.5svh,5.6rem)]'
      : scale === 'giant'
        ? 'text-[clamp(3rem,12vw,6.8rem)] lg:text-[clamp(5.2rem,17svh,11.5rem)]'
        : scale === 'large'
          ? 'text-[clamp(2.6rem,10vw,5.5rem)] lg:text-[clamp(4.2rem,13.5svh,9rem)]'
          : 'text-[clamp(2.2rem,8vw,4.2rem)] lg:text-[clamp(3.4rem,10.5svh,6.8rem)]'

  const handleStageDoubleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null
    if (target?.closest('button, input, select, a, [data-clock-hud="true"]')) {
      return
    }
    if (fullscreen.isPseudoFullscreen && !fullscreen.isNativeFullscreen) {
      void fullscreen.enter()
    } else {
      fullscreen.toggle()
    }
  }

  const isFullBleedStyle = style === 'shadow-puppet' || style === 'teletext'

  return (
    <div className="space-y-3">
      {/* Live Clock Stage */}
      <div
        ref={stageRef}
        onDoubleClick={handleStageDoubleClick}
        style={fullscreen.isFullscreen ? { containerType: 'size' } : undefined}
        className={cn(
          fullscreen.isFullscreen
            ? isFullBleedStyle
              ? style === 'shadow-puppet'
                ? 'fixed inset-0 z-[9999] flex flex-col items-center justify-center overflow-hidden bg-[#1b110b] p-0'
                : 'fixed inset-0 z-[9999] flex flex-col items-center justify-center overflow-hidden bg-[#000000] p-0'
              : 'fixed inset-0 z-[9999] flex flex-col items-center justify-center overflow-hidden bg-[var(--pt-bg)] px-[max(0.75rem,env(safe-area-inset-left))] py-[max(0.75rem,env(safe-area-inset-top))] sm:p-8'
            : 'lg:flex lg:min-h-[calc(100svh-12.5rem)] lg:flex-col',
          fullscreen.isFullscreen && !controlsVisible && 'cursor-none',
        )}
      >
        {/* Fullscreen Floating Bottom HUD (compact single-scroll tabs + sleek action row on mobile) */}
        {fullscreen.isFullscreen && (
          <div
            ref={hudRef}
            data-clock-hud="true"
            aria-hidden={!controlsVisible}
            onMouseEnter={() => {
              hudHoveredRef.current = true
              if (hideTimerRef.current !== null) {
                window.clearTimeout(hideTimerRef.current)
                hideTimerRef.current = null
              }
            }}
            onMouseLeave={() => {
              hudHoveredRef.current = false
              scheduleHudHide()
            }}
            onFocusCapture={() => {
              hudFocusedRef.current = true
              setControlsVisible(true)
              if (hideTimerRef.current !== null) {
                window.clearTimeout(hideTimerRef.current)
                hideTimerRef.current = null
              }
            }}
            onBlurCapture={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                hudFocusedRef.current = false
                scheduleHudHide()
              }
            }}
            className={cn(
              'fixed inset-x-0 bottom-[max(0.6rem,env(safe-area-inset-bottom))] z-20 flex items-center justify-center px-2 transition-opacity duration-300 sm:bottom-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-4',
              controlsVisible ? 'opacity-100' : 'pointer-events-none opacity-0',
            )}
          >
            <div
              className={cn(
                'flex max-w-[calc(100vw-1rem)] flex-col items-center gap-1.5 px-2.5 py-1.5 sm:flex-row sm:flex-wrap sm:justify-center sm:px-3',
                style === 'shadow-puppet'
                  ? 'rounded-2xl border border-[#7c502b]/65 bg-[#1b110b]/90 text-[#f3dfb8] shadow-[0_12px_36px_rgba(10,5,2,0.65)] backdrop-blur-md'
                  : 'pt-panel',
              )}
            >
              <div className="flex w-full items-center gap-1 overflow-x-auto pb-0.5 sm:w-auto sm:flex-wrap sm:overflow-visible sm:pb-0">
                {CLOCK_STYLES.map((s) => (
                  <button
                    key={s}
                    type="button"
                    aria-pressed={style === s}
                    onClick={() => setStyle(s)}
                    data-active={style === s ? 'true' : 'false'}
                    className={cn(
                      'shrink-0 whitespace-nowrap px-2 py-1 text-xs sm:px-2.5',
                      style === 'shadow-puppet'
                        ? cn(
                            'rounded-lg transition-colors',
                            style === s
                              ? 'bg-[#a82d22] font-medium text-[#fff4d8]'
                              : 'text-[#d9be92]/80 hover:bg-[#342014] hover:text-[#f8e9c9]',
                          )
                        : 'pt-tab',
                    )}
                  >
                    {copy.styles[s]}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center justify-center gap-1">
                {style === 'shadow-puppet' && (
                  <ToolButton
                    variant="ghost"
                    size="sm"
                    onClick={onCycleShadowScene}
                    className="border-[#7c502b]/45 text-[#f3dfb8] hover:bg-[#342014]"
                  >
                    <span>{copy.shadowScenes[shadowScene]}</span>
                  </ToolButton>
                )}
                {style === 'shadow-puppet' && (
                  <ToolButton
                    variant={chimeMode !== 'off' ? 'secondary' : 'ghost'}
                    size="sm"
                    aria-pressed={chimeMode !== 'off'}
                    onClick={onGongButtonClick}
                    className={cn(
                      chimeMode !== 'off'
                        ? 'border-[#b9772c]/70 bg-[#4b2a14] text-[#fce7bc] hover:bg-[#5d351a]'
                        : 'border-[#7c502b]/45 text-[#f3dfb8] hover:bg-[#342014]',
                    )}
                  >
                    {chimeMode !== 'off' ? (
                      <Volume2 className="h-3.5 w-3.5" />
                    ) : (
                      <VolumeX className="h-3.5 w-3.5" />
                    )}
                    <span>{copy.shadowChimes[chimeMode]}</span>
                  </ToolButton>
                )}
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => setUse24h((v) => !v)}
                  className={cn(
                    style === 'shadow-puppet' &&
                      'border-[#7c502b]/45 text-[#f3dfb8] hover:bg-[#342014]',
                  )}
                >
                  {use24h ? '24H' : '12H'}
                </ToolButton>
                <ToolButton
                  variant={dimMode ? 'secondary' : 'ghost'}
                  size="sm"
                  aria-pressed={dimMode}
                  onClick={() => setDimMode((v) => !v)}
                  className={cn(
                    style === 'shadow-puppet' &&
                      (dimMode
                        ? 'border-[#b9772c]/70 bg-[#4b2a14] text-[#fce7bc] hover:bg-[#5d351a]'
                        : 'border-[#7c502b]/45 text-[#f3dfb8] hover:bg-[#342014]'),
                  )}
                >
                  <SunDim className="h-3.5 w-3.5" />
                  <span>{copy.dimShort}</span>
                </ToolButton>
                <ToolButton
                  variant={rotateLandscape ? 'secondary' : 'ghost'}
                  size="sm"
                  aria-pressed={rotateLandscape}
                  onClick={() => setRotateLandscape((v) => !v)}
                  className={cn(
                    'lg:hidden',
                    style === 'shadow-puppet' &&
                      'border-[#7c502b]/45 text-[#f3dfb8] hover:bg-[#342014]',
                  )}
                >
                  <RotateCw className="h-3.5 w-3.5" />
                  <span>{copy.rotateLandscape}</span>
                </ToolButton>
                {!isFullBleedStyle && (
                  <ToolButton
                    variant="ghost"
                    size="sm"
                    onClick={toggleDarkMode}
                  >
                    {resolvedColorMode === 'dark' ? (
                      <Sun className="h-3.5 w-3.5" />
                    ) : (
                      <Moon className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {resolvedColorMode === 'dark'
                        ? copy.lightModeShort
                        : copy.darkModeShort}
                    </span>
                  </ToolButton>
                )}
                {fullscreen.nativeSupported &&
                  fullscreen.isPseudoFullscreen &&
                  !fullscreen.isNativeFullscreen && (
                    <ToolButton
                      variant="secondary"
                      size="sm"
                      onClick={() => void fullscreen.enter()}
                      className={cn(
                        style === 'shadow-puppet' &&
                          'border-[#b9772c]/60 bg-[#3a2213] text-[#f8e6c2] hover:bg-[#4e2f1a]',
                      )}
                    >
                      <Maximize2 className="h-3.5 w-3.5" />
                      <span>{copy.nativeFullscreen}</span>
                    </ToolButton>
                  )}
                <ToolButton
                  variant="primary"
                  size="sm"
                  onClick={() => void fullscreen.exit()}
                  className={cn(
                    style === 'shadow-puppet' &&
                      'border-[#c53b2c] bg-[#a82d22] text-[#fff6e2] hover:bg-[#bf372b]',
                  )}
                >
                  <Minimize2 className="h-3.5 w-3.5" />
                  <span>{copy.exitFullscreen}</span>
                </ToolButton>
              </div>
            </div>
          </div>
        )}

        <div
          style={
            fullscreen.isFullscreen && rotateLandscape
              ? {
                  width: '100cqh',
                  height: '100cqw',
                  transform: 'rotate(90deg)',
                }
              : undefined
          }
          data-pt-tool-panel={!fullscreen.isFullscreen ? 'true' : undefined}
          className={cn(
            fullscreen.isFullscreen
              ? isFullBleedStyle
                ? 'relative flex h-full w-full shrink-0 flex-col items-center justify-center text-center'
                : 'flex h-full w-full shrink-0 max-w-none flex-col items-center justify-center text-center'
              : 'pt-panel p-4 sm:p-5 lg:flex lg:flex-1 lg:flex-col',
          )}
        >
          {!fullscreen.isFullscreen && (
            <>
              {/* Compact Single-Row Control Bar (Face Switcher on Left, Quick Actions + Settings + Fullscreen on Right) */}
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pt-border-subtle)] pb-2.5">
                <div className="inline-flex max-w-full items-center gap-0.5 overflow-x-auto rounded-[var(--pt-radius-pill)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-0.5">
                  {CLOCK_STYLES.map((s) => (
                    <button
                      key={s}
                      type="button"
                      aria-pressed={style === s}
                      onClick={() => setStyle(s)}
                      className={cn(
                        'shrink-0 cursor-pointer whitespace-nowrap rounded-[var(--pt-radius-pill)] px-2.5 py-1 text-xs font-semibold transition-colors',
                        style === s
                          ? 'bg-[var(--pt-ink)] text-[var(--pt-surface-elevated)]'
                          : 'text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
                      )}
                    >
                      {copy.styles[s]}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                  {keepAwake && wakeLock.active && (
                    <ToolBadge tone="success">{copy.wakeActive}</ToolBadge>
                  )}
                  {style === 'shadow-puppet' && (
                    <ToolButton
                      variant="ghost"
                      size="sm"
                      onClick={onCycleShadowScene}
                    >
                      <span>{copy.shadowScenes[shadowScene]}</span>
                    </ToolButton>
                  )}
                  {style === 'shadow-puppet' && (
                    <ToolButton
                      variant={chimeMode !== 'off' ? 'secondary' : 'ghost'}
                      size="sm"
                      aria-pressed={chimeMode !== 'off'}
                      onClick={onGongButtonClick}
                    >
                      {chimeMode !== 'off' ? (
                        <Volume2 className="h-3.5 w-3.5" />
                      ) : (
                        <VolumeX className="h-3.5 w-3.5" />
                      )}
                      <span>{copy.shadowChimes[chimeMode]}</span>
                    </ToolButton>
                  )}
                  <ToolButton
                    variant="ghost"
                    size="sm"
                    onClick={() => setUse24h((v) => !v)}
                    className="pt-mono"
                  >
                    {use24h ? '24H' : '12H'}
                  </ToolButton>
                  <ToolButton
                    variant={dimMode ? 'secondary' : 'ghost'}
                    size="sm"
                    aria-pressed={dimMode}
                    aria-label={copy.dimMode}
                    title={copy.dimMode}
                    onClick={() => setDimMode((v) => !v)}
                  >
                    <SunDim className="h-3.5 w-3.5" />
                  </ToolButton>
                  <ToolButton
                    variant="ghost"
                    size="sm"
                    onClick={handleCopyFullscreenLink}
                    title={copy.copyLink}
                  >
                    {linkCopied ? (
                      <Check className="h-3.5 w-3.5 text-emerald-500" />
                    ) : (
                      <Link2 className="h-3.5 w-3.5" />
                    )}
                    <span className="hidden sm:inline">
                      {linkCopied ? copy.copiedLink : copy.copyLink}
                    </span>
                  </ToolButton>
                  <ToolButton
                    variant={settingsOpen ? 'secondary' : 'ghost'}
                    size="sm"
                    aria-expanded={settingsOpen}
                    aria-label={copy.settingsBtn}
                    title={copy.settingsBtn}
                    onClick={() => setSettingsOpen((o) => !o)}
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5" />
                  </ToolButton>
                  <ToolButton
                    variant="primary"
                    size="sm"
                    onClick={fullscreen.toggle}
                  >
                    <Maximize2 className="h-3.5 w-3.5" />
                    <span>{copy.fullscreen}</span>
                  </ToolButton>
                </div>
              </div>

              {/* Progressive Settings Tray (toggled by header ⚙ icon) */}
              {settingsOpen && (
                <div className="mb-4 space-y-3.5 rounded-[var(--pt-radius-card)] border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] p-3.5 text-left">
                  <div className="flex items-center justify-between gap-2">
                    <span className="pt-label text-[var(--pt-ink-muted)]">
                      {copy.settingsTitle}
                    </span>
                    <button
                      type="button"
                      aria-label={copy.settingsBtn}
                      onClick={() => setSettingsOpen(false)}
                      className="cursor-pointer rounded-full p-1 text-[var(--pt-ink-muted)] transition-colors hover:text-[var(--pt-ink)]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                    <ToolField label={copy.scaleLabel} className="sm:col-span-4">
                      <div className="flex flex-wrap gap-1.5">
                        {SCALE_SIZES.map((sz) => (
                          <button
                            key={sz}
                            type="button"
                            aria-pressed={scale === sz}
                            onClick={() => setScale(sz)}
                            className={cn(
                              'cursor-pointer rounded-[var(--pt-radius-pill)] border px-2.5 py-1 text-xs font-semibold transition-colors',
                              scale === sz
                                ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] text-[var(--pt-accent)]'
                                : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-border-strong)] hover:text-[var(--pt-ink)]',
                            )}
                          >
                            {copy.scales[sz]}
                          </button>
                        ))}
                      </div>
                    </ToolField>

                    <ToolField label={copy.captionLabel} className="sm:col-span-5">
                      <ToolInput
                        size="sm"
                        value={caption}
                        maxLength={MAX_CAPTION_LENGTH}
                        onChange={(e) =>
                          setCaption(e.target.value.slice(0, MAX_CAPTION_LENGTH))
                        }
                        placeholder={copy.captionPlaceholder}
                      />
                    </ToolField>

                    <ToolField label={copy.timezoneLabel} className="sm:col-span-3">
                      <ToolSelect
                        size="sm"
                        value={timeZone}
                        onChange={(e) =>
                          setTimeZone(e.target.value as TimeZoneOption)
                        }
                        className="w-auto max-w-full"
                      >
                        {TIMEZONE_OPTIONS.map((tz) => (
                          <option key={tz} value={tz}>
                            {tz === 'local' ? copy.localTimezone : tz}
                          </option>
                        ))}
                      </ToolSelect>
                    </ToolField>
                  </div>

                  {style === 'shadow-puppet' && (
                    <div className="grid grid-cols-1 gap-3 border-t border-[var(--pt-border-subtle)] pt-3 sm:grid-cols-2">
                      <ToolField label={copy.shadowSceneLabel}>
                        <div className="flex flex-wrap gap-1.5">
                          {SHADOW_PUPPET_SCENES.map((sc) => (
                            <button
                              key={sc}
                              type="button"
                              aria-pressed={shadowScene === sc}
                              onClick={() => setShadowScene(sc)}
                              className={cn(
                                'cursor-pointer rounded-[var(--pt-radius-pill)] border px-2.5 py-1 text-xs font-semibold transition-colors',
                                shadowScene === sc
                                  ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] text-[var(--pt-accent)]'
                                  : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-border-strong)] hover:text-[var(--pt-ink)]',
                              )}
                            >
                              {copy.shadowScenes[sc]}
                            </button>
                          ))}
                        </div>
                      </ToolField>

                      <ToolField label={copy.shadowChimeLabel}>
                        <div className="flex flex-wrap gap-1.5">
                          {SHADOW_PUPPET_CHIME_MODES.map((cm) => (
                            <button
                              key={cm}
                              type="button"
                              aria-pressed={chimeMode === cm}
                              onClick={() => handleSelectChimeMode(cm)}
                              className={cn(
                                'cursor-pointer rounded-[var(--pt-radius-pill)] border px-2.5 py-1 text-xs font-semibold transition-colors',
                                chimeMode === cm
                                  ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] text-[var(--pt-accent)]'
                                  : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-border-strong)] hover:text-[var(--pt-ink)]',
                              )}
                            >
                              {copy.shadowChimes[cm]}
                            </button>
                          ))}
                        </div>
                      </ToolField>
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-2.5 border-t border-[var(--pt-border-subtle)] pt-3 sm:grid-cols-2 lg:grid-cols-3">
                    <ToolToggle
                      checked={use24h}
                      onChange={setUse24h}
                      label={copy.use24h}
                    />
                    <ToolToggle
                      checked={showSeconds}
                      onChange={setShowSeconds}
                      label={copy.showSeconds}
                    />
                    <ToolToggle
                      checked={showDate}
                      onChange={setShowDate}
                      label={copy.showDate}
                    />
                    {style !== 'shadow-puppet' && (
                      <ToolToggle
                        checked={showTimezone}
                        onChange={setShowTimezone}
                        label={copy.showTimezone}
                      />
                    )}
                    {style !== 'shadow-puppet' && (
                      <ToolToggle
                        checked={blinkColon}
                        onChange={setBlinkColon}
                        label={copy.blinkColon}
                      />
                    )}
                    <ToolToggle
                      checked={keepAwake}
                      onChange={setKeepAwake}
                      label={copy.keepAwake}
                    />
                    <ToolToggle
                      checked={dimMode}
                      onChange={setDimMode}
                      label={copy.dimMode}
                    />
                  </div>
                </div>
              )}
            </>
          )}

          <div
            className={cn(
              'flex w-full flex-col items-center justify-center transition-opacity duration-300',
              !fullscreen.isFullscreen && 'lg:my-auto',
              fullscreen.isFullscreen && isFullBleedStyle && 'h-full',
              dimMode && !isFullBleedStyle && 'opacity-45',
            )}
          >
            {/* Optional Room / Banner Caption */}
            {caption.trim() && !(fullscreen.isFullscreen && isFullBleedStyle) && (
              <div
                className={cn(
                  'pt-label mb-4 max-w-full break-words text-center tracking-[0.22em] text-[var(--pt-accent)]',
                  fullscreen.isFullscreen && 'mb-6 text-sm sm:text-base',
                )}
              >
                {caption.trim()}
              </div>
            )}

            {/* Quiet floating caption in full-bleed fullscreen mode (only when user sets a custom caption & HUD is hidden) */}
            {fullscreen.isFullscreen &&
              isFullBleedStyle &&
              caption.trim() &&
              !controlsVisible && (
                <div
                  className={cn(
                    'pointer-events-none absolute top-[max(0.75rem,env(safe-area-inset-top))] left-1/2 z-10 max-w-[88%] -translate-x-1/2 truncate text-center text-xs tracking-[0.2em] uppercase',
                    style === 'shadow-puppet'
                      ? 'font-serif text-[#f3dfb8]/85 drop-shadow-[0_1px_2px_rgba(20,10,4,0.85)]'
                      : 'pt-mono text-[#18f4ff]/85',
                    dimMode && 'opacity-50',
                  )}
                >
                  {caption.trim()}
                </div>
              )}

            {/* Clock Face */}
            <div
              className={cn(
                'flex w-full flex-col items-center justify-center',
                fullscreen.isFullscreen && isFullBleedStyle
                  ? 'h-full p-0'
                  : 'min-h-[190px] py-4 sm:py-6',
              )}
            >
              {style === 'shadow-puppet' ? (
                <ShadowPuppetClock
                  timeZone={timeZone}
                  scale={scale}
                  isFullscreen={fullscreen.isFullscreen}
                  fitViewport={!fullscreen.isFullscreen}
                  rotated90={fullscreen.isFullscreen && rotateLandscape}
                  dimMode={dimMode}
                  use24h={use24h}
                  showSeconds={showSeconds}
                  showDate={showDate}
                  gongSound={chimeMode !== 'off'}
                  chimeMode={chimeMode}
                  scene={shadowScene}
                  ariaLabel={
                    clockData
                      ? `${copy.shadowTitle} ${clockData.hours}:${clockData.minutes}${showSeconds ? `:${clockData.seconds}` : ''}${clockData.period ? ` ${clockData.period}` : ''}`
                      : copy.shadowTitle
                  }
                />
              ) : style === 'teletext' ? (
                <TeletextClock
                  timeZone={timeZone}
                  scale={scale}
                  isFullscreen={fullscreen.isFullscreen}
                  fitViewport={!fullscreen.isFullscreen}
                  rotated90={fullscreen.isFullscreen && rotateLandscape}
                  dimMode={dimMode}
                  use24h={use24h}
                  showSeconds={showSeconds}
                  showDate={showDate}
                  showTimezone={showTimezone}
                  blinkColon={blinkColon}
                  initialPage={teletextPage}
                  onPageChange={setTeletextPage}
                  ariaLabel={
                    clockData
                      ? `${copy.teletextTitle} ${clockData.hours}:${clockData.minutes}${showSeconds ? `:${clockData.seconds}` : ''}${clockData.period ? ` ${clockData.period}` : ''}`
                      : copy.teletextTitle
                  }
                />
              ) : !clockData ? (
                <div className="pt-mono text-3xl text-[var(--pt-ink-muted)]">--:--:--</div>
              ) : style === 'flip' ? (
                <div className="flex max-w-full flex-nowrap items-center justify-center gap-1.5 sm:gap-3.5">
                  <FlipUnit
                    value={clockData.hours}
                    subLabel={clockData.period}
                    isFullscreen={fullscreen.isFullscreen}
                    scale={scale}
                    showSeconds={showSeconds}
                  />
                  <span
                    className={cn(
                      'pt-mono text-2xl font-bold text-[var(--pt-ink-muted)] transition-opacity sm:text-5xl',
                      colonOpacity,
                    )}
                  >
                    :
                  </span>
                  <FlipUnit
                    value={clockData.minutes}
                    isFullscreen={fullscreen.isFullscreen}
                    scale={scale}
                    showSeconds={showSeconds}
                  />
                  {showSeconds && (
                    <>
                      <span
                        className={cn(
                          'pt-mono text-2xl font-bold text-[var(--pt-ink-muted)] transition-opacity sm:text-5xl',
                          colonOpacity,
                        )}
                      >
                        :
                      </span>
                      <FlipUnit
                        value={clockData.seconds}
                        isFullscreen={fullscreen.isFullscreen}
                        scale={scale}
                        showSeconds={showSeconds}
                      />
                    </>
                  )}
                </div>
              ) : style === 'analog' ? (
                <div className="flex flex-col items-center gap-4">
                  <AnalogFace
                    hours24={clockData.hours24}
                    minutes={clockData.minutesNum}
                    seconds={clockData.secondsNum}
                    showSeconds={showSeconds}
                    isFullscreen={fullscreen.isFullscreen}
                    scale={scale}
                  />
                  <div className="pt-mono text-xl font-bold tabular-nums text-[var(--pt-ink)] sm:text-2xl">
                    <span>{clockData.hours}</span>
                    <span className={cn('transition-opacity', colonOpacity)}>:</span>
                    <span>{clockData.minutes}</span>
                    {showSeconds && (
                      <>
                        <span className={cn('transition-opacity', colonOpacity)}>:</span>
                        <span>{clockData.seconds}</span>
                      </>
                    )}
                    {clockData.period ? ` ${clockData.period}` : ''}
                  </div>
                </div>
              ) : (
                <div
                  className={cn(
                    'max-w-full select-none whitespace-nowrap font-bold leading-none tabular-nums text-[var(--pt-ink)]',
                    style === 'digital'
                      ? 'pt-mono tracking-tight'
                      : 'pt-display tracking-normal',
                    digitalSizeClass,
                  )}
                >
                  <span>{clockData.hours}</span>
                  <span className={cn('mx-0.5 sm:mx-1 transition-opacity', colonOpacity)}>
                    :
                  </span>
                  <span>{clockData.minutes}</span>
                  {showSeconds && (
                    <>
                      <span
                        className={cn('mx-0.5 sm:mx-1 transition-opacity', colonOpacity)}
                      >
                        :
                      </span>
                      <span className="text-[var(--pt-accent)]">{clockData.seconds}</span>
                    </>
                  )}
                  {clockData.period && (
                    <span className="ml-2 sm:ml-3 align-top pt-mono text-[0.28em] font-semibold tracking-widest text-[var(--pt-ink-muted)]">
                      {clockData.period}
                    </span>
                  )}
                </div>
              )}

              {/* Date & Timezone Footer (standard faces only — Teletext renders date/tz natively in its 40x24 grid, Shadow Puppet stays pure) */}
              {!isFullBleedStyle && showDate && dateLine && (
                <div
                  className={cn(
                    'mt-4 text-center font-medium tracking-[0.03em] text-[var(--pt-ink-soft)] opacity-85 sm:mt-6',
                    fullscreen.isFullscreen
                      ? 'text-base sm:text-xl'
                      : 'text-sm sm:text-base',
                  )}
                >
                  {dateLine}
                </div>
              )}

              {!isFullBleedStyle && showTimezone && tzInfo.tz && (
                <div className="mt-1.5 flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 pt-mono text-xs tracking-[0.06em] text-[var(--pt-ink-muted)] opacity-75">
                  <span>{tzInfo.tz}</span>
                  <span aria-hidden="true">·</span>
                  <span>{tzInfo.summary}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Shortcuts Hint (outside the tool panel for a distraction-free first screen) */}
      <p className="px-1 text-center pt-mono text-xs text-[var(--pt-ink-muted)]">
        {copy.shortcutsHint}
      </p>

      {/* Shadow Puppet Theatre Playbill — How to read it & How it works */}
      {style === 'shadow-puppet' && (
        <ToolPanel eyebrow={copy.shadowEyebrow} title={copy.shadowTitle}>
          <div className="space-y-4 text-sm leading-relaxed text-[var(--pt-ink-soft)]">
            <p className="font-medium text-[var(--pt-ink)]">{copy.shadowLead}</p>

            <div className="grid grid-cols-1 gap-4 border-t border-[var(--pt-border-subtle)] pt-4 md:grid-cols-2">
              <div className="space-y-2">
                <h3 className="pt-label text-[var(--pt-accent)]">
                  {copy.shadowReadHeading}
                </h3>
                <p>{copy.shadowReadScroll}</p>
                <p>{copy.shadowReadBeads}</p>
              </div>

              <div className="space-y-2">
                <h3 className="pt-label text-[var(--pt-accent)]">
                  {copy.shadowWorksHeading}
                </h3>
                <p>{copy.shadowWorksHistory}</p>
                <p>{copy.shadowWorksFaces}</p>
                <p>{copy.shadowWorksTechnique}</p>
                <p>{copy.shadowWorksInteract}</p>
              </div>
            </div>
          </div>
        </ToolPanel>
      )}
      {/* Teletext Page Broadcast Notes — How to read it & How it works */}
      {style === 'teletext' && (
        <ToolPanel eyebrow={copy.teletextEyebrow} title={copy.teletextTitle}>
          <div className="space-y-4 text-sm leading-relaxed text-[var(--pt-ink-soft)]">
            <p className="font-medium text-[var(--pt-ink)]">{copy.teletextLead}</p>

            <div className="grid grid-cols-1 gap-4 border-t border-[var(--pt-border-subtle)] pt-4 md:grid-cols-2">
              <div className="space-y-2">
                <h3 className="pt-label text-[var(--pt-accent)]">
                  {copy.teletextReadHeading}
                </h3>
                <p>{copy.teletextReadMosaic}</p>
                <p>{copy.teletextReadHeader}</p>
              </div>

              <div className="space-y-2">
                <h3 className="pt-label text-[var(--pt-accent)]">
                  {copy.teletextWorksHeading}
                </h3>
                <p>{copy.teletextWorksHistory}</p>
                <p>{copy.teletextWorksEncoding}</p>
                <p>{copy.teletextWorksFastext}</p>
              </div>
            </div>
          </div>
        </ToolPanel>
      )}
    </div>
  )
}
