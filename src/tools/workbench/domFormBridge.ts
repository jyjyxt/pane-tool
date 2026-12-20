/**
 * Zero-config DOM bridge for PaneTool's 324+ tool engines.
 *
 * Allows draft persistence, preset saving/applying, primary output extraction,
 * and universal text/file injection into any tool container without rewriting
 * every individual tool component.
 */

export type FieldKind = 'text' | 'textarea' | 'select' | 'checkbox' | 'radio' | 'switch' | 'range' | 'number' | 'color'

export interface CapturedFieldEntry {
  key: string
  kind: FieldKind
  role: 'param' | 'input'
  value: string | boolean
}

export interface ToolFormSnapshot {
  version: 1
  params: CapturedFieldEntry[]
  inputs: CapturedFieldEntry[]
  capturedAt: number
}

const MAX_INPUT_CHARS = 120_000
const MAX_TOTAL_SNAPSHOT_CHARS = 180_000

function normalizeTextKey(raw: string | null | undefined): string {
  if (!raw) return ''
  return raw.trim().replace(/\s+/g, ' ').slice(0, 64)
}

function getNearbyLabelText(el: HTMLElement): string {
  const aria = normalizeTextKey(el.getAttribute('aria-label'))
  if (aria) return aria

  const id = el.getAttribute('id')
  if (id) {
    const labelEl = el.ownerDocument?.querySelector(`label[for="${CSS.escape(id)}"]`)
    if (labelEl?.textContent) {
      const txt = normalizeTextKey(labelEl.textContent)
      if (txt) return txt
    }
  }

  const wrappingLabel = el.closest('label')
  if (wrappingLabel?.textContent) {
    const txt = normalizeTextKey(wrappingLabel.textContent)
    if (txt) return txt
  }

  // ToolField convention: parent container has a `.pt-label` sibling
  const fieldWrapper = el.closest('.flex.flex-col') ?? el.parentElement
  const ptLabel = fieldWrapper?.querySelector('.pt-label')
  if (ptLabel?.textContent) {
    const txt = normalizeTextKey(ptLabel.textContent)
    if (txt) return txt
  }

  const placeholder = normalizeTextKey(el.getAttribute('placeholder'))
  if (placeholder) return placeholder

  const name = normalizeTextKey(el.getAttribute('name'))
  if (name) return name

  return ''
}

function isIgnoredControl(el: HTMLElement): boolean {
  if (el.closest('[data-pt-workbench-chrome="true"]')) return true
  if (el.closest('[data-pt-ignore-snapshot="true"]')) return true
  if (el instanceof HTMLInputElement) {
    const t = el.type.toLowerCase()
    if (t === 'file' || t === 'hidden' || t === 'submit' || t === 'button' || t === 'reset') {
      return true
    }
    if (el.readOnly || el.disabled) return true
  }
  if (el instanceof HTMLTextAreaElement) {
    if (el.readOnly || el.disabled) return true
  }
  if (el instanceof HTMLSelectElement) {
    if (el.disabled) return true
  }
  if (el instanceof HTMLButtonElement) {
    if (el.disabled || el.getAttribute('role') !== 'switch') return true
  }
  return false
}

function classifyControl(el: HTMLElement): { kind: FieldKind; role: 'param' | 'input' } | null {
  if (el instanceof HTMLTextAreaElement) {
    return { kind: 'textarea', role: 'input' }
  }
  if (el instanceof HTMLSelectElement) {
    return { kind: 'select', role: 'param' }
  }
  if (el instanceof HTMLButtonElement && el.getAttribute('role') === 'switch') {
    return { kind: 'switch', role: 'param' }
  }
  if (el instanceof HTMLInputElement) {
    const t = el.type.toLowerCase()
    if (t === 'checkbox') return { kind: 'checkbox', role: 'param' }
    if (t === 'radio') return { kind: 'radio', role: 'param' }
    if (t === 'range') return { kind: 'range', role: 'param' }
    if (t === 'number') return { kind: 'number', role: 'param' }
    if (t === 'color') return { kind: 'color', role: 'param' }
    // Short/config text inputs vs main text inputs:
    // Inputs inside settings/controls or short maxLength are params; wide search/url/text inputs are inputs if long or no other textarea
    return { kind: 'text', role: 'param' }
  }
  return null
}

function queryStageControls(container: HTMLElement): HTMLElement[] {
  const nodes = Array.from(
    container.querySelectorAll<HTMLElement>(
      'textarea, input, select, button[role="switch"]',
    ),
  )
  return nodes.filter((el) => !isIgnoredControl(el))
}

