# E-Ink Bento Design Standard (`eink`)

> Reference: BookOrbit / KOReader Bento Dashboard UI (`koreader-plugin-preview.webp`)
> Applied to: PaneTool as Theme #5 (`data-theme="eink"`, `E-Ink Bento · 纸墨便当`)

---

## 1. Aesthetic DNA

- **Core Identity**: **Paper-First Monochrome Bento Minimalism** — inspired by modern E-Ink reader dashboards, Neo-Swiss typographic grids, and tactile mechanical desk widgets.
- **Zero-Shadow, Crisp-Hairline Discipline**:
  - **No drop shadows, no blur, no glassmorphism, no colored glows.**
  - Visual hierarchy is established purely through **warm Carta paper tones**, **crisp `1px` carbon ink borders**, **solid inverted ink blocks**, and **bold typographic scale**.
  - UI chrome stays strictly monochrome so content, diagrams, and interactive previews naturally stand out.

---

## 2. Color Tokens

### 2.1 Light Mode (`[data-theme='eink']`) — Daylight Carta Paper (Primary Signature)

| Semantic Role | CSS Variable | Value | Notes |
| :--- | :--- | :--- | :--- |
| Canvas | `--pt-bg` | `#F2F1ED` | Matte warm E-Ink Carta paper |
| Sidebar | `--pt-sidebar-bg` | `#EAE8E2` | Subtle contrast paper rail |
| Surface (Card / Panel) | `--pt-surface` | `#F7F6F2` | Flat Bento card surface |
| Surface Alt (Recessed) | `--pt-surface-alt` | `#E8E6DF` | Recessed wells, stat tiles, clock frame |
| Surface Elevated | `--pt-surface-elevated` | `#FDFCFA` | Crisp paper white for inputs & hovered tiles |
| Dark Contrast Panel | `--pt-surface-dark` | `#141414` | Signature inverted carbon ink hero tile |
| Primary Ink | `--pt-ink` | `#141414` | Deep carbon ink |
| Secondary Ink | `--pt-ink-soft` | `#3E3E3B` | Body copy & descriptions |
| Muted Ink | `--pt-ink-muted` | `#6E6D67` | Metadata, labels & captions |
| Border | `--pt-border` | `#262624` | Crisp 1px Bento tile outline |
| Subtle Border | `--pt-border-subtle` | `rgba(20, 20, 20, 0.16)` | Internal hairlines & chip outlines |
| Strong Border | `--pt-border-strong` | `#111110` | Active outlines & modal sheet border |
| Primary Accent | `--pt-accent` | `#141414` | Solid carbon ink pill CTAs & active nav |
| Secondary Accent | `--pt-accent-2` | `#464642` | Graphite ink secondary badges |

### 2.2 Dark Mode (`[data-theme='eink'][data-color-mode='dark']`) — Inverted Night Reader

| Semantic Role | CSS Variable | Value | Notes |
| :--- | :--- | :--- | :--- |
| Canvas | `--pt-bg` | `#121211` | Matte night E-Ink screen |
| Sidebar | `--pt-sidebar-bg` | `#0D0D0C` | Slightly deeper rail |
| Surface (Card / Panel) | `--pt-surface` | `#181816` | Night Bento card |
| Surface Alt | `--pt-surface-alt` | `#20201D` | Recessed tracks & tiles |
| Surface Elevated | `--pt-surface-elevated` | `#242421` | Inputs & hovered cards |
| Dark Contrast Panel | `--pt-surface-dark` | `#0A0A09` | High-contrast framed card |
| Primary Ink / Accent | `--pt-ink` / `--pt-accent` | `#F0EFEA` | Inverted warm paper-white ink & pill CTAs |
| Border | `--pt-border` | `#484843` | Clean night hairline |
| Strong Border | `--pt-border-strong` | `#D8D6CE` | High-contrast active outline |

---

## 3. Shape, Material & Signature Motifs

1. **Radii (Bento Tiles + Full Pill Controls)**:
   - `--pt-radius-card`: `14px`
   - `--pt-radius-input`: `10px`
   - `--pt-radius-btn`: `9999px`
   - `--pt-radius-pill`: `9999px`
2. **Subtle Paper Grain**:
   - Very light matte micro-grain (`--pt-paper-grain-opacity: 0.028` in light, `0.025` in dark).
3. **Signature Motifs Mapped to PaneTool Classes**:
   - `.pt-top-rule`: Segmented reading-progress track (solid ink completed segments + muted remaining track segments).
   - `.pt-divider`: Crisp Swiss hairline interrupted by centered e-ink pagination dots (`• ○ ○`).
   - `.pt-btn-primary` / `.pt-btn-secondary`: Solid carbon-ink pill vs. crisp ink-outlined paper pill (`Resume` / `Details` pairing).
   - `.pt-tool-card[data-saved='true']`: Crisp solid ink outline + centered top monochrome bookmark bar.
   - `.pt-stamp-*`: Transformed into widget size tag, solid inverted glyph tile, and monochrome pill badge.
   - `.pt-hero-clock`: Styled as a **Mechanical Odometer Counter Widget** — hours and minutes render inside individual solid ink-black rounded digit cells, paired with an outlined paper seconds cell and zero-glow monochrome graduation ticks.

---

## 4. Typography

- **Display & UI**: `'Noto Sans', 'Inter', 'PingFang SC', 'Hiragino Sans', 'Microsoft YaHei', sans-serif` (`text-transform: none`, `letter-spacing: -0.025em`).
- **Monospace / Readouts**: `'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace` with `tabular-nums`.
