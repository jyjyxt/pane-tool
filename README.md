<div align="center">

<img src="public/favicon.svg" alt="PaneTool" width="68" height="68" />

# PaneTool

**A live, drop-first browser workbench with 324 everyday tools, cross-device P2P transfer, AI redaction airlock, batch pipelines, and 5 switchable visual worlds — free, zero signup.**

<p>
  <a href="https://panetool.com"><img src="https://img.shields.io/badge/Live-panetool.com-E11D48?style=flat-square" alt="Live at panetool.com" /></a>
  <img src="https://img.shields.io/badge/Tools-324%20Free-18181B?style=flat-square" alt="324 Free Tools" />
  <img src="https://img.shields.io/badge/Workflows-Omni%20%C2%B7%20AirPane%20%C2%B7%20Airlock-059669?style=flat-square" alt="Omni, AirPane P2P & AI Airlock" />
  <img src="https://img.shields.io/badge/Styles-5%20Visual%20Worlds-2563EB?style=flat-square" alt="5 Visual Worlds" />
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MITNC--1.0-DC2626?style=flat-square" alt="MITNC-1.0 License" /></a>
</p>

<p>
  <a href="https://panetool.com"><strong>Open PaneTool →</strong></a>
  &nbsp;·&nbsp;
  <a href="https://panetool.com/workflows"><strong>Image Recipes</strong></a>
  &nbsp;·&nbsp;
  <a href="https://panetool.com/airpane"><strong>AirPane P2P</strong></a>
  &nbsp;·&nbsp;
  <a href="https://panetool.com/airlock"><strong>AI Airlock</strong></a>
  &nbsp;·&nbsp;
  <a href="TOOLS.md"><strong>All 324 Tools</strong></a>
  &nbsp;·&nbsp;
  <a href="https://t.me/+i8FQUwBJl6ZmMzdl"><strong>Telegram</strong></a>
</p>

<p>
  <strong>English</strong> &nbsp;|&nbsp; <a href="README.zh-CN.md">简体中文</a> &nbsp;|&nbsp; <a href="README.ja.md">日本語</a>
</p>

<br />

<a href="https://panetool.com">
  <img src="docs/screenshots/panetool-themes-readme.gif" alt="PaneTool homepage cycling through 5 visual themes: Nudge, E-Ink, Ukiyo-e, ANSI BBS, and Doujin" width="100%" />
</a>

*Same layout, 5 visual worlds — Nudge, E-Ink, Ukiyo-e, ANSI BBS, and Doujin.*

<br />

<a href="https://panetool.com/tools/image-converter">
  <img src="docs/screenshots/image-converter-volvelle-demo.gif" alt="PaneTool Image Format Converter — interactive Volvelle spring fisheye rotary dial with 26 local output formats and drag-to-slice conversion" width="100%" />
</a>