function buildStableKey(
  el: HTMLElement,
  kind: FieldKind,
  occurrenceMap: Map<string, number>,
): string {
  const label = getNearbyLabelText(el)
  const base = label ? `${kind}:${label}` : `${kind}:idx`
  const count = occurrenceMap.get(base) ?? 0
  occurrenceMap.set(base, count + 1)
  return count === 0 ? base : `${base}#${count}`
}

export function captureToolFormSnapshot(container: HTMLElement): ToolFormSnapshot {
  const controls = queryStageControls(container)
  const occurrenceMap = new Map<string, number>()
  const params: CapturedFieldEntry[] = []
  const inputs: CapturedFieldEntry[] = []
  let totalChars = 0

  const hasTextarea = controls.some((c) => c instanceof HTMLTextAreaElement)

  for (const el of controls) {
    const meta = classifyControl(el)
    if (!meta) continue

    const key = buildStableKey(el, meta.kind, occurrenceMap)
    let value: string | boolean = ''

    if (el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) {
      value = el.value
    } else if (el instanceof HTMLInputElement) {
      if (meta.kind === 'checkbox' || meta.kind === 'radio') {
        value = el.checked
      } else {
        value = el.value
      }
    } else if (el instanceof HTMLButtonElement && meta.kind === 'switch') {
      value = el.getAttribute('aria-checked') === 'true'
    }

    if (typeof value === 'string') {
      if (value.length > MAX_INPUT_CHARS) {
        value = value.slice(0, MAX_INPUT_CHARS)
      }
      if (totalChars + value.length > MAX_TOTAL_SNAPSHOT_CHARS) {
        continue
      }
      totalChars += value.length
    }

    // If tool has no textarea at all, treat long text inputs as 'input' too
    const role: 'param' | 'input' =
      meta.role === 'input' || (!hasTextarea && meta.kind === 'text' && typeof value === 'string' && value.length > 48)
        ? 'input'
        : meta.role

    const entry: CapturedFieldEntry = {
      key,
      kind: meta.kind,
      role,
      value,
    }
    if (role === 'input') {
      inputs.push(entry)
    } else {
      params.push(entry)
    }
  }

  return {
    version: 1,
    params,
    inputs,
    capturedAt: Date.now(),
  }
}

export function setReactControlledValue(
  el: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement,
  nextValue: string,
): boolean {
  if (el.value === nextValue) return false

  const proto =
    el instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : el instanceof HTMLSelectElement
        ? HTMLSelectElement.prototype
        : HTMLInputElement.prototype

  const valueSetter = Object.getOwnPropertyDescriptor(proto, 'value')?.set
  if (valueSetter) {
    valueSetter.call(el, nextValue)
  } else {
    el.value = nextValue
  }

  el.dispatchEvent(new Event('input', { bubbles: true }))
  el.dispatchEvent(new Event('change', { bubbles: true }))
  return true
}

export function setReactCheckboxValue(el: HTMLInputElement, nextChecked: boolean): boolean {
  if (el.checked === nextChecked) return false
  el.click()
  return true
}

export function applyToolFormSnapshot(
  container: HTMLElement,
  snapshot: ToolFormSnapshot,
  options: { applyParams?: boolean; applyInputs?: boolean } = {},
): number {
  const { applyParams = true, applyInputs = true } = options
  const controls = queryStageControls(container)
  const occurrenceMap = new Map<string, number>()

  const entries: CapturedFieldEntry[] = [
    ...(applyParams ? snapshot.params : []),
    ...(applyInputs ? snapshot.inputs : []),
  ]
  if (entries.length === 0) return 0

  const byKey = new Map<string, CapturedFieldEntry>()
  for (const entry of entries) {
    byKey.set(entry.key, entry)
  }

  let applied = 0
  for (const el of controls) {
    const meta = classifyControl(el)
    if (!meta) continue
    const key = buildStableKey(el, meta.kind, occurrenceMap)
    const entry = byKey.get(key)
    if (!entry) continue

    if (el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) {
      if (typeof entry.value === 'string' && setReactControlledValue(el, entry.value)) {
        applied++
      }
    } else if (el instanceof HTMLInputElement) {
      if (meta.kind === 'checkbox' || meta.kind === 'radio') {
        if (typeof entry.value === 'boolean' && setReactCheckboxValue(el, entry.value)) {
          applied++
        }
      } else if (typeof entry.value === 'string' && setReactControlledValue(el, entry.value)) {
        applied++
      }
    } else if (el instanceof HTMLButtonElement && meta.kind === 'switch') {
      const current = el.getAttribute('aria-checked') === 'true'
      if (typeof entry.value === 'boolean' && current !== entry.value) {
        el.click()
        applied++
      }
    }
  }

  return applied
}

