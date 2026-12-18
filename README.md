# PaneTool

**English** | [简体中文](README.zh-CN.md) | [日本語](README.ja.md)

**A fast, privacy-first everyday toolbox running 100% locally in your browser — with switchable visual styles and customizable tool visibility.**

Live at **[panetool.com](https://panetool.com)** · **[311 free tools across 10 categories](TOOLS.md)** covering images, videos, timers, random pickers, generators, and developer utilities. Zero file uploads, no account required.

---

## Switchable Visual Worlds

Every visual style keeps the exact same layout — switching styles changes only the paper palette, borders, ornaments, and typography with zero layout shift. All styles support **Light**, **Dark**, and **System** color modes.

![PaneTool — E-Ink Sketch visual style](docs/screenshots/style-eink.webp)
**E-Ink Sketch · 纸墨手绘** — *Dot-grid Carta paper, hand-inked double borders, 45° pen hatching & sketched display numerals*

| **Ukiyo-e Press · 浮世版画** | **ANSI BBS · 夜猫终端** |
| :---: | :---: |
| ![PaneTool — Ukiyo-e Press visual style](docs/screenshots/style-ukiyoe.webp) | ![PaneTool — ANSI BBS visual style](docs/screenshots/style-ansi-bbs.webp) |
| *Kozo paper, kento corner notches, stepped cartouches & double-line woodblock frames* | *CRT phosphor cyan, corner-node terminal boxes, cobalt `[BRACKET]` buttons & scanlines* |

Includes five built-in visual worlds (defaulting to **Nudge Dial · 旋钮触感**, with **Doujin Catalog · 同人目录** also previewed below):

- **Nudge Dial (`旋钮触感`, default)** — Matte ceramic & obsidian hardware chassis, 3D tactile rose/violet pills, dial tick ruler & yellow sticker badge
- **E-Ink Sketch (`纸墨手绘`)** — Dot-grid Carta paper, hand-inked double borders, 45° pen hatching & sketched display numerals
- **Ukiyo-e Press (`浮世版画`)** — Warm kozo paper, indigo & vermilion ink, editorial woodblock serif
- **Doujin Catalog (`同人目录`)** — Newsprint pulp, hard-offset zine cards, dashed tear-off rules & blue pen bookmarks
- **ANSI BBS (`夜猫终端`)** — CRT phosphor cyan, corner-node terminal boxes & cobalt bracket controls

> Tip: Press `Alt + T` anywhere to cycle visual styles, or `Alt + D` to toggle Light / Dark mode. You can also deep-link via `?theme=nudge|eink|ukiyoe|doujin|ansi-bbs&mode=light|dark|system&lang=en|zh-CN|ja`.

---

## Customizable Tool Selection

Keep your workspace focused. Toggle individual tools or entire categories on and off from **Settings → Supported Tools** so only the utilities you actually use appear in the catalog, sidebar, saved list, and `⌘K` quick search. Your preferences stay saved locally in your browser.

![PaneTool — Customizable tool catalog in Doujin Catalog style](docs/screenshots/tool-catalog-toggle.webp)
*Managing visible tools and categories (shown in **Doujin Catalog · 同人目录** style)*

---

## Highlights

- **100% Local & Private** — Image editing, AI background removal, OCR, video conversion, timers, hashing, and diffing all run directly in your browser. Your files and inputs never leave your device.
- **Free & Zero Signup** — Use every tool immediately with no accounts, paywalls, or watermarks.
- **Instant Command Palette** — Press `⌘K` / `Ctrl + K` to search and jump to any enabled tool by name, code (e.g. `A-01`, `V-01`), or multilingual keyword.
- **Bookmarks & Recent History** — Pin frequently used tools to **Saved** and pick up right where you left off.
- **Trilingual UI (`EN` / `简体中文` / `日本語`)** — Switch interface copy, tool descriptions, guides, and search keywords instantly.

---

## Included Tools (311)

| Hall | Category | Count | Featured Tools |
| :--- | :--- | :---: | :--- |
| **A** | [**Images & Graphics**](TOOLS.md#hall-a) | 47 | `A-01` [Image Compressor](https://panetool.com/tools/image-compressor) · `A-24` [Local AI Background Remover](https://panetool.com/tools/image-bg-remover) · `A-25` [Image OCR](https://panetool.com/tools/image-ocr) · `A-47` [AI Footprint Remover](https://panetool.com/tools/ai-footprint-remover) |
| **V** | [**Videos & Motion**](TOOLS.md#hall-v) | 28 | `V-01` [Video Format Converter](https://panetool.com/tools/video-converter) · `V-04` [Video to GIF](https://panetool.com/tools/video-to-gif) · `V-13` [Screen Recorder](https://panetool.com/tools/screen-recorder) · `V-28` [Video Boomerang & Loop](https://panetool.com/tools/video-boomerang-loop) |
| **R** | [**Random & Chance**](TOOLS.md#hall-r) | 27 | `R-01` [Dice Roller](https://panetool.com/tools/dice-roller) · `R-03` [Spin the Wheel](https://panetool.com/tools/spin-wheel) · `R-11` [Tournament Bracket](https://panetool.com/tools/tournament-bracket-gen) · `R-27` [Marble Run Picker](https://panetool.com/tools/pinball-marble-picker) |
| **H** | [**Design & Generators**](TOOLS.md#hall-h) | 31 | `H-03` [Vector QR Code](https://panetool.com/tools/qr-code) · `H-12` [Tailwind Color Scale](https://panetool.com/tools/tailwind-color-shades) · `H-18` [Mesh Gradient](https://panetool.com/tools/css-mesh-gradient) · `H-21` [Contrast Matrix](https://panetool.com/tools/color-contrast-matrix) |
| **G** | [**Time & Clocks**](TOOLS.md#hall-g) | 29 | `G-01` [Unix Timestamp](https://panetool.com/tools/timestamp) · `G-04` [Pomodoro Timer](https://panetool.com/tools/pomodoro-timer) · `G-11` [Meeting Timezone Planner](https://panetool.com/tools/meeting-timezone-planner) · `G-29` [Market Hours Clock](https://panetool.com/tools/market-hours-clock) |
| **B** | [**Crypto & Security**](TOOLS.md#hall-b) | 30 | `B-01` [Hash Generator](https://panetool.com/tools/hash-generator) · `B-04` [JWT Decoder](https://panetool.com/tools/jwt-decoder) · `B-06` [AES-256-GCM Encryptor](https://panetool.com/tools/aes-text-cipher) · `B-30` [CSR Generator & Decoder](https://panetool.com/tools/csr-generator-inspector) |
| **C** | [**Encoders & Radix**](TOOLS.md#hall-c) | 30 | `C-01` [Base64 Encoder](https://panetool.com/tools/base64-encoder) · `C-03` [URL Parser](https://panetool.com/tools/url-parser) · `C-15` [Protobuf Raw Decoder](https://panetool.com/tools/protobuf-raw-decoder) · `C-30` [BSON Codec & Inspector](https://panetool.com/tools/bson-codec-inspector) |
| **D** | [**Data & Diff**](TOOLS.md#hall-d) | 30 | `D-01` [JSON Formatter](https://panetool.com/tools/json-formatter) · `D-03` [Text & Code Diff](https://panetool.com/tools/text-diff) · `D-08` [cURL to Code](https://panetool.com/tools/curl-to-code) · `D-30` [3-Way Merge Resolver](https://panetool.com/tools/three-way-merge-resolver) |
| **E** | [**Web & Network**](TOOLS.md#hall-e) | 30 | `E-01` [Cron Explainer](https://panetool.com/tools/cron-explainer) · `E-04` [IPv4 / CIDR Subnet](https://panetool.com/tools/ipv4-subnet) · `E-08` [Docker Run ↔ Compose](https://panetool.com/tools/docker-run-to-compose) · `E-30` [Rate Limit & Backoff](https://panetool.com/tools/rate-limit-backoff-lab) |
| **F** | [**Text & Regex**](TOOLS.md#hall-f) | 29 | `F-01` [Regex Tester](https://panetool.com/tools/regex-tester) · `F-04` [Markdown Live Editor](https://panetool.com/tools/markdown-live-editor) · `F-14` [LLM Token Counter](https://panetool.com/tools/llm-token-counter) · `F-29` [ICU MessageFormat Lab](https://panetool.com/tools/icu-messageformat-lab) |

> **[Browse all 311 tools →](TOOLS.md)** · Or search interactively at **[panetool.com](https://panetool.com)** with `⌘K` / `Ctrl + K`.

---

## Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `⌘K` / `Ctrl + K` | Open / close Command Palette |
| `Alt + T` | Cycle visual style |
| `Alt + D` | Toggle Light / Dark mode |
| `Esc` | Close Command Palette |

---

## Contact & Feedback

Found a bug, have a tool request, or want to get in touch? Join our Telegram group:

- **Telegram:** [https://t.me/+i8FQUwBJl6ZmMzdl](https://t.me/+i8FQUwBJl6ZmMzdl)

<img src="public/panetool-qrcode.svg" alt="PaneTool Telegram QR Code" width="180" />

