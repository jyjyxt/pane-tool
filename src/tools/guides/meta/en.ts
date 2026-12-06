import type { GuideMetaBundle } from '../types'

export const EN_GUIDE_META: GuideMetaBundle = {
  labels: {
    capabilitiesEyebrow: "Capabilities",
    capabilitiesTitle: "At a Glance",
    howToEyebrow: "Workflow",
    howToTitle: "How to Use",
    categoryCapabilitiesEyebrow: "Suite Overview",
    categoryCapabilitiesTitle: "Category Capabilities",
    noteLabel: "Tip",
  },
  categories: {
    images: {
      summary: "Ten browser-native image utilities covering compression, format conversion, resizing, cropping, filters, watermarks, favicons, palettes, and EXIF scrubbing.",
      specs: [
        {
          label: "Formats",
          value: "PNG, JPEG, WebP, AVIF, BMP, SVG, ICO",
        },
        {
          label: "Engine",
          value: "100% browser Canvas & Web APIs",
        },
        {
          label: "Output",
          value: "Full resolution, batch export, zero watermarks",
        },
        {
          label: "Privacy",
          value: "Zero server uploads — files stay on device",
        },
      ],
    },
    videos: {
      summary: "Ten local-first video utilities powered by WebCodecs hardware acceleration with automatic FFmpeg.wasm fallback for broad container compatibility.",
      specs: [
        {
          label: "Containers",
          value: "MP4, WebM, MOV, MKV, AVI, GIF & audio tracks",
        },
        {
          label: "Dual Engine",
          value: "WebCodecs (Mediabunny) + FFmpeg.wasm fallback",
        },
        {
          label: "Workflows",
          value: "Convert, compress, trim, crop, frames ZIP, GIF, audio",
        },
        {
          label: "Privacy",
          value: "100% in-browser — no upload queues or file size caps",
        },
      ],
    },
    crypto: {
      summary: "Client-side cryptography and security utilities built on Web Crypto API for digests, UUIDs, passwords, JWT inspection, and HMAC signing.",
      specs: [
        {
          label: "Algorithms",
          value: "MD5, SHA-1/256/384/512, HMAC, CSPRNG",
        },
        {
          label: "Identifiers",
          value: "UUID v4, time-ordered UUID v7, NanoID",
        },
        {
          label: "Inspection",
          value: "JWT header, payload claims & expiry status",
        },
        {
          label: "Security",
          value: "Secrets and tokens never leave local memory",
        },
      ],
    },
    encoders: {
      summary: "Fast encoding, URL parsing, BigInt radix conversion, and color space tools with live WCAG accessibility contrast checks.",
      specs: [
        {
          label: "Encodings",
          value: "UTF-8 Base64, Base64URL, Data URI, URI codec",
        },
        {
          label: "Numbers",
          value: "BigInt Binary, Octal, Decimal, Hex & radix 2–36",
        },
        {
          label: "Colors",
          value: "HEX, RGB, HSL, CMYK + WCAG AA/AAA ratios",
        },
        {
          label: "Runtime",
          value: "Instant local evaluation with zero network calls",
        },
      ],
    },
    data: {
      summary: "Developer data tools for formatting and validating JSON, converting between JSON/YAML/CSV, and comparing text or code diffs side-by-side.",
      specs: [
        {
          label: "Formats",
          value: "JSON, YAML, CSV & plain text/code",
        },
        {
          label: "Formatting",
          value: "Pretty-print, minify, sort keys & syntax errors",
        },
        {
          label: "Diff Views",
          value: "Side-by-side line and inline word highlighting",
        },
        {
          label: "Privacy",
          value: "Safe for production configs & logs — zero uploads",
        },
      ],
    },
    web: {
      summary: "Network and systems utilities for cron schedules, HTTP status semantics, Unix chmod permissions, and IPv4 CIDR subnet math.",
      specs: [
        {
          label: "Scheduling",
          value: "5-field cron plain-English parser & next runs",
        },
        {
          label: "HTTP & Unix",
          value: "RFC 1xx–5xx status index & octal/symbolic chmod",
        },
        {
          label: "Networking",
          value: "IPv4/CIDR network, broadcast, mask & host range",
        },
        {
          label: "Runtime",
          value: "Deterministic local math — works offline",
        },
      ],
    },
    text: {
      summary: "Precision text tools for testing regular expressions, converting identifier casing with UTF-8 byte counts, and generating URL slugs or placeholder copy.",
      specs: [
        {
          label: "Regex",
          value: "Live match highlights, capture groups & replace",
        },
        {
          label: "Casing",
          value: "camelCase, snake_case, kebab-case, PascalCase & stats",
        },
        {
          label: "Publishing",
          value: "SEO-safe URL slugs & editorial placeholder text",
        },
        {
          label: "Runtime",
          value: "Real-time local evaluation as you type",
        },
      ],
    },
    time: {
      summary: "Eleven browser-native time and media utilities covering countdown timers, fullscreen flip clock, Pomodoro focus, stopwatch, world clock, alarms, HIIT intervals, date & work-hours calculators, Unix timestamps, and SVG QR codes.",
      specs: [
        {
          label: "Timers & Clocks",
          value: "Countdown, fullscreen flip/analog clock, Pomodoro, stopwatch, HIIT, alarms",
        },
        {
          label: "Date & Zones",
          value: "World clock 24h slider, date diff/business days, duration & shift math",
        },
        {
          label: "Audio & Display",
          value: "Offline Web Audio chimes/ambient noise, Fullscreen API & Wake Lock",
        },
        {
          label: "Privacy",
          value: "100% client-side with localStorage persistence and zero tracking",
        },
      ],
    },
  },
}
