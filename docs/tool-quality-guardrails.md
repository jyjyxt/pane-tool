# PaneTool Tool Quality Guardrails

Distilled from a full-codebase audit of all 330 tools (774 real bugs fixed across 10 categories). Every new tool or major tool edit **must** satisfy these guardrails before shipping.

---

## 1. Zero Uncaught Crashes & Infinite Loops

- **Never run throwing APIs unguarded inside render / `useMemo`**:
  - `new Date(...).toISOString()` (throws `RangeError` if invalid or year > ±271821)
  - `Number.prototype.toFixed(n)` (throws `RangeError` outside `0..100`)
  - `Intl.NumberFormat` / `Intl.DateTimeFormat` (throws `RangeError` on partial/invalid currency, locale, or timezone codes)
  - `new RegExp(...)`, `JSON.parse(...)`, `BigInt(...)`, `decodeURIComponent(...)`, `atob(...)`, `btoa(...)`
- **Guard loops and large layouts**:
  - Any `gcd`, step-loop, calendar/range expansion, or SVG/Canvas grid generator must check `Number.isFinite(...)`, reject `>= Number.MAX_SAFE_INTEGER` where increment stalls, and cap iterations/dimensions.
- **No `NaN` / `Infinity` leakage**:
  - Clearing an input must never poison tables, summaries, SVG coordinates, or CSV/JSON exports with `NaN` or `Infinity`. Guard division by zero explicitly.
- **No call-stack overflow on large buffers**:
  - Never call `String.fromCharCode(...bytes)` or `Math.max(...largeArray)` on unbounded arrays; process in `0x8000`-byte chunks or loops.
- **Web Streams (`CompressionStream` / `DecompressionStream`)**:
  - Never write the entire input before reading output (deadlocks on backpressure for large payloads). Use `new Blob([bytes]).stream().pipeThrough(stream)` or concurrent read/write.

---

## 2. Safari / iOS / WebKit Compatibility

- **Canvas `ctx.filter`**:
  - Silently ignored in Safari < 18 / iOS WebKit. Never rely solely on `ctx.filter` for functional effects (especially blur/redaction/photocopy/scanner). Use pixel-level implementations (e.g. `src/tools/image/canvasBlur.ts`) or runtime feature detection with pixel fallback.
- **WebP Canvas export**:
  - `canvas.toBlob(cb, 'image/webp')` silently falls back to `image/png` in Safari. Always derive exported filename extension & MIME display from actual `blob.type`, and gate WebP options with `detectWebpSupport()` from `src/tools/image/imageUtils.ts`.
- **Blob downloads**:
  - Never call `URL.revokeObjectURL(url)` synchronously right after `link.click()` — defer with `window.setTimeout(() => URL.revokeObjectURL(url), 1000)` so Safari/Firefox do not abort downloads.
- **Web Audio (`AudioContext`)**:
  - Always wrap `new (window.AudioContext || webkitAudioContext)()` in `try/catch` and return `null` on failure so unsupported environments never crash timers/games/recorders.
  - Create/resume `AudioContext` synchronously inside the user click gesture before any `await`, and resume both `'suspended'` and iOS `'interrupted'` states.
- **`MediaRecorder` & `ClipboardItem`**:
  - Probe `MediaRecorder.isTypeSupported(...)` with fallback chain (`video/mp4`, `video/webm`, default) and handle `NotSupportedError` gracefully.
  - For Safari clipboard image copy, pass a Promise to `new ClipboardItem({ 'image/png': blobPromise })` synchronously within the click gesture.

---

## 3. React 19, StrictMode & Async Lifecycle

- **Zero side effects inside `setState(prev => ...)` updaters**:
  - Never trigger sounds, notifications, analytics, nested `setState`, or external array pushes inside a state updater. React 19 deferral and StrictMode double-invocation will either drop or duplicate them.
- **Race-safe async operations**:
  - Every async job (file decode, OCR, AI cutout, keygen, PDF render, lookup) must use a monotonic `runIdRef` / `AbortController` and ignore stale completions after input change or unmount.
- **Cleanup & object URLs**:
  - Do not tie Blob URL revocation `useEffect`s to unrelated state (which revokes active URLs prematurely). Track active URLs in a ref for unmount cleanup and revoke replaced URLs explicitly.
  - Cancel all `requestAnimationFrame` loops and `setTimeout` / `setInterval` handles on stop, reset, and unmount; read live toggle state (like `muted`) via refs inside animation callbacks.

---

## 4. Controlled Inputs & Form Ergonomics

- **Never eagerly clamp or snap values on `onChange`**:
  - Clamping partial keystrokes (e.g. snapping empty string to `1` or `1900`, or forcing `.toFixed(2)` mid-keystroke) breaks Backspace, multi-digit numbers, decimals, and negative numbers. Keep raw draft text in state, parse safely for computation, and normalize on `onBlur`.
- **Never use mutable user text (like `hex`) as React `key`**:
  - Use stable numeric/UUID keys so typing never unmounts focused inputs.
- **File inputs & multi-dropzones**:
  - Reset `input.value = ''` after upload and on Clear so re-selecting the same file still fires `onChange`.
  - When a page renders multiple dropzones (e.g. A/B compare), do not register competing global `window` paste listeners that overwrite both slots.
