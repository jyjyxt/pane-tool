import type { FontSlot } from './types'

/**
 * Curated handwriting fonts:
 * 1. Instant local-fallback fonts (zero network, works offline immediately)
 * 2. On-demand free Google Fonts with automatic unicode-range subsetting
 *    (only fetches glyphs actually used — tiny transfer even for CJK!)
 * 3. Custom uploaded .ttf / .otf / .woff2 files via FontFace API
 * 4. Browser Local Font Access API (Chrome / Edge)
 */

export const INITIAL_FONT_SLOTS: FontSlot[] = [
  {
    id: 'builtin-kai',
    name: 'System Kai / 楷体手写',
    family:
      '"Kaiti SC", "STKaiti", "KaiTi", "BiauKai", "DFKai-SB", "Hiragino Mincho ProN", "Bradley Hand", "Segoe Script", Georgia, cursive',
    weight: 400,
    enabled: true,
    mixWeight: 1,
    source: 'builtin',
    loaded: true,
    scale: 1,
  },
  {
    id: 'builtin-script',
    name: 'System Cursive / 英文手写',
    family:
      '"Bradley Hand", "Segoe Script", "Apple Chancery", "Comic Sans MS", "Kaiti SC", cursive',
    weight: 400,
    enabled: false,
    mixWeight: 0.7,
    source: 'builtin',
    loaded: true,
    scale: 1.02,
  },
  {
    id: 'web-klee-one',
    name: 'Klee One · 清秀硬笔 (中日)',
    family: '"Klee One", "Kaiti SC", cursive',
    weight: 400,
    enabled: false,
    mixWeight: 1,
    source: 'web',
    cssUrl: 'https://fonts.googleapis.com/css2?family=Klee+One:wght@400;600&display=swap',
    loaded: false,
    scale: 0.96,
  },
  {
    id: 'web-long-cang',
    name: 'Long Cang · 龙藏行楷 (中文)',
    family: '"Long Cang", "Kaiti SC", cursive',
    weight: 400,
    enabled: false,
    mixWeight: 1,
    source: 'web',
    cssUrl: 'https://fonts.googleapis.com/css2?family=Long+Cang&display=swap',
    loaded: false,
    scale: 1.08,
  },
  {
    id: 'web-zhi-mang-xing',
    name: 'Zhi Mang Xing · 志莽行书 (中文)',
    family: '"Zhi Mang Xing", "Kaiti SC", cursive',
    weight: 400,
    enabled: false,
    mixWeight: 1,
    source: 'web',
    cssUrl: 'https://fonts.googleapis.com/css2?family=Zhi+Mang+Xing&display=swap',
    loaded: false,
    scale: 1.06,
  },
  {
    id: 'web-ma-shan-zheng',
    name: 'Ma Shan Zheng · 宣纸毛笔 (中文)',
    family: '"Ma Shan Zheng", "Kaiti SC", cursive',
    weight: 400,
    enabled: false,
    mixWeight: 1,
    source: 'web',
    cssUrl: 'https://fonts.googleapis.com/css2?family=Ma+Shan+Zheng&display=swap',
    loaded: false,
    scale: 1.05,
  },
  {
    id: 'web-liu-jian-mao-cao',
    name: 'Liu Jian Mao Cao · 草书随笔 (中文)',
    family: '"Liu Jian Mao Cao", "Kaiti SC", cursive',
    weight: 400,
    enabled: false,
    mixWeight: 0.8,
    source: 'web',
    cssUrl: 'https://fonts.googleapis.com/css2?family=Liu+Jian+Mao+Cao&display=swap',
    loaded: false,
    scale: 1.12,
  },
  {
    id: 'web-caveat',
    name: 'Caveat · Casual Pen (Latin)',
    family: '"Caveat", "Klee One", "Kaiti SC", cursive',
    weight: 500,
    enabled: false,
    mixWeight: 1,
    source: 'web',
    cssUrl: 'https://fonts.googleapis.com/css2?family=Caveat:wght@400;600&display=swap',
    loaded: false,
    scale: 1.16,
  },
  {
    id: 'web-kalam',
    name: 'Kalam · Ballpoint (Latin)',
    family: '"Kalam", "Klee One", "Kaiti SC", cursive',
    weight: 400,
    enabled: false,
    mixWeight: 1,
    source: 'web',
    cssUrl: 'https://fonts.googleapis.com/css2?family=Kalam:wght@400;700&display=swap',
    loaded: false,
    scale: 1.0,
  },
]