/**
 * Extract the primary text output from a tool container.
 * Checks explicit `[data-pt-primary-output]` (used by CodeOutput), then readonly
 * textareas, then `<pre>` blocks inside the tool stage.
 */
export function extractPrimaryTextOutput(container: HTMLElement): string {
  // 1. Explicit CodeOutput elements
  const primaryNodes = Array.from(
    container.querySelectorAll<HTMLElement>('[data-pt-primary-output="true"]'),
  ).filter((n) => !n.closest('[data-pt-workbench-chrome="true"]'))

  for (let i = primaryNodes.length - 1; i >= 0; i--) {
    const raw = primaryNodes[i].dataset.ptOutputValue ?? primaryNodes[i].innerText
    const trimmed = raw?.trim()
    if (trimmed) return raw
  }

  // 2. Readonly textareas (very common in converter/formatter tools)
  const readonlyTextareas = Array.from(
    container.querySelectorAll<HTMLTextAreaElement>('textarea[readonly]'),
  ).filter((n) => !n.closest('[data-pt-workbench-chrome="true"]'))

  for (let i = readonlyTextareas.length - 1; i >= 0; i--) {
    if (readonlyTextareas[i].value.trim()) {
      return readonlyTextareas[i].value
    }
  }

  // 3. Fallback: non-empty <pre> blocks
  const preBlocks = Array.from(container.querySelectorAll<HTMLElement>('pre')).filter(
    (n) => !n.closest('[data-pt-workbench-chrome="true"]'),
  )
  for (let i = preBlocks.length - 1; i >= 0; i--) {
    const text = preBlocks[i].innerText?.trim()
    if (text && text.length >= 2) return preBlocks[i].innerText
  }

  // 4. Fallback: second textarea (in 2-pane input->output layouts)
  const allTextareas = Array.from(
    container.querySelectorAll<HTMLTextAreaElement>('textarea'),
  ).filter((n) => !n.closest('[data-pt-workbench-chrome="true"]'))
  if (allTextareas.length >= 2) {
    const last = allTextareas[allTextareas.length - 1]
    if (last.value.trim()) return last.value
  }

  return ''
}

/**
 * Universal fallback injector: writes relayed text directly into the first
 * editable textarea or text input inside a tool stage if the tool didn't
 * natively wire `useRelayedText`.
 */
export function injectTextIntoToolStage(container: HTMLElement, text: string): boolean {
  if (!text) return false

  const textareas = Array.from(
    container.querySelectorAll<HTMLTextAreaElement>('textarea:not([readonly]):not([disabled])'),
  ).filter((el) => !el.closest('[data-pt-workbench-chrome="true"]'))

  if (textareas.length > 0) {
    const target = textareas[0]
    setReactControlledValue(target, text)
    target.focus({ preventScroll: true })
    return true
  }

  const textInputs = Array.from(
    container.querySelectorAll<HTMLInputElement>(
      'input:not([readonly]):not([disabled]):not([type="file"]):not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="color"]):not([type="hidden"])',
    ),
  ).filter((el) => !el.closest('[data-pt-workbench-chrome="true"]'))

  if (textInputs.length > 0) {
    const target = textInputs[0]
    setReactControlledValue(target, text.replace(/\r?\n/g, ' ').trim())
    target.focus({ preventScroll: true })
    return true
  }

  return false
}

/**
 * Universal fallback file injector: dispatches a synthetic DataTransfer change
 * event to the first `<input type="file">` inside a tool stage.
 */
export function injectFilesIntoToolStage(container: HTMLElement, files: File[]): boolean {
  if (files.length === 0) return false
  const fileInputs = Array.from(
    container.querySelectorAll<HTMLInputElement>('input[type="file"]:not([disabled])'),
  ).filter((el) => !el.closest('[data-pt-workbench-chrome="true"]'))

  if (fileInputs.length === 0) return false

  try {
    const input = fileInputs[0]
    const dt = new DataTransfer()
    const list = input.multiple ? files : [files[0]]
    for (const file of list) {
      dt.items.add(file)
    }
    input.files = dt.files
    input.dispatchEvent(new Event('change', { bubbles: true }))
    return true
  } catch {
    return false
  }
}
