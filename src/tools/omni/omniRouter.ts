import type { OmniToolAction } from './contentSniffer'
import { stageFileRelay, stageTextRelay } from './payloadRelay'

const MAX_TEXT_FILE_BYTES = 5 * 1024 * 1024

export interface OmniNavigator {
  (
    opts:
      | { to: '/workflows' }
      | { to: '/airlock' }
      | { to: '/airpane' }
      | { to: '/tools/$toolId'; params: { toolId: string } },
  ): void
}

export async function executeOmniAction(params: {
  action: OmniToolAction
  files?: File[]
  rawText?: string
  navigate: OmniNavigator
  onComplete?: () => void
}): Promise<void> {
  const { action, files, rawText, navigate, onComplete } = params
  const resolvedTargetId =
    action.route === 'workflows' || action.route === 'airlock' || action.route === 'airpane'
      ? action.route
      : action.toolId

  if (action.relayKind === 'files' && files && files.length > 0) {
    stageFileRelay({
      files,
      targetToolId: resolvedTargetId,
      fromToolId: 'omni-drop',
    })
  } else if (action.relayKind === 'text') {
    let text = action.relayText ?? rawText ?? ''
    if (!text && files && files.length > 0) {
      const first = files[0]
      if (first.size <= MAX_TEXT_FILE_BYTES) {
        try {
          text = await first.text()
        } catch {
          text = ''
        }
      }
    }
    if (text) {
      stageTextRelay({
        text,
        targetToolId: resolvedTargetId,
        fromLabel: 'omni',
      })
    }
  }

  onComplete?.()

  if (action.route === 'workflows') {
    navigate({ to: '/workflows' })
  } else if (action.route === 'airlock') {
    navigate({ to: '/airlock' })
  } else if (action.route === 'airpane') {
    navigate({ to: '/airpane' })
  } else {
    navigate({ to: '/tools/$toolId', params: { toolId: action.toolId } })
  }
}
