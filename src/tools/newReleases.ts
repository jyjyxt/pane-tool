import newReleases from './catalog/newReleases.json'

export const NEW_RELEASE_TOOL_IDS: readonly string[] = newReleases

export const NEW_RELEASE_ID_SET: ReadonlySet<string> = new Set(NEW_RELEASE_TOOL_IDS)

export function isNewReleaseTool(toolId: string): boolean {
  return NEW_RELEASE_ID_SET.has(toolId)
}