const loadedStylesheets = new Set<string>()

function extractPrimaryFamily(family: string): string {
  const first = family.split(',')[0]?.trim() ?? family
  return first.replace(/^["']|["']$/g, '')
}

/**
 * Loads an on-demand web font stylesheet and warms up glyphs for the provided sample text
 * so Canvas 2D renders the actual webfont instead of falling back to system fonts.
 */
export async function loadWebFontSlot(slot: FontSlot, sampleText: string): Promise<boolean> {
  if (typeof document === 'undefined') return false
  if (slot.source !== 'web' || !slot.cssUrl) return true

  if (!loadedStylesheets.has(slot.cssUrl)) {
    await new Promise<void>((resolve, reject) => {
      const link = document.createElement('link')
      link.rel = 'stylesheet'
      link.href = slot.cssUrl!
      link.crossOrigin = 'anonymous'
      link.onload = () => {
        loadedStylesheets.add(slot.cssUrl!)
        resolve()
      }
      link.onerror = () => reject(new Error(`Failed to fetch font stylesheet: ${slot.name}`))
      document.head.appendChild(link)
    })
  }

  const primary = extractPrimaryFamily(slot.family)
  const uniqueSample = Array.from(new Set((sampleText || '手写笔记 Handwriting 123').slice(0, 600))).join('')
  if (document.fonts && typeof document.fonts.load === 'function') {
    try {
      await Promise.race([
        document.fonts.load(`${slot.weight} 40px "${primary}"`, uniqueSample),
        new Promise((r) => setTimeout(r, 6000)),
      ])
    } catch {
      // Best effort; font may still render progressively
    }
  }
  return true
}

/**
 * Ensures any unicode-range chunks needed for the current text are fetched for loaded web fonts.
 */
export async function warmupFontsForText(slots: FontSlot[], text: string): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts?.load) return
  const enabledWeb = slots.filter((s) => s.enabled && s.source === 'web' && s.loaded)
  if (enabledWeb.length === 0) return

  const uniqueChars = Array.from(new Set(text.replace(/\s+/g, ''))).slice(0, 1200).join('')
  if (!uniqueChars) return

  await Promise.all(
    enabledWeb.map(async (slot) => {
      const primary = extractPrimaryFamily(slot.family)
      try {
        await Promise.race([
          document.fonts.load(`${slot.weight} 40px "${primary}"`, uniqueChars),
          new Promise((r) => setTimeout(r, 4500)),
        ])
      } catch {
        // Ignore network errors silently
      }
    }),
  )
}

/**
 * Loads a user-uploaded .ttf / .otf / .woff / .woff2 file via the FontFace API.
 */
export async function registerUploadedFont(file: File): Promise<FontSlot> {
  const cleanStem = file.name.replace(/\.(ttf|otf|woff2?|ttc)$/i, '').trim() || 'CustomFont'
  const id = `upload-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
  const internalFamily = `PT_HW_${id.replace(/[^a-zA-Z0-9_]/g, '_')}`
  const data = await file.arrayBuffer()
  const face = new FontFace(internalFamily, data)
  const loadedFace = await face.load()
  document.fonts.add(loadedFace)

  return {
    id,
    name: `${cleanStem} (本地字体)`,
    family: `"${internalFamily}", "Kaiti SC", cursive`,
    weight: 400,
    enabled: true,
    mixWeight: 1,
    source: 'upload',
    loaded: true,
    scale: 1,
  }
}

interface LocalFontData {
  family: string
  fullName: string
  postscriptName: string
  style: string
}

export function supportsSystemFontPicker(): boolean {
  return typeof window !== 'undefined' && typeof (window as unknown as { queryLocalFonts?: unknown }).queryLocalFonts === 'function'
}

export async function querySystemFonts(): Promise<Array<{ family: string; label: string }>> {
  const fn = (window as unknown as { queryLocalFonts?: () => Promise<LocalFontData[]> }).queryLocalFonts
  if (typeof fn !== 'function') return []
  const list = await fn()
  const seen = new Set<string>()
  const out: Array<{ family: string; label: string }> = []
  for (const item of list) {
    if (!item.family || seen.has(item.family)) continue
    seen.add(item.family)
    out.push({ family: item.family, label: item.fullName || item.family })
  }
  out.sort((a, b) => a.family.localeCompare(b.family))
  return out
}
