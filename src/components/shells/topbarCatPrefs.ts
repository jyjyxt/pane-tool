const TOPBAR_CAT_HIDDEN_KEY = 'panetool:topbar-cat:hidden:v1'
export const TOPBAR_CAT_CHANGE_EVENT = 'panetool:topbar-cat-change'
export const TOOL_OUTPUT_DOM_EVENT = 'panetool:tool-output'

export function readTopbarCatHidden(): boolean {
  if (typeof window === 'undefined') return false
  try {
    return window.localStorage.getItem(TOPBAR_CAT_HIDDEN_KEY) === 'true'
  } catch {
    return false
  }
}

export function setTopbarCatHidden(hidden: boolean): void {
  if (typeof window === 'undefined') return
  try {
    if (hidden) {
      window.localStorage.setItem(TOPBAR_CAT_HIDDEN_KEY, 'true')
    } else {
      window.localStorage.removeItem(TOPBAR_CAT_HIDDEN_KEY)
    }
  } catch {
    // ignore storage quota / private mode errors
  }
  window.dispatchEvent(
    new CustomEvent(TOPBAR_CAT_CHANGE_EVENT, { detail: { hidden } }),
  )
}
