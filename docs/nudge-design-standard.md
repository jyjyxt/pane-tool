# Nudge Tactile Hardware Design Standard (`nudge`)

> Reference: `https://nudge-try.vercel.app/`
> Applied to: PaneTool as Theme #4 (`data-theme="nudge"`, default theme, `colorMode="system"`, primary accent Rose Duration `#F5326F`)

---

## 1. Aesthetic DNA

- **Core Identity**: **Tactile Hardware Dark** — an understated matte hardware chassis inspired by precision rotary dials, paired with buoyant, high-chroma tactile pill controls and a single tilted sticker motif.
- **85 / 10 / 5 Ratio**:
  - **85% Neutral Matte Canvas**: Deep cool-tinted obsidian (`#0B0B0C` in dark) or warm industrial ceramic (`#F4F4F1` in light) so the tools remain the hero.
  - **10% Graphite Precision Structure**: Hairline borders, dial tick marks, recessed inputs, and tabular metadata.
  - **5% High-Chroma Tactile Controls**: 3D-beveled pill buttons, active badges, needle-red tick indicator, and tilted yellow sticker badges.

---

## 2. Color Tokens

### 2.1 Dark Mode (`[data-theme='nudge'][data-color-mode='dark']`) — Primary Signature

| Semantic Role | CSS Variable | Value | Notes |
| :--- | :--- | :--- | :--- |
| Canvas | `--pt-bg` | `#0B0B0C` | Matches reference `oklch(0.15 0.002 286.141)` |
| Sidebar | `--pt-sidebar-bg` | `#09090A` | Slightly recessed navigation rail |
| Surface (Card / Panel) | `--pt-surface` | `#121214` | Matches reference favicon chassis |
| Surface Alt (Recessed) | `--pt-surface-alt` | `#17171A` | Recessed tracks, stat tiles, code well |
| Surface Elevated | `--pt-surface-elevated` | `#1F1F22` | Hovered cards, inputs, raised pills |
| Dark Contrast Panel | `--pt-surface-dark` | `#161619` | Elevated instrument card with top highlight |
| Primary Ink | `--pt-ink` | `#F5F5F7` | Crisp cool off-white |
| Secondary Ink | `--pt-ink-soft` | `#C2C2C8` | Body copy |
| Muted Ink | `--pt-ink-muted` | `#8F8F94` | Captions, dial labels, metadata |
| Border | `--pt-border` | `#2D2D2E` | Dial arc & pill housing |
| Subtle Border | `--pt-border-subtle` | `rgba(255, 255, 255, 0.08)` | Internal hairlines |
| Strong Border | `--pt-border-strong` | `#454548` | Highlighted ticks & active outline |

### 2.2 Light Mode (`[data-theme='nudge']`) — Industrial Ceramic Light

| Semantic Role | CSS Variable | Value | Notes |
| :--- | :--- | :--- | :--- |
| Canvas | `--pt-bg` | `#F4F4F1` | Soft matte ceramic |
| Sidebar | `--pt-sidebar-bg` | `#ECECE8` | Subtle contrast rail |
| Surface (Card / Panel) | `--pt-surface` | `#FBFAF7` | Matches reference sticker cream border |
| Surface Alt (Recessed) | `--pt-surface-alt` | `#EEEEEA` | Recessed tracks & secondary panels |
| Surface Elevated | `--pt-surface-elevated` | `#FFFFFF` | Inputs & raised controls |
| Dark Contrast Panel | `--pt-surface-dark` | `#121214` | Signature dark hardware island |
| Primary Ink | `--pt-ink` | `#121214` | High-contrast obsidian |
| Secondary Ink | `--pt-ink-soft` | `#46464C` | Body copy |
| Muted Ink | `--pt-ink-muted` | `#74747C` | Labels & secondary metadata |
| Border | `--pt-border` | `#D6D6DA` | Clean industrial hairline |
| Subtle Border | `--pt-border-subtle` | `rgba(18, 18, 20, 0.09)` | Soft dividers |
| Strong Border | `--pt-border-strong` | `#AEAEB6` | Emphasized controls |

