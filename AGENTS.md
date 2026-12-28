# PaneTool Agent Guidelines

## Project Overview

PaneTool is a local-first web toolbox (TanStack Start + React 19 + Vite + TypeScript) with 330+ client-side tools under `src/tools/impl/` registered in `src/tools/engines.ts` and cataloged via `src/tools/catalog/specs.json`.

## Communication Style

- **Write for humans, never walls of text**: Keep replies, proposals, and explanations short, scannable, and direct. Lead with the conclusion and concrete choices—skip filler, exhaustive breakdowns, and implementation trivia unless the user explicitly asks for deep details.
- **One screen max by default**: Prefer a few crisp bullet points over multi-section essays or giant tables. Ask at most 1–3 brief questions when clarification is needed.

## Mandatory Quality Guardrails for Tools

Before building a new tool or editing any file in `src/tools/`, read and follow:
- [docs/tool-quality-guardrails.md](./docs/tool-quality-guardrails.md) — distilled from auditing all 330 tools (774 bugs fixed).
- [docs/eink-design-standard.md](./docs/eink-design-standard.md) & [docs/nudge-design-standard.md](./docs/nudge-design-standard.md) — UI theme standards.

### Non-Negotiable Rules (Quick Summary)
1. **No render/memo crashes**: Guard `Date.toISOString()`, `toFixed()`, `Intl.*`, `JSON.parse()`, `new RegExp()`, `BigInt()`, `decodeURIComponent()`, and `atob()/btoa()` against invalid/extreme inputs. Bound loops and canvas/SVG dimensions.
2. **UTF-8 & Unicode safe**: Never pass raw text to `btoa()`/`atob()`; encode via `TextEncoder`/`TextDecoder` in chunks (never `String.fromCharCode(...largeBytes)`). Respect surrogate pairs / graphemes.
3. **Safari / iOS compatible**: Do not rely solely on Canvas `ctx.filter` (use pixel-level fallback like `src/tools/image/canvasBlur.ts`); check actual `blob.type` for WebP fallback; defer `URL.revokeObjectURL()` via `setTimeout`; wrap `AudioContext` in `try/catch` and resume inside user gestures.
4. **React 19 & StrictMode safe**: Never put side effects (audio, notifications, nested `setState`) inside `setState` updaters. Guard async jobs with monotonic `runIdRef` / `AbortController`. Clean up Blob URLs, timers, and `rAF` properly.
5. **Friendly controlled inputs**: Never clamp/snap partial keystrokes in `onChange` (breaks Backspace, decimals, negatives, multi-digit entry). Reset file input `.value = ''` after select/clear.
6. **UTC calendar & rollover math**: Use UTC day arithmetic and `diffCalendarYmd` / `addMonthsClampedYmd` from `src/tools/time/timeFormat.ts`. Round total ms/frames before splitting so `:60` / `.1000` never appears.
7. **Privacy & prototype safety**: Use `Object.create(null)` / `Map` / `Object.hasOwn` for user-keyed lookups (`__proto__`, `constructor`). In redaction/metadata tools, handle transparent PNGs, EXIF orientation, JPEG `0xFF` fill bytes, and PDF XMP streams. Escape `</script>` and use `() => replacement` for literal `.replace()`.
8. **PDF & multi-dot filenames**: Account for PDF `/Rotate` and `/CropBox` offsets; strip only the final filename extension (`/\.[^.]+$/`).
9. **CSS layering, no `!important`, & form control sizing**: Shared `.pt-*` primitives in `src/themes/styles/tokens.css` live inside `@layer components` so Tailwind utilities override them cleanly, and `cn()` in `src/components/ui/Primitives.tsx` uses `tailwind-merge`. Avoid `!important` and Tailwind `!` modifiers—solve specificity/cascade via `@layer` and `cn()` instead (reserve `!important` strictly for accessibility rules like `prefers-reduced-motion`). For compact `ToolInput`/`ToolSelect`, use `size="sm"` instead of fixed heights like `h-8` (which clip text across themes and mobile `16px` inputs); for inline `ToolSelect`, prefer `w-auto max-w-full` over tight fixed `w-*`/`max-w-*` widths so localized `<option>` labels never truncate.

## Required Verification

After adding or modifying tools, run:
- `pnpm exec tsc --noEmit`
- `pnpm exec vite build`
- `pnpm validate:catalog` (whenever catalog specs, categories, or engines change)
