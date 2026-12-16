# PaneTool

**English** | [简体中文](README.zh-CN.md) | [日本語](README.ja.md)

**A fast, privacy-first everyday toolbox running 100% locally in your browser — with switchable visual styles and customizable tool visibility.**

Live at **[panetool.com](https://panetool.com)** · **286 free tools across 10 categories** covering images, videos, timers, random pickers, generators, and developer utilities. Zero file uploads, no account required.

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

## Included Tools (286)

| Hall | Category | Count | Featured Tools |
| :--- | :--- | :---: | :--- |
| **A** | [**Images & Graphics**](TOOLS.md#hall-a) | 46 | `A-01` Image Compressor · `A-24` Local AI Background Remover · `A-25` Image OCR · `A-39` PDF Merger |
| **V** | [**Videos & Motion**](TOOLS.md#hall-v) | 24 | `V-01` Video Format Converter · `V-04` Video to GIF · `V-13` Screen Recorder · `V-16` Audio Waveform Trimmer |
| **R** | [**Random & Chance**](TOOLS.md#hall-r) | 23 | `R-01` Dice Roller · `R-03` Spin the Wheel · `R-11` Tournament Bracket · `R-23` Capsule Gachapon Raffle |
| **H** | [**Design & Generators**](TOOLS.md#hall-h) | 31 | `H-03` Vector QR Code · `H-12` Tailwind Color Scale · `H-18` Mesh Gradient · `H-21` Contrast Matrix |
| **G** | [**Time & Clocks**](TOOLS.md#hall-g) | 27 | `G-01` Unix Timestamp · `G-04` Pomodoro Timer · `G-11` Meeting Timezone Planner · `G-22` Focus Sound Mixer |
| **B** | [**Crypto & Security**](TOOLS.md#hall-b) | 26 | `B-01` Hash Generator · `B-04` JWT Decoder · `B-06` AES-256-GCM Encryptor · `B-15` X.509 Cert Decoder |
| **C** | [**Encoders & Radix**](TOOLS.md#hall-c) | 26 | `C-01` Base64 Encoder · `C-03` URL Parser · `C-15` Protobuf Raw Decoder · `C-20` AI Image PNG Info |
| **D** | [**Data & Diff**](TOOLS.md#hall-d) | 28 | `D-01` JSON Formatter · `D-03` Text & Code Diff · `D-08` cURL to Code · `D-25` OpenAPI Inspector |
| **E** | [**Web & Network**](TOOLS.md#hall-e) | 28 | `E-01` Cron Explainer · `E-04` IPv4 / CIDR Subnet · `E-08` Docker Run ↔ Compose · `E-28` OAuth 2.0 & PKCE Lab |
| **F** | [**Text & Regex**](TOOLS.md#hall-f) | 27 | `F-01` Regex Tester · `F-04` Markdown Live Editor · `F-14` LLM Token Counter · `F-26` PII Text Redactor |

> **[Browse all 286 tools →](TOOLS.md)** · Or search interactively at **[panetool.com](https://panetool.com)** with `⌘K` / `Ctrl + K`.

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

