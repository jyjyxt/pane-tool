import { extractDroppedFiles, isTextLikeFile } from '#/tools/omni/dropFiles'
import { stageFileRelay, stageTextRelay } from '#/tools/omni/payloadRelay'
import type { ToolCategoryId } from '#/tools/types'

const FILE_FIRST_CATEGORIES = new Set<ToolCategoryId>(['images', 'videos'])

/**
 * Relay dropped files directly to a specific tool page and navigate there.
 * - Images / videos / PDF tools receive raw File objects via `stageFileRelay`.
 * - Text / data / code tools receive file text content when a text-like file is dropped
 *   (falling back to `stageFileRelay` for binary files).
 */
export async function relayDropToTool(params: {
  dataTransfer: DataTransfer
  toolId: string
  category: ToolCategoryId
  navigate: (opts: { to: '/tools/$toolId'; params: { toolId: string } }) => void
}): Promise<boolean> {
  const files = await extractDroppedFiles(params.dataTransfer)
  if (files.length === 0) return false

  const prefersFiles =
    FILE_FIRST_CATEGORIES.has(params.category) ||
    params.toolId.startsWith('pdf-') ||
    params.toolId === 'fit-file-toolkit'

  if (!prefersFiles && files.length === 1 && isTextLikeFile(files[0])) {
    try {
      const text = await files[0].text()
      if (text) {
        stageTextRelay({
          text,
          targetToolId: params.toolId,
          fromLabel: files[0].name,
        })
        params.navigate({ to: '/tools/$toolId', params: { toolId: params.toolId } })
        return true
      }
    } catch {
      // fall through to file relay
    }
  }

  stageFileRelay({
    files,
    targetToolId: params.toolId,
    fromToolId: 'card-drop',
  })
  params.navigate({ to: '/tools/$toolId', params: { toolId: params.toolId } })
  return true
}