*Interactive [**Image Format Converter (`/tools/image-converter`)**](https://panetool.com/tools/image-converter) — Volvelle spring fisheye rotary dial, 26 local output formats (WebP, PNG, JPEG, AVIF, JXL, GIF, ICO, PSD, HEIC & more), and drag-to-slice instant conversion.*

</div>

---

## Why PaneTool?

Most online utility sites make you hunt through cluttered ad grids, click into dead links, wait on queues, pay to remove watermarks, and download/re-upload between every step. PaneTool turns the homepage itself into a fast, drop-first workbench where you get work done immediately.

| | Typical Online Tool Sites | **PaneTool** |
| :--- | :--- | :--- |
| **First-Second UX** | Menu of links — search, click, then upload | **Multi-line Live Omni Desk + Drop-on-Card** — paste or drop straight onto any tool card |
| **Access & Speed** | Accounts, queues, file caps, forced watermarks | **Free forever, zero login**, runs instantly in your browser with no file uploads |
| **Cross-Device & AI** | Single-tab isolated utilities | **AirPane P2P** (phone ↔ desktop transfer) & **AI Privacy Airlock** (mask & restore) |
| **Batch & Chaining** | Download ZIP → unzip → re-upload to next site | **Split Pane, Temp Asset Shelf, Tool Presets, Universal Relay, Folder Watch & Pipelines** |
| **Visual Craft** | Generic cluttered ad grids | **5 zero-layout-shift visual worlds** switchable right on the homepage (`Alt + T`) |

---

## ⚡ Live Omni Desk & Drop-on-Card — Zero Tool Hunting

Stop searching through 324 tools for everyday tasks.

- **Multi-Line Live Omni Desk (Right on the Homepage)** — Type math, search tools, paste multi-line **JSON, cURL, logs, JWT, timestamps, Cron, colors, CIDR, URLs, Base64, regex**, or paste screenshots directly into the hero workbench pad. Results compute inline in real time (`Enter` / `⌘↵` copies, `Tab` opens the matching tool preloaded).
- **Drop-on-Card & Smart Folder Routing** — Drag any image, HEIC, SVG, video, audio track, PDF, text/code file, or an **entire folder** onto the Omni Desk — or drop it **directly onto any of the 324 tool cards** (or workflow cards / recent tools rail) to launch straight in preloaded.
- **Global `⌘V` Paste, Desktop PWA & Side Panel Extension** — Press `⌘V` on any page to decode or route in place. Install PaneTool as an offline-ready app for **Finder / Explorer Right-Click → Open With**, **mobile System Share**, and **OpenSearch address-bar search** (`panetool.com` + `Tab`) — or load the built-in **[Chrome / Edge Side Panel Extension (`extension/`)](extension/README.md)** (downloadable `.zip` in `/settings`) to right-click any web text, image, or link and process it right beside your current tab.

<div align="center">
  <img src="docs/screenshots/omni-instant.webp" alt="PaneTool Omni Paste instant JWT decode modal" width="100%" />
  <br />
  <sub><em>Paste or click any live sample chip on the homepage Omni Desk (or press <code>⌘V</code> anywhere) to inspect payloads in place and send them straight into a tool.</em></sub>
</div>

---

## 🚀 Signature Workflows: Pipelines, AirPane P2P & AI Airlock

Built to go far beyond one-off single-file converters — all three sit right on the homepage and accept direct drag-and-drop:

- **🔗 [Image Recipe Pipeline (`/workflows`)](https://panetool.com/workflows)** — Chain **Resize / Crop → Tone Filters → Text Watermark → EXIF Strip & Compress** into one-click batch presets, save directly into a local folder with **2-second Watch Folder auto-processing** (Chrome/Edge, ZIP fallback elsewhere), and share entire pipelines via `?recipe=...` links.
- **📡 [AirPane P2P Bridge (`/airpane`)](https://panetool.com/airpane)** — Pair phone and desktop with a quick QR scan to beam files, photos, and clipboard text directly peer-to-peer over WebRTC. Includes **resumable file transfers**, **QR-free auto-reconnect**, and a **persistent live session pill** across all pages — no login, no cloud drive middleman.
- **🛡️ [AI Privacy Airlock (`/airlock`)](https://panetool.com/airlock)** — Before pasting logs, code, contracts, or screenshots into ChatGPT / Claude, automatically mask API keys, secrets, emails, phone numbers, names, and sensitive image regions into clean reversible placeholders — then paste the AI's reply back to restore original values in one click.
- **⚡ Workbench Power Suite (Across All 324 Tools)** —
  - **Side-by-Side Split Pane (`⌘\`)**: Open any two tools side by side and pipe outputs directly with **Left → Right**, **Right → Left**, or **Swap** — zero tab hopping.
  - **Temp Asset Shelf (`⌘.`)**: Local IndexedDB edge drawer for stashing images, PDFs, and text snippets across tools — drop files straight onto the right-edge tab and inject them into any tool without downloading/re-uploading.
  - **Auto-Draft Restore & Reusable Presets**: Every tool remembers your last session automatically; save parameter templates, set defaults, share via `#preset=...` URLs, and launch saved presets straight from `⌘K`.
  - **Universal Output Relay & ⚡ Auto-Copy Mode**: Smart one-click next-hop chaining and live AirPane beaming on every tool output; toggle **⚡ Auto-Copy** so pasting (`⌘V`) automatically copies the transformed output back to your clipboard.

<div align="center">
  <a href="https://panetool.com/workflows?theme=nudge&mode=dark">
    <img src="docs/screenshots/workflows-pipeline.webp" alt="PaneTool Image Recipe Pipeline with local folder watch and shareable recipe links" width="100%" />
  </a>
  <br />
  <sub><em><a href="https://panetool.com/workflows"><strong>Image Recipe Pipeline (/workflows)</strong></a> — chain multi-step processing, watch a local folder, and share reusable <code>?recipe=</code> links.</em></sub>
</div>

---

## 🎨 Five Visual Worlds, One-Click Switch Right on the Homepage

Every visual style shares the exact same spatial geometry — flip between all 5 worlds and Light / Dark mode directly from the **Homepage Style Deck** (or press `Alt + T` / `Alt + D` anywhere) with zero layout jitter.

| **E-Ink Sketch · 纸墨手绘** | **Ukiyo-e Press · 浮世版画** |
| :---: | :---: |
| [![E-Ink Sketch](docs/screenshots/style-eink.webp)](https://panetool.com/?theme=eink&mode=light) | [![Ukiyo-e Press](docs/screenshots/style-ukiyoe.webp)](https://panetool.com/?theme=ukiyoe&mode=light) |
| *Dot-grid Carta paper, hand-inked double borders & sketched numerals* · [**Try Live →**](https://panetool.com/?theme=eink&mode=light) | *Warm kozo paper, kento corner notches, indigo & vermilion press* · [**Try Live →**](https://panetool.com/?theme=ukiyoe&mode=light) |

| **ANSI BBS · 夜猫终端** | **Doujin Catalog · 同人目录** |
| :---: | :---: |
| [![ANSI BBS](docs/screenshots/style-ansi-bbs.webp)](https://panetool.com/?theme=ansi-bbs&mode=dark) | [![Doujin Catalog](docs/screenshots/tool-catalog-toggle.webp)](https://panetool.com/?theme=doujin&mode=light) |
| *CRT phosphor cyan, corner-node terminal boxes & cobalt `[BRACKET]` UI* · [**Try Live →**](https://panetool.com/?theme=ansi-bbs&mode=dark) | *Newsprint pulp, hard-offset zine cards & dashed tear-off rules* · [**Try Live →**](https://panetool.com/?theme=doujin&mode=light) |

> **Default style:** [**Nudge Dial · 旋钮触感**](https://panetool.com/?theme=nudge&mode=dark) (shown in the hero above) — matte ceramic/obsidian hardware chassis, 3D tactile pills & rotary dial ticks.

---

## 🧰 One-Click Workspace Packs & Custom Catalog

Don't need all 324 tools at once? Jump straight into a curated role pack (syncs your catalog, sidebar, and `⌘K` without overwriting your manual toggles) — or hide/show any category or individual tool under **Settings → Supported Tools**.

| Workspace Pack | Built For | Direct Launch |
| :--- | :--- | :--- |
| **Developer** | JSON, JWT, Diff, Regex, Cron, CIDR, cURL, SQL, Base64 | [**panetool.com/?pack=dev**](https://panetool.com/?pack=dev) |
| **Creator & Media** | Image/video compression, AI cutout, GIFs, watermarks, audio | [**panetool.com/?pack=media**](https://panetool.com/?pack=media) |
| **Design & UI** | Color scales, mesh gradients, SVG optimizer, contrast, QR | [**panetool.com/?pack=design**](https://panetool.com/?pack=design) |
| **Office & PDF** | PDF sign/merge/split/watermark, OCR, timestamps, timezones | [**panetool.com/?pack=office**](https://panetool.com/?pack=office) |
| **Party & Events** | Spin wheel, dice, brackets, team shuffler, countdowns | [**panetool.com/?pack=party**](https://panetool.com/?pack=party) |
| **AI & Prompts** | Token counter, JSONL validator, prompt inspector, OCR, cutout | [**panetool.com/?pack=ai**](https://panetool.com/?pack=ai) |

---

## 📦 324 Free Tools Across 10 Categories

All tools run locally in your browser — including **hardware-accelerated WebCodecs video processing** (with automatic FFmpeg fallback), **on-device AI background removal**, **local OCR**, and **full PDF editing & signing**.

| Hall | Category | Count | Featured Tools |
| :--- | :--- | :---: | :--- |
| **A** | [**Images & PDF**](TOOLS.md#hall-a) | 48 | `A-01` [Image Compressor](https://panetool.com/tools/image-compressor) · `A-24` [Local AI Cutout](https://panetool.com/tools/image-bg-remover) · `A-25` [Local OCR](https://panetool.com/tools/image-ocr) · `A-48` [PDF Signer & Stamp](https://panetool.com/tools/pdf-signature) |
| **V** | [**Videos & Audio**](TOOLS.md#hall-v) | 29 | `V-01` [Video Converter](https://panetool.com/tools/video-converter) · `V-04` [Video to GIF](https://panetool.com/tools/video-to-gif) · `V-13` [Screen Recorder](https://panetool.com/tools/screen-recorder) · `V-29` [LRC Lyrics Sync](https://panetool.com/tools/lrc-lyrics-sync-editor) |
| **R** | [**Random & Pickers**](TOOLS.md#hall-r) | 29 | `R-01` [Dice Roller](https://panetool.com/tools/dice-roller) · `R-03` [Spin the Wheel](https://panetool.com/tools/spin-wheel) · `R-11` [Tournament Bracket](https://panetool.com/tools/tournament-bracket-gen) · `R-29` [Pairwise 1v1 Ranker](https://panetool.com/tools/pairwise-choice-ranker) |
| **H** | [**Design & Generators**](TOOLS.md#hall-h) | 32 | `H-03` [Vector QR Code](https://panetool.com/tools/qr-code) · `H-12` [Tailwind Shades](https://panetool.com/tools/tailwind-color-shades) · `H-18` [Mesh Gradient](https://panetool.com/tools/css-mesh-gradient) · `H-32` [Quick Chart Maker](https://panetool.com/tools/chart-maker-quick) |
| **G** | [**Time & Clocks**](TOOLS.md#hall-g) | 31 | `G-01` [Unix Timestamp](https://panetool.com/tools/timestamp) · `G-04` [Pomodoro Timer](https://panetool.com/tools/pomodoro-timer) · `G-11` [Timezone Planner](https://panetool.com/tools/meeting-timezone-planner) · `G-31` [Gantt Timeline](https://panetool.com/tools/timeline-gantt-planner) |
| **B** | [**Crypto & Security**](TOOLS.md#hall-b) | 31 | `B-01` [Hash Generator](https://panetool.com/tools/hash-generator) · `B-04` [JWT Decoder](https://panetool.com/tools/jwt-decoder) · `B-06` [AES-256-GCM](https://panetool.com/tools/aes-text-cipher) · `B-31` [X.509 Cert Generator](https://panetool.com/tools/x509-self-signed-cert-gen) |
| **C** | [**Encoders & Radix**](TOOLS.md#hall-c) | 31 | `C-01` [Base64 Encoder](https://panetool.com/tools/base64-encoder) · `C-03` [URL Parser](https://panetool.com/tools/url-parser) · `C-15` [Protobuf Decoder](https://panetool.com/tools/protobuf-raw-decoder) · `C-31` [Ciphers & NATO Lab](https://panetool.com/tools/classical-cipher-phonetic-codec) |
| **D** | [**Data & Diff**](TOOLS.md#hall-d) | 31 | `D-01` [JSON Formatter](https://panetool.com/tools/json-formatter) · `D-03` [Text & Code Diff](https://panetool.com/tools/text-diff) · `D-08` [cURL to Code](https://panetool.com/tools/curl-to-code) · `D-31` [Table Diff by Key](https://panetool.com/tools/csv-table-diff-comparator) |
| **E** | [**Web & Network**](TOOLS.md#hall-e) | 31 | `E-01` [Cron Explainer](https://panetool.com/tools/cron-explainer) · `E-04` [IPv4 / CIDR](https://panetool.com/tools/ipv4-subnet) · `E-08` [Docker Compose](https://panetool.com/tools/docker-run-to-compose) · `E-31` [Mouse Hz Test](https://panetool.com/tools/mouse-polling-doubleclick-test) |
| **F** | [**Text & Regex**](TOOLS.md#hall-f) | 31 | `F-01` [Regex Tester](https://panetool.com/tools/regex-tester) · `F-04` [Markdown Editor](https://panetool.com/tools/markdown-live-editor) · `F-14` [LLM Token Counter](https://panetool.com/tools/llm-token-counter) · `F-31` [Text Magnifier](https://panetool.com/tools/text-magnifier) |

> **[Browse the complete 324-tool directory →](TOOLS.md)** · Available in **English**, **简体中文**, and **日本語** with instant multilingual search.

---

## ⌨️ Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `⌘K` / `Ctrl + K` | Open Command Palette (search tools, saved presets, or compute inline) |
| `⌘\` / `Ctrl + \` | Toggle side-by-side Split Pane workbench |
| `⌘.` / `Ctrl + .` | Toggle right-edge Temp Asset Shelf drawer |
| `⌘⇧C` / `Ctrl + Shift + C` | Copy the active tool's primary output immediately |
| `⌘V` / `Ctrl + V` | Omni Paste anywhere — instant decode/compute or file routing |
| `Drag & Drop` | Drop files or folders onto the Omni Desk or **any tool card** to open preloaded |
| `Enter` / `⌘↵` *(in Omni Desk)* | Copy computed result (single-line `Enter`, multi-line `⌘↵`) or launch top match |
| `Tab` *(in Omni / `⌘K`)* | Send detected payload directly into the top matching tool |
| `Alt + T` | Cycle through all 5 visual styles |
| `Alt + D` | Toggle Light / Dark mode |
| `Esc` | Clear Omni Desk / close Command Palette |

---

## 🐳 Self-Host in 10 Seconds (Single Docker Container)

Run the entire PaneTool workbench — **330+ local tools**, **private AirPane P2P signaling**, **private BurnDrop secrets & pickup codes**, **private HookBin webhook catcher**, **AI Privacy Airlock**, and **batch pipelines** — inside one lightweight container with **zero external databases** (no Postgres, no Redis) and **zero telemetry**.

Supports both **`linux/amd64`** and **`linux/arm64`** (NAS, Raspberry Pi, Apple Silicon, x86 servers).

```bash
docker run -d \
  --name panetool \
  --restart unless-stopped \
  -p 5541:5541 \
  -v panetool-data:/data \
  ghcr.io/jyjyxt/pane-tool:latest
```

Or deploy with [docker-compose.yml](docker-compose.yml):

```bash
docker compose up -d
```

Then open **`http://localhost:5541`** (health check at `/healthz`).

### Self-Hosted Highlights & Environment Variables

| Variable | Default (Docker) | Purpose |
| :--- | :--- | :--- |
| `PORT` / `HOST` | `5541` / `0.0.0.0` | HTTP server bind port and address |
| `SELF_HOSTED` | `true` | Disables all third-party analytics/GTM scripts in SSR & client HTML |
| `PANETOOL_DATA_DIR` | `/data` | Single volume for AirPane signaling, BurnDrop, HookBin & SQLite state |
| `PANETOOL_OFFLINE_FONTS` | `false` | Set `true` in air-gapped LANs to skip Google Fonts requests completely |
| `PUBLIC_SITE_URL` | *(auto)* | Optional public origin when served behind Caddy / Nginx / Traefik |

> **LAN HTTPS tip:** Browsers restrict Web Crypto (`crypto.subtle`), clipboard write, and camera QR scanning on plain `http://192.168.x.x` origins (while `http://localhost` works fine). Put PaneTool behind your reverse proxy with HTTPS (Caddy / Nginx Proxy Manager / Traefik / Tailscale) for full LAN functionality.

---

## 💬 Community & Feedback

Have a tool idea, found a bug, or want to share your favorite workflow? Join our Telegram group:

- **Telegram:** [https://t.me/+i8FQUwBJl6ZmMzdl](https://t.me/+i8FQUwBJl6ZmMzdl)

<img src="public/panetool-qrcode.svg" alt="PaneTool Telegram QR Code" width="160" />

---

## 📄 License

Released under the [MIT + NO CLAUDE License (MITNC-1.0)](LICENSE).
