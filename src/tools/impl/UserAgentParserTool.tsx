import { useEffect, useMemo, useState } from 'react'
import {
  StatTile,
  ToolButton,
  ToolField,
  ToolPanel,
  ToolTextarea,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

const SAMPLE_UAS = [
  {
    label: 'Chrome macOS',
    ua: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  },
  {
    label: 'iPhone Safari',
    ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1',
  },
  {
    label: 'Googlebot',
    ua: 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
  },
  {
    label: 'WeChat Android',
    ua: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/126.0.0.0 Mobile Safari/537.36 MicroMessenger/8.0.50.2701',
  },
]

const COPY: Record<
  LocaleId,
  {
    eyebrow: string
    title: string
    useMine: string
    uaLabel: string
    browser: string
    engine: string
    os: string
    device: string
    arch: string
    botFlag: string
    yesBot: string
    noBot: string
    envEyebrow: string
    envTitle: string
    viewport: string
    dpr: string
    cores: string
    lang: string
  }
> = {
  en: {
    eyebrow: 'HTTP Client Forensics',
    title: 'User-Agent & Device Inspector',
    useMine: 'Use My Browser',
    uaLabel: 'User-Agent String',
    browser: 'Browser / Client',
    engine: 'Rendering Engine',
    os: 'Operating System',
    device: 'Device Class',
    arch: 'CPU Architecture',
    botFlag: 'Crawler / Bot',
    yesBot: 'Yes (Automated)',
    noBot: 'No (Human Client)',
    envEyebrow: 'Live Client',
    envTitle: 'Current Browser Environment',
    viewport: 'Viewport',
    dpr: 'Pixel Ratio (DPR)',
    cores: 'Logical CPU Cores',
    lang: 'Preferred Language',
  },
  'zh-CN': {
    eyebrow: '客户端探测',
    title: 'User-Agent 与设备环境解析器',
    useMine: '使用本机 UA',
    uaLabel: 'User-Agent 字符串',
    browser: '浏览器 / 客户端',
    engine: '渲染内核',
    os: '操作系统',
    device: '设备类型',
    arch: 'CPU 架构',
    botFlag: '爬虫 / Bot 标识',
    yesBot: '是（自动化爬虫）',
    noBot: '否（常规客户端）',
    envEyebrow: '本机环境',
    envTitle: '当前浏览器实时参数',
    viewport: '视口分辨率',
    dpr: '像素比 (DPR)',
    cores: '逻辑核心数',
    lang: '系统语言',
  },
  ja: {
    eyebrow: 'クライアント解析',
    title: 'User-Agent・デバイス情報インスペクタ',
    useMine: '現在のブラウザを使用',
    uaLabel: 'User-Agent 文字列',
    browser: 'ブラウザ / クライアント',
    engine: 'レンダリングエンジン',
    os: 'OS',
    device: 'デバイス種別',
    arch: 'CPU アーキテクチャ',
    botFlag: 'ボット / クローラー',
    yesBot: 'はい（ボット）',
    noBot: 'いいえ（通常クライアント）',
    envEyebrow: '端末情報',
    envTitle: '現在のブラウザ環境',
    viewport: 'ビューポート',
    dpr: 'ピクセル比 (DPR)',
    cores: '論理 CPU コア',
    lang: '優先言語',
  },
}

interface ParsedUA {
  browser: string
  engine: string
  os: string
  device: string
  arch: string
  isBot: boolean
}

function parseUserAgent(ua: string): ParsedUA {
  const s = ua.trim()
  if (!s) {
    return { browser: '—', engine: '—', os: '—', device: '—', arch: '—', isBot: false }
  }

  const isBot =
    /bot|crawler|spider|slurp|mediapartners|facebookexternalhit|curl\/|wget\/|python-requests|go-http-client|headlesschrome/i.test(
      s,
    )

  let browser = 'Unknown'
  const matchers: Array<[RegExp, string]> = [
    [/MicroMessenger\/([\d.]+)/i, 'WeChat'],
    [/EdgA?\/([\d.]+)/i, 'Microsoft Edge'],
    [/OPR\/([\d.]+)/i, 'Opera'],
    [/SamsungBrowser\/([\d.]+)/i, 'Samsung Internet'],
    [/Firefox\/([\d.]+)/i, 'Firefox'],
    [/CriOS\/([\d.]+)/i, 'Chrome (iOS)'],
    [/FxiOS\/([\d.]+)/i, 'Firefox (iOS)'],
    [/Chrome\/([\d.]+)/i, 'Chrome'],
    [/Version\/([\d.]+).*Safari/i, 'Safari'],
    [/Googlebot\/([\d.]+)/i, 'Googlebot'],
    [/Bingbot\/([\d.]+)/i, 'Bingbot'],
    [/curl\/([\d.]+)/i, 'cURL'],
  ]
  for (const [re, name] of matchers) {
    const m = s.match(re)
    if (m) {
      browser = `${name} ${m[1]}`
      break
    }
  }

  let engine = 'Unknown'
  if (/Gecko\/[\d]+.*Firefox/i.test(s)) engine = 'Gecko'
  else if (/AppleWebKit\/([\d.]+)/i.test(s)) {
    engine = /Chrome|Edg|OPR|Android/i.test(s) ? 'Blink (WebKit)' : 'WebKit'
  } else if (/Trident/i.test(s)) engine = 'Trident'
  else if (isBot) engine = 'Crawler / Headless'

  let os = 'Unknown'
  const macM = s.match(/Mac OS X (\d+(?:[._]\d+)*)/i)
  const winM = s.match(/Windows NT ([\d.]+)/i)
  const iosM = s.match(/OS ([\d_]+) like Mac OS X/i)
  const andM = s.match(/Android ([\d.]+)/i)
  if (iosM) os = `iOS ${iosM[1].replace(/_/g, '.')}`
  else if (andM) os = `Android ${andM[1]}`
  else if (macM) os = `macOS ${macM[1].replace(/_/g, '.')}`
  else if (winM) {
    const map: Record<string, string> = { '10.0': '10 / 11', '6.3': '8.1', '6.2': '8', '6.1': '7' }
    os = `Windows ${map[winM[1]] ?? winM[1]}`
  } else if (/CrOS/i.test(s)) os = 'ChromeOS'
  else if (/Linux/i.test(s)) os = 'Linux'

  let device = 'Desktop'
  if (isBot) device = 'Bot / Server'
  else if (/iPad|Tablet|PlayBook|Silk/i.test(s)) device = 'Tablet'
  else if (/Mobile|iPhone|iPod|Android/i.test(s)) device = 'Mobile'

  let arch = 'Unknown'
  if (/arm64|aarch64/i.test(s)) arch = 'ARM64'
  else if (/x86_64|x64|Win64|WOW64|Intel/i.test(s)) arch = 'x86_64 / Intel'
  else if (/i686|i386/i.test(s)) arch = 'x86 (32-bit)'

  return { browser, engine, os, device, arch, isBot }
}

export function UserAgentParserTool() {
  const copy = useLocalizedCopy(COPY)
  const [ua, setUa] = useState('')
  const [env, setEnv] = useState({ viewport: '—', dpr: '—', cores: '—', lang: '—' })

  useEffect(() => {
    if (typeof navigator !== 'undefined') {
      setEnv({
        viewport: `${window.innerWidth} × ${window.innerHeight}`,
        dpr: `${window.devicePixelRatio || 1}x`,
        cores: navigator.hardwareConcurrency ? String(navigator.hardwareConcurrency) : '—',
        lang: navigator.language || '—',
      })
    }
  }, [])

  const parsed = useMemo(() => parseUserAgent(ua), [ua])

  return (
    <div className="space-y-4">
      <ToolPanel
        eyebrow={copy.eyebrow}
        title={copy.title}
        actions={
          <div className="flex flex-wrap items-center gap-1.5">
            <ToolButton
              size="sm"
              variant="primary"
              onClick={() => {
                if (typeof navigator !== 'undefined') setUa(navigator.userAgent)
              }}
            >
              {copy.useMine}
            </ToolButton>
            {SAMPLE_UAS.map((s) => (
              <ToolButton key={s.label} size="sm" variant="ghost" onClick={() => setUa(s.ua)}>
                {s.label}
              </ToolButton>
            ))}
          </div>
        }
      >
        <ToolField label={copy.uaLabel}>
          <ToolTextarea
            rows={3}
            value={ua}
            onChange={(e) => setUa(e.target.value)}
            placeholder={SAMPLE_UAS[0].ua}
          />
        </ToolField>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <StatTile label={copy.browser} value={parsed.browser} />
          <StatTile label={copy.engine} value={parsed.engine} />
          <StatTile label={copy.os} value={parsed.os} />
          <StatTile label={copy.device} value={parsed.device} />
          <StatTile label={copy.arch} value={parsed.arch} />
          <StatTile
            label={copy.botFlag}
            value={ua.trim() ? (parsed.isBot ? copy.yesBot : copy.noBot) : '—'}
          />
        </div>
      </ToolPanel>

      <ToolPanel eyebrow={copy.envEyebrow} title={copy.envTitle}>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <StatTile label={copy.viewport} value={env.viewport} />
          <StatTile label={copy.dpr} value={env.dpr} />
          <StatTile label={copy.cores} value={env.cores} />
          <StatTile label={copy.lang} value={env.lang} />
        </div>
      </ToolPanel>
    </div>
  )
}
