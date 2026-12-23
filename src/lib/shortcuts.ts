import { useSyncExternalStore } from 'react'

/**
 * OS-aware keyboard shortcut display helpers.
 *
 * Suggested by 造梦橱窗 (https://zm94.com/):
 * Previously, Windows/Linux devices still displayed macOS `⌘` symbols
 * (`⌘↵`, `⌘K`, `⌘\`, `⌘.`). This module detects Apple platforms on the client
 * (SSR-safe without hydration mismatch) and renders `Ctrl + Enter` / `Ctrl+K` /
 * `Ctrl+\` / `Ctrl+.` on Windows & Linux, while keeping `⌘ + Enter` / `⌘K` /
 * `⌘\` / `⌘.` on macOS / iPadOS / iOS.
 */

export interface ShortcutLabels {
  /** Whether the current device runs an Apple OS (macOS / iPadOS / iOS) */
  readonly isApple: boolean
  /** Primary command modifier: `⌘` on Apple platforms, `Ctrl` elsewhere */
  readonly mod: '⌘' | 'Ctrl'
  /** Submit / send shortcut: `⌘ + Enter` on macOS, `Ctrl + Enter` on Windows/Linux */
  readonly submit: '⌘ + Enter' | 'Ctrl + Enter'
  /** Command palette / quick search shortcut */
  readonly search: '⌘K' | 'Ctrl+K'
  /** Toggle side-by-side split pane */
  readonly split: '⌘\\' | 'Ctrl+\\'
  /** Toggle temporary asset shelf */
  readonly shelf: '⌘.' | 'Ctrl+.'
  /** Global paste shortcut */
  readonly paste: '⌘V' | 'Ctrl+V'
  /** Copy primary tool output shortcut */
  readonly copyOutput: '⌘⇧C' | 'Ctrl+Shift+C'
}

const APPLE_SHORTCUT_LABELS: ShortcutLabels = Object.freeze({
  isApple: true,
  mod: '⌘',
  submit: '⌘ + Enter',
  search: '⌘K',
  split: '⌘\\',
  shelf: '⌘.',
  paste: '⌘V',
  copyOutput: '⌘⇧C',
})

const STANDARD_SHORTCUT_LABELS: ShortcutLabels = Object.freeze({
  isApple: false,
  mod: 'Ctrl',
  submit: 'Ctrl + Enter',
  search: 'Ctrl+K',
  split: 'Ctrl+\\',
  shelf: 'Ctrl+.',
  paste: 'Ctrl+V',
  copyOutput: 'Ctrl+Shift+C',
})

interface NavigatorWithUAData extends Navigator {
  userAgentData?: {
    platform?: string
  }
}

/**
 * Detects whether the current browser is running on an Apple platform
 * (macOS, iPadOS, or iOS). Returns `false` during SSR or on Windows/Linux/Android.
 */
export function detectApplePlatform(): boolean {
  if (typeof navigator === 'undefined') return false

  const nav = navigator as NavigatorWithUAData
  const uaDataPlatform = nav.userAgentData?.platform
  if (uaDataPlatform) {
    return /mac|iphone|ipad|ipod/i.test(uaDataPlatform)
  }

  const platform = nav.platform || ''
  if (/mac|iphone|ipad|ipod/i.test(platform)) {
    return true
  }

  const ua = nav.userAgent || ''
  if (/windows/i.test(ua)) {
    return false
  }
  return /macintosh|mac os x|iphone|ipad|ipod/i.test(ua)
}

const subscribeNoop = () => () => {}
const getServerAppleSnapshot = () => false

/**
 * SSR-safe React hook returning `true` on Apple platforms (macOS / iPadOS / iOS)
 * and `false` on Windows / Linux / Android (and during SSR to avoid hydration mismatch).
 */
export function useIsApplePlatform(): boolean {
  return useSyncExternalStore(
    subscribeNoop,
    detectApplePlatform,
    getServerAppleSnapshot,
  )
}

export function getShortcutLabels(isApple: boolean): ShortcutLabels {
  return isApple ? APPLE_SHORTCUT_LABELS : STANDARD_SHORTCUT_LABELS
}

/**
 * Returns stable, platform-aware keyboard shortcut display strings.
 * - Windows / Linux: `Ctrl + Enter`, `Ctrl+K`, `Ctrl+\`, `Ctrl+.`, `Ctrl+V`, `Ctrl+Shift+C`
 * - macOS / Apple:   `⌘ + Enter`, `⌘K`, `⌘\`, `⌘.`, `⌘V`, `⌘⇧C`
 */
export function useShortcutLabels(): ShortcutLabels {
  const isApple = useIsApplePlatform()
  return getShortcutLabels(isApple)
}
