import type { ToolFormSnapshot } from './domFormBridge'

export interface ToolPresetRecord {
  id: string
  toolId: string
  toolName?: string
  name: string
  includeInputs: boolean
  isDefault?: boolean
  snapshot: ToolFormSnapshot
  createdAt: number
  updatedAt: number
}

interface StoredDraftMap {
  [toolId: string]: ToolFormSnapshot
}

const DRAFTS_KEY = 'panetool:workbench:drafts:v1'
const PRESETS_KEY = 'panetool:workbench:presets:v1'
const DRAFT_ENABLED_KEY = 'panetool:workbench:draft-enabled:v1'
const MAX_STORED_DRAFTS = 60
const MAX_STORED_PRESETS = 120

export const WORKBENCH_PRESETS_EVENT = 'panetool:presets-changed'

function isBrowser(): boolean {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined'
}

function readDraftMap(): StoredDraftMap {
  if (!isBrowser()) return {}
  try {
    const raw = window.localStorage.getItem(DRAFTS_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw)
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as StoredDraftMap
    }
  } catch {
    // ignore storage errors
  }
  return {}
}

function writeDraftMap(map: StoredDraftMap): void {
  if (!isBrowser()) return
  // LRU prune by capturedAt
  const entries = Object.entries(map).sort(
    (a, b) => (b[1]?.capturedAt ?? 0) - (a[1]?.capturedAt ?? 0),
  )
  const pruned: StoredDraftMap = {}
  for (const [k, v] of entries.slice(0, MAX_STORED_DRAFTS)) {
    pruned[k] = v
  }
  try {
    window.localStorage.setItem(DRAFTS_KEY, JSON.stringify(pruned))
  } catch {
    // If quota exceeded, keep only newest 15 drafts
    try {
      const compact: StoredDraftMap = {}
      for (const [k, v] of entries.slice(0, 15)) {
        compact[k] = v
      }
      window.localStorage.setItem(DRAFTS_KEY, JSON.stringify(compact))
    } catch {
      // give up silently
    }
  }
}

export function isDraftAutoSaveEnabled(): boolean {
  if (!isBrowser()) return true
  try {
    return window.localStorage.getItem(DRAFT_ENABLED_KEY) !== 'false'
  } catch {
    return true
  }
}

export function setDraftAutoSaveEnabled(enabled: boolean): void {
  if (!isBrowser()) return
  try {
    window.localStorage.setItem(DRAFT_ENABLED_KEY, enabled ? 'true' : 'false')
  } catch {
    // ignore
  }
}

export function loadToolDraft(toolId: string): ToolFormSnapshot | null {
  const map = readDraftMap()
  const snap = map[toolId]
  if (!snap || snap.version !== 1) return null
  return snap
}

export function saveToolDraft(toolId: string, snapshot: ToolFormSnapshot): void {
  if (!isDraftAutoSaveEnabled()) return
  if (snapshot.params.length === 0 && snapshot.inputs.length === 0) return
  const map = readDraftMap()
  map[toolId] = snapshot
  writeDraftMap(map)
}

export function clearToolDraft(toolId: string): void {
  const map = readDraftMap()
  if (toolId in map) {
    delete map[toolId]
    writeDraftMap(map)
  }
}

function notifyPresetsChanged(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(WORKBENCH_PRESETS_EVENT))
  }
}

