# E-Ink Sketch Bento Design Standard (`eink`)

> Reference: BookOrbit / KOReader Bento Dashboard UI + Hand-Inked Pen & Paper Sketchbook Aesthetic
> Applied to: PaneTool as Theme #5 (`data-theme="eink"`, `E-Ink Sketch · 纸墨手绘`)

---

## 1. Aesthetic DNA

- **Core Identity**: **Hand-Inked Monochrome E-Ink Bento** — combines the modular Bento clarity of modern E-Ink reader dashboards with the tactile warmth of a fountain-pen notebook (dot-grid paper, double-traced organic borders, 45° diagonal pen-hatched shadows, wobbly SVG ink rules, and sketched display typography).
- **Monochrome Restraint + Readable CJK & Code**:
  - UI chrome stays strictly in warm Carta paper & fountain-pen ink tones (with inverted chalk-on-charcoal dark mode).
  - Display titles, brand wordmark, big stat counts, and Hero Clock numerals use **Shantell Sans** for expressive hand-lettered charm, while body copy, CJK labels, and code blocks remain on crisp **Noto Sans** & **JetBrains Mono**.

---

## 2. Color Tokens

### 2.1 Light Mode (`[data-theme='eink']`) — Dot-Grid Carta Sketchbook

| Semantic Role | CSS Variable | Value | Notes |
| :--- | :--- | :--- | :--- |
| Canvas | `--pt-bg` | `#F2F0E8` | Warm matte Carta notebook paper + `22px` dot-grid |
| Sidebar | `--pt-sidebar-bg` | `#EAE7DD` | Slightly deeper paper rail with subtle dot-grid |
| Surface (Card / Panel) | `--pt-surface` | `#F8F6F0` | Hand-outlined Bento card |
| Surface Alt | `--pt-surface-alt` | `#E7E4DA` | Dashed notebook sub-panels |
| Surface Elevated | `--pt-surface-elevated` | `#FDFCF7` | Crisp paper white for inputs & hovered cards |
| Dark Contrast Panel | `--pt-surface-dark` | `#181816` | Inverted carbon ink card with hollow double-line offset |
| Primary Ink / Accent | `--pt-ink` / `--pt-accent` | `#181816` | Fountain-pen carbon black |
| Border | `--pt-border` | `#252421` | `1.5–1.75px` hand-inked stroke |
| Hatching Tint | `--pt-eink-hatch-strong` | `rgba(24, 24, 22, 0.24)` | 45° pen-hatched cast shadows & fills |

### 2.2 Dark Mode (`[data-theme='eink'][data-color-mode='dark']`) — Inverted Night Sketchpad

| Semantic Role | CSS Variable | Value | Notes |
| :--- | :--- | :--- | :--- |
| Canvas | `--pt-bg` | `#131311` | Matte night sketchpad + chalk dot-grid |
| Surface (Card / Panel) | `--pt-surface` | `#1A1A17` | Night Bento card |
| Primary Ink / Accent | `--pt-ink` / `--pt-accent` | `#F0EEE6` | Inverted chalk-white ink & pill CTAs |
| Border | `--pt-border` | `#5A5850` | Clean night ink hairline |
| Strong Border | `--pt-border-strong` | `#DEDBD0` | Emphasized active outlines |

---

## 3. Hand-Drawn Signature Motifs

1. **Organic Asymmetric Radii**:
   - Cards alternate between `--pt-eink-r-card` (`18px 13px 20px 14px / 14px 19px 13px 17px`) and `--pt-eink-r-card-alt` on `:nth-child(2n)` so adjacent Bento tiles feel individually hand-drawn.
   - Pills use the classic organic sketchy pill curve (`255px 16px 225px 16px / 16px 225px 16px 255px`).
2. **Double-Traced Borders + 45° Pen-Hatched Cast Shadows**:
   - `.pt-panel` and `.pt-tool-card` carry an inner double-pen trace (`inset` hairline) plus a `::after` 45° diagonal pen-hatched shadow offset `4.5–5px` down-right.
3. **Inline SVG Wobbly Fountain-Pen Rules**:
   - `.pt-divider`: Hand-sketched wobbly horizontal SVG stroke with centered `✦ • ✦` ink sparkle.
   - `.pt-panel-header`: Subtle hand-drawn SVG underline instead of a straight border.
4. **45° Pen-Hatched Accents**:
   - `.pt-top-rule`: Hand-outlined progress track filled on the left with 45° fountain-pen hatching and an organic ink pip.
   - `.pt-tool-card[data-saved='true']`: Double-inked frame + top-right hatched bookmark tab.
5. **Hand-Inked Mechanical Odometer Clock (`.pt-hero-clock`)**:
   - Hours and minutes render in **Shantell Sans** inside alternating organic solid ink-black blocks over a 45° micro-hatched paper readout.
