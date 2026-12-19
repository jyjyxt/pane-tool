import { useSyncExternalStore } from 'react'
import {
  DEFAULT_AIRLOCK_CONFIG,
  restoreText,
  sanitizeText,
  type AirlockCategoryId,
  type AirlockRestoreResult,
  type AirlockRuleConfig,
  type AirlockSanitizeResult,
  type AirlockVaultEntry,
} from './airlockEngine'

const SESSION_STORAGE_KEY = 'panetool:airlock-vault:v1'

export interface AirlockVaultSnapshot {
  entries: readonly AirlockVaultEntry[]
  persistInSession: boolean
  updatedAt: number
}

let vaultEntries: AirlockVaultEntry[] = []
let persistInSession = false
let updatedAt = 0
let snapshot: AirlockVaultSnapshot = {
  entries: vaultEntries,
  persistInSession,
  updatedAt,
}
let hydrated = false

const listeners = new Set<() => void>()

function emit(): void {
  updatedAt = Date.now()
  snapshot = {
    entries: [...vaultEntries],
    persistInSession,
    updatedAt,
  }
  if (typeof window !== 'undefined') {
    try {
      if (persistInSession && vaultEntries.length > 0) {
        window.sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(vaultEntries))
      } else {
        window.sessionStorage.removeItem(SESSION_STORAGE_KEY)
      }
    } catch {
      // Ignore storage quota / private-mode restrictions
    }
  }
  for (const listener of listeners) {
    listener()
  }
}

function hydrateOnce(): void {
  if (hydrated || typeof window === 'undefined') return
  hydrated = true
  try {
    const raw = window.sessionStorage.getItem(SESSION_STORAGE_KEY)
    if (!raw) return
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return
    const valid: AirlockVaultEntry[] = []
    for (const item of parsed) {
      if (
        item &&
        typeof item === 'object' &&
        typeof (item as AirlockVaultEntry).token === 'string' &&
        typeof (item as AirlockVaultEntry).original === 'string' &&
        typeof (item as AirlockVaultEntry).category === 'string'
      ) {
        valid.push({
          token: (item as AirlockVaultEntry).token,
          original: (item as AirlockVaultEntry).original,
          category: (item as AirlockVaultEntry).category as AirlockCategoryId,
          count: Number((item as AirlockVaultEntry).count) || 1,
        })
      }
    }
    if (valid.length > 0) {
      vaultEntries = valid
      persistInSession = true
      snapshot = {
        entries: [...vaultEntries],
        persistInSession,
        updatedAt: Date.now(),
      }
    }
  } catch {
    // Ignore malformed sessionStorage
  }
}

export function getAirlockVaultSnapshot(): AirlockVaultSnapshot {
  hydrateOnce()
  return snapshot
}

export function subscribeAirlockVault(listener: () => void): () => void {
  hydrateOnce()
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function useAirlockVault(): AirlockVaultSnapshot {
  return useSyncExternalStore(
    subscribeAirlockVault,
    getAirlockVaultSnapshot,
    () => snapshot,
  )
}

export function setAirlockPersistInSession(next: boolean): void {
  hydrateOnce()
  if (persistInSession === next) return
  persistInSession = next
  emit()
}

/**
 * Sanitize input and merge newly created token mappings into the active RAM vault.
 */
export function sanitizeAndStoreInVault(
  input: string,
  config: AirlockRuleConfig = DEFAULT_AIRLOCK_CONFIG,
): AirlockSanitizeResult {
  hydrateOnce()
  const result = sanitizeText(input, config, vaultEntries)
  if (result.totalReplacements > 0) {
    vaultEntries = result.entries
    emit()
  }
  return result
}

/**
 * Restore AI response placeholders using the active local vault.
 */
export function restoreFromActiveVault(aiReply: string): AirlockRestoreResult {
  hydrateOnce()
  return restoreText(aiReply, vaultEntries)
}

export function removeAirlockVaultEntry(token: string): void {
  hydrateOnce()
  const next = vaultEntries.filter((e) => e.token !== token)
  if (next.length !== vaultEntries.length) {
    vaultEntries = next
    emit()
  }
}

export function wipeAirlockVault(): void {
  hydrateOnce()
  vaultEntries = []
  emit()
}

export function exportAirlockVaultJson(): string {
  hydrateOnce()
  return JSON.stringify(
    {
      format: 'panetool-airlock-vault',
      version: 1,
      exportedAt: new Date().toISOString(),
      entries: vaultEntries,
    },
    null,
    2,
  )
}

export function importAirlockVaultJson(rawJson: string): { ok: boolean; count: number } {
  hydrateOnce()
  try {
    const parsed = JSON.parse(rawJson) as { entries?: unknown }
    const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.entries) ? parsed.entries : null
    if (!list) return { ok: false, count: 0 }
    const merged = new Map<string, AirlockVaultEntry>()
    for (const e of vaultEntries) merged.set(e.token, e)
    let added = 0
    for (const item of list) {
      if (
        item &&
        typeof item === 'object' &&
        typeof (item as AirlockVaultEntry).token === 'string' &&
        typeof (item as AirlockVaultEntry).original === 'string' &&
        typeof (item as AirlockVaultEntry).category === 'string'
      ) {
        const entry: AirlockVaultEntry = {
          token: (item as AirlockVaultEntry).token,
          original: (item as AirlockVaultEntry).original,
          category: (item as AirlockVaultEntry).category as AirlockCategoryId,
          count: Number((item as AirlockVaultEntry).count) || 1,
        }
        merged.set(entry.token, entry)
        added += 1
      }
    }
    if (added === 0) return { ok: false, count: 0 }
    vaultEntries = Array.from(merged.values())
    emit()
    return { ok: true, count: added }
  } catch {
    return { ok: false, count: 0 }
  }
}