export function listAllPresets(): ToolPresetRecord[] {
  if (!isBrowser()) return []
  try {
    const raw = window.localStorage.getItem(PRESETS_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (Array.isArray(parsed)) {
      return parsed.filter(
        (item): item is ToolPresetRecord =>
          Boolean(item && typeof item.id === 'string' && typeof item.toolId === 'string' && item.snapshot),
      )
    }
  } catch {
    // ignore
  }
  return []
}

function writePresets(presets: ToolPresetRecord[]): void {
  if (!isBrowser()) return
  try {
    window.localStorage.setItem(
      PRESETS_KEY,
      JSON.stringify(presets.slice(0, MAX_STORED_PRESETS)),
    )
    notifyPresetsChanged()
  } catch {
    // ignore
  }
}

export function listToolPresets(toolId: string): ToolPresetRecord[] {
  return listAllPresets()
    .filter((p) => p.toolId === toolId)
    .sort((a, b) => Number(Boolean(b.isDefault)) - Number(Boolean(a.isDefault)) || b.updatedAt - a.updatedAt)
}

export function getToolPresetById(presetId: string): ToolPresetRecord | null {
  return listAllPresets().find((p) => p.id === presetId) ?? null
}

export function getDefaultToolPreset(toolId: string): ToolPresetRecord | null {
  return listToolPresets(toolId).find((p) => p.isDefault) ?? null
}

export function saveToolPreset(params: {
  toolId: string
  toolName?: string
  name: string
  includeInputs: boolean
  isDefault?: boolean
  snapshot: ToolFormSnapshot
}): ToolPresetRecord {
  const now = Date.now()
  const cleanName = params.name.trim() || 'Preset'
  const all = listAllPresets()

  const storedSnapshot: ToolFormSnapshot = {
    version: 1,
    params: params.snapshot.params,
    inputs: params.includeInputs ? params.snapshot.inputs : [],
    capturedAt: now,
  }

  const next: ToolPresetRecord = {
    id: `prs_${now.toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    toolId: params.toolId,
    toolName: params.toolName,
    name: cleanName,
    includeInputs: params.includeInputs,
    isDefault: Boolean(params.isDefault),
    snapshot: storedSnapshot,
    createdAt: now,
    updatedAt: now,
  }

  const updated = all.map((p) =>
    params.isDefault && p.toolId === params.toolId ? { ...p, isDefault: false } : p,
  )
  writePresets([next, ...updated])
  return next
}

export function setDefaultToolPreset(toolId: string, presetId: string | null): void {
  const all = listAllPresets()
  const updated = all.map((p) => {
    if (p.toolId !== toolId) return p
    return { ...p, isDefault: p.id === presetId, updatedAt: p.id === presetId ? Date.now() : p.updatedAt }
  })
  writePresets(updated)
}

export function deleteToolPreset(presetId: string): void {
  const all = listAllPresets().filter((p) => p.id !== presetId)
  writePresets(all)
}

/**
 * Pure frontend shareable URL hash encoding for a tool preset: `#preset=<base64url>`
 */
export function encodePresetToHash(preset: Pick<ToolPresetRecord, 'name' | 'includeInputs' | 'snapshot'>): string {
  const payload = {
    v: 1,
    n: preset.name,
    i: preset.includeInputs ? 1 : 0,
    p: preset.snapshot.params.map((x) => [x.key, x.kind, x.value]),
    t: preset.includeInputs ? preset.snapshot.inputs.map((x) => [x.key, x.kind, x.value]) : [],
  }
  const json = JSON.stringify(payload)
  const bytes = new TextEncoder().encode(json)
  let binary = ''
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i])
  }
  const b64 = btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
  return `#preset=${b64}`
}

export function decodePresetFromHash(hash: string): {
  name: string
  includeInputs: boolean
  snapshot: ToolFormSnapshot
} | null {
  if (!hash || !hash.startsWith('#preset=')) return null
  try {
    const raw = hash.slice('#preset='.length)
    const padded = raw.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((raw.length + 3) % 4)
    const binary = atob(padded)
    const bytes = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i)
    }
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as {
      v?: number
      n?: string
      i?: number
      p?: Array<[string, ToolFormSnapshot['params'][number]['kind'], string | boolean]>
      t?: Array<[string, ToolFormSnapshot['inputs'][number]['kind'], string | boolean]>
    }
    if (parsed.v !== 1) return null
    return {
      name: typeof parsed.n === 'string' && parsed.n.trim() ? parsed.n : 'Shared Preset',
      includeInputs: parsed.i === 1,
      snapshot: {
        version: 1,
        params: Array.isArray(parsed.p)
          ? parsed.p.map(([key, kind, value]) => ({ key, kind, role: 'param', value }))
          : [],
        inputs: Array.isArray(parsed.t)
          ? parsed.t.map(([key, kind, value]) => ({ key, kind, role: 'input', value }))
          : [],
        capturedAt: Date.now(),
      },
    }
  } catch {
    return null
  }
}

/**
 * Ephemeral handoff so CommandPalette (`⌘K`) can navigate to a tool and apply a preset immediately.
 */
let pendingPresetApply: { toolId: string; presetId: string; createdAt: number } | null = null

export function stagePresetApply(toolId: string, presetId: string): void {
  pendingPresetApply = { toolId, presetId, createdAt: Date.now() }
}

export function consumePendingPresetApply(toolId: string): ToolPresetRecord | null {
  if (!pendingPresetApply) return null
  if (Date.now() - pendingPresetApply.createdAt > 15_000) {
    pendingPresetApply = null
    return null
  }
  if (pendingPresetApply.toolId !== toolId) return null
  const preset = getToolPresetById(pendingPresetApply.presetId)
  pendingPresetApply = null
  return preset
}