- **Locale switching**:
  - Never wipe user-entered data or resurrect deleted default items when `locale` changes.

---

## 5. Date, Time, Calendar & Timer Math

- **Use UTC day arithmetic for calendar dates**:
  - Avoid local `Date` midnight stepping (`setDate(+1)`) and `(b - a) / 86400000` without UTC normalization — DST spring-forward/fall-back causes off-by-one days.
  - Reuse `diffCalendarYmd` and `addMonthsClampedYmd` from `src/tools/time/timeFormat.ts` so month-end and Feb-29 spans never overflow or produce negative days.
  - For years `0..99`, use `date.setUTCFullYear(y, m - 1, d)` instead of `Date.UTC(y, ...)` (which maps `0..99` to `1900..1999`).
- **Validate calendar dates strictly**:
  - After parsing `YYYY-MM-DD`, verify constructed year/month/day match the input (reject `2025-02-31`).
- **Prevent `:60` / `.1000` rollover bugs**:
  - Round total milliseconds/centiseconds/frames *first*, then split into hours/minutes/seconds/subseconds.
- **Background-tab-safe timers**:
  - Compute elapsed/remaining time from `Date.now()` / `performance.now()` timestamps rather than incrementing fixed interval steps.

---

## 6. Privacy, Redaction & Injection Safety

- **Privacy tools must never silently leak**:
  - Image redaction: overwrite alpha cleanly on transparent PNGs (avoid `source-over` leaving faint silhouettes); never let "Hold to Compare" preview state leak into exported images; orient images by EXIF before running OCR or face detection.
  - Metadata cleaners: JPEG scanners/strippers must skip consecutive `0xFF` marker fill bytes before reading marker types; PDF cleaners must delete `/Metadata` XMP indirect streams across catalog/pages, not only Info dict fields.
  - PII / secret redactors: cover IPv6, prefixed env vars, quoted JSON keys, and multiple matches per line.
- **Prototype pollution & lookup safety**:
  - For any dictionary keyed by user data (JSON, CSV headers, INI/ENV keys, schema formats, code tables), use `Object.create(null)`, `Map`, or `Object.prototype.hasOwnProperty.call(...)` so `__proto__`, `constructor`, and `toString` never crash or bypass checks.
- **Escaping in generated code/configs/exports**:
  - Escape `</script>` as `<\/script>` in JSON-LD/HTML embeds.
  - Use `() => replacement` in `String.prototype.replace` / `replaceAll` for literal (non-regex) replacements so `$&`, `$1`, `$$` do not corrupt prices or templates.
  - Quote identifiers/paths properly in SQL, Shell (`--` before filenames), Nginx/Caddy/Apache, Systemd, and Markdown tables.

---

## 7. Unicode, UTF-8 & Binary Codecs

- **Never pass raw JS strings to `btoa()` / `atob()`**:
  - Encode/decode via `TextEncoder` / `TextDecoder` UTF-8 bytes first so CJK and Emoji never throw `InvalidCharacterError`.
- **Surrogate-pair & line-ending safety**:
  - Normalize `\r\n`, `\r`, `\u2028`, `\u2029` where appropriate.
  - Iterate by code points (`Array.from(str)`) or `Intl.Segmenter` graphemes rather than UTF-16 `.length`/`.slice()` when reversing, indexing, or folding text (and count UTF-8 octets for RFC 5545 / RFC 2047 limits).
- **`Uint8Array` views in WebCrypto**:
  - When hashing/encrypting a `Uint8Array` subarray, pass the view or exact `bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)`, never raw `bytes.buffer`.

---

## 8. Files, PDFs & Spec Compliance

- **Multi-dot filenames**:
  - Strip only the final extension (`name.replace(/\.[^.]+$/, '')`), never split on the first dot.
- **PDF geometry**:
  - Always account for `/Rotate` (0/90/180/270) and non-zero `/CropBox` offsets when rendering, placing signatures/watermarks, extracting layout, or cropping labels.
  - Handle encrypted PDFs with a clear localized error rather than silent corruption; preserve UTF-8 ZIP flag (`0x0800`) when packaging non-ASCII filenames.
- **Match published standards**:
  - Verify edge cases against specs before shipping (RFC 5545 exclusive all-day `DTEND` & `UNTIL`, Vixie Cron `7 = Sun` & DOM/DOW OR semantics, RFC 5280 X.509 strict checks, Fetch CORS rules, OpenSSH `Host *` last, 300 DPI JFIF headers for print ID photos).

---

## 9. Pre-Ship Verification Checklist

Before committing any new or modified tool:

1. Run boundary inputs mentally or via a quick `node -e` script:
   - Empty / whitespace / huge numbers / negative / decimals / `0`
   - Chinese + Japanese + Emoji + `</script>` + `__proto__` + multi-dot filenames
   - Month-end (`2026-01-31` → `2026-03-01`), Feb 29, DST boundaries, year boundaries
   - Rapid clicks, mid-operation clear/replace, re-uploading the same file
2. Run repository checks:
   ```bash
   pnpm exec tsc --noEmit
   pnpm exec vite build
   pnpm validate:catalog
   ```
