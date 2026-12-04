# PaneTool

**English** | [简体中文](README.zh-CN.md) | [日本語](README.ja.md)

**A fast, privacy-first everyday local toolbox with switchable visual worlds and customizable tool visibility.**

Live at **[panetool.com](https://panetool.com)** · 31 everyday image, data, text, and web utilities running 100% locally in your browser.

---

## Switchable Visual Worlds

Every visual style shares the exact same layout geometry — switching themes swaps only the paper palette, borders, ornaments, and typography with zero layout shift. All themes support **Light**, **Dark**, and **System** color modes.

| **Ukiyo-e Press · 浮世版画** | **ANSI BBS · 夜猫终端** |
| :---: | :---: |
| ![PaneTool — Ukiyo-e Press visual style](docs/screenshots/style-ukiyoe.webp) | ![PaneTool — ANSI BBS visual style](docs/screenshots/style-ansi-bbs.webp) |
| *Kozo paper, kento corner notches, stepped cartouches & double-line woodblock frames* | *CRT phosphor cyan, corner-node terminal boxes, cobalt `[BRACKET]` buttons & scanlines* |

Includes three built-in visual worlds (also previewed with **Doujin Catalog · 同人目录** below):

- **Ukiyo-e Press (`浮世版画`)** — Warm kozo paper, indigo & vermilion ink, editorial woodblock serif
- **Doujin Catalog (`同人目录`)** — Newsprint pulp, hard-offset zine cards, dashed tear-off rules & blue pen bookmarks
- **ANSI BBS (`夜猫终端`)** — CRT phosphor cyan, corner-node terminal boxes & cobalt bracket controls

> Tip: Press `Alt + T` anywhere to cycle visual styles, or `Alt + D` to toggle Light / Dark mode. You can also deep-link via `?theme=ukiyoe|doujin|ansi-bbs&mode=light|dark|system`.

---

## Customizable Tool Selection

Keep your workspace focused. Toggle individual tools or entire categories on and off from **Settings → Supported Tools** so only the utilities you actually use appear in the catalog, sidebar, saved list, and `⌘K` quick search. Preferences are stored locally in your browser.

![PaneTool — Customizable tool catalog in Doujin Catalog style](docs/screenshots/tool-catalog-toggle.webp)
*Managing visible tools and categories (shown in **Doujin Catalog · 同人目录** style)*

---

## Highlights

- **100% Client-Side & Private** — Hashing, JWT decoding, diffing, encoding, and QR generation all run locally in the browser. Nothing leaves your machine.
- **Instant Command Palette** — Press `⌘K` / `Ctrl+K` to search and jump to any enabled tool by name, code, or keyword.
- **Bookmarks & Recent History** — Pin frequently used tools to **Saved** and pick up right where you left off.
- **Trilingual UI (`EN` / `简体中文` / `日本語`)** — Switch interface copy, tool descriptions, and search keywords instantly.

---

## Included Tools (31)

| Hall | Category | Tools |
| :--- | :--- | :--- |
| **A** | **Images & Graphics** | `A-01` Image Compressor · `A-02` Image Format Converter (PNG / JPEG / WebP / AVIF / BMP / ICO / SVG) · `A-03` Image Resizer & Presets · `A-04` Image Cropper & Avatar Mask · `A-05` Rotate, Flip & Round Corners · `A-06` Photo Filters & Adjustments · `A-07` Image Watermark Studio · `A-08` Favicon & App Icon Generator · `A-09` Image Color Picker & Palette · `A-10` Image EXIF Inspector & Stripper |
| **B** | **Crypto & Security** | `B-01` Hash Generator (MD5 / SHA-1 / SHA-256 / SHA-384 / SHA-512) · `B-02` UUID (v4 / v7) & NanoID Generator · `B-03` Token & Password Generator · `B-04` JWT Decoder & Inspector · `B-05` HMAC Signature Generator |
| **C** | **Encoders & Colors** | `C-01` Base64 & Data-URI Codec · `C-02` URL Parser & Codec · `C-03` Number Base Converter (Radix 2–36) · `C-04` Color Converter & WCAG Contrast |
| **D** | **Data & Diff** | `D-01` JSON Formatter & Minifier · `D-02` JSON ↔ YAML & CSV · `D-03` Text & Code Diff Checker |
| **E** | **Web & Network** | `E-01` Cron Expression Explainer · `E-02` HTTP Status Reference · `E-03` Chmod Permission Calculator · `E-04` IPv4 / CIDR Subnet Calculator |
| **F** | **Text & Regex** | `F-01` Regex Tester & Replacer · `F-02` Case Converter & Stats · `F-03` Slug & Copy Generator |
| **G** | **Time & Media** | `G-01` Unix Timestamp Converter · `G-02` Vector QR Code Generator (SVG) |

---

## Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `⌘K` / `Ctrl + K` | Open / close Command Palette |
| `Alt + T` | Cycle visual style |
| `Alt + D` | Toggle Light / Dark mode |
| `Esc` | Close Command Palette |

---

## Tech Stack

- **Framework**: [TanStack Start](https://tanstack.com/start) + [TanStack Router](https://tanstack.com/router) (file-based routing)
- **UI**: React 19, TypeScript, [Tailwind CSS v4](https://tailwindcss.com/), [Lucide Icons](https://lucide.dev/)
- **Styling Engine**: CSS custom properties (`[data-theme]` & `[data-color-mode]`) with shared DOM geometry across all themes
- **Build & Hosting**: Vite 8 + Cloudflare Workers (`wrangler`)

---

## Development

Requires **Node.js 22+** and **pnpm**.

```bash
# Install dependencies
pnpm install

# Start local dev server (http://localhost:5539)
pnpm dev

# Production build
pnpm build

# Preview production build
pnpm preview

# Build and deploy to Cloudflare Workers
pnpm deploy
```

### Project Structure

```text
src/
├── components/
│   ├── catalog/      # Tool catalog grid & tool workspace frame
│   ├── settings/     # Appearance, language & tool visibility controls
│   ├── shells/       # Unified AppShell shared across all visual worlds
│   └── ui/           # Primitives, CommandPalette & theme ornaments
├── i18n/             # English, Simplified Chinese & Japanese locales
├── routes/           # File-based TanStack Router routes
├── store/            # Local-storage backed favorites, recents & visibility
├── themes/           # Theme registry, provider & CSS visual worlds
└── tools/            # Category definitions, tool registry & 21 tool implementations
```