### 2.3 Six-Color Hardware Pill Spectrum

| Color Name | Base | 3D Lip / Shade | Ink | Assigned Role |
| :--- | :--- | :--- | :--- | :--- |
| **Rose Duration (Primary)** | `#F5326F` (Light: `#E0245E`) | `#9E1C46` (Light: `#94143C`) | `#FFFFFF` | `--pt-accent` primary CTA, active nav, focus rings |
| **Violet Easing (Secondary)** | `#8457EA` (Light: `#7346D9`) | `#5C38AD` (Light: `#4D289E`) | `#FFFFFF` | `--pt-accent-2` secondary accent, secondary badges |
| **Cyan Radius** | `#10A8CB` (Light: `#0D92B2`) | `#0A6F87` | `#FFFFFF` | Saved tool indicator (`data-saved="true"`) & bookmark highlight |
| **Lime Bounce** | `#B8E62D` (Light: `#6B9B00` / `--pt-success: #5F8C00`) | `#688316` | `#0B0B0C` (Light: `#FFFFFF`) | `--pt-nudge-lime` / `--pt-success` success states & diff additions |
| **Sticker Yellow** | `#F5E648` | Border `#FBFAF7` (Light: `#121214`) | `#0B0B0C` | Tilted sticker badge (sidebar stamp / version tag) |
| **Needle Signal Red** | `#FF473C` (Light: `#E0342A`) | `#BB352D` | `#FFFFFF` | Top dial rule needle & `--pt-danger` destructive states |

---

## 3. Shape, Material & Signature Motifs

1. **Radii (Squircle + Full Pill)**:
   - `--pt-radius-card`: `16px`
   - `--pt-radius-input`: `12px`
   - `--pt-radius-btn`: `9999px`
   - `--pt-radius-pill`: `9999px`
2. **3D Tactile Pill Bevel** (sampled directly from Nudge control pills):
   - Resting: `box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.32), inset 0 -3px 0 <shade>, 0 4px 14px var(--pt-accent-soft)`
   - Pressed (`:active`): `transform: translateY(1.5px) scale(0.985)` with lip compressed to `inset 0 -1px 0 <shade>`.
3. **Matte Noiseless Finish**:
   - Paper grain overlay is disabled (`--pt-paper-grain-opacity: 0`).
   - Dark surfaces carry a delicate `inset 0 1px 0 rgba(255, 255, 255, 0.06)` top specular rim.
4. **Signature Motifs Mapped to PaneTool Classes**:
   - `.pt-top-rule`: Rotary dial tick ruler (repeating vertical ticks + central `#FF473C` needle).
   - `.pt-divider`: Fine graphite dashed tick hairline.
   - `.pt-stamp-*`: Transformed into hardware module pill + tilted `#F5E648` sticker with `#FBFAF7` border.
   - `.pt-tool-card[data-saved='true']`: Cyan Radius `#10A8CB` top indicator pill & subtle border tint.

---

## 4. Typography & Motion

- **Display & UI**: `'Plus Jakarta Sans', 'Inter', var(--pt-cjk-sans)` (`text-transform: none`, `letter-spacing: -0.025em`, weights `600–800`; locale-aware CJK fallbacks via `:lang(ja)` / `:lang(zh)`).
- **Monospace / Readouts**: `'JetBrains Mono', SFMono-Regular, Menlo, Monaco, Consolas, var(--pt-cjk-mono)` with `tabular-nums`.
- **Spring Curve**: `cubic-bezier(0.34, 1.56, 0.64, 1)` (`220ms`) for tactile clicks, pill hovers, and toggle switches; `150ms ease` for color/border transitions; respects `prefers-reduced-motion: reduce`.
