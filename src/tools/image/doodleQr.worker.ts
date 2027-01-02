import { generateDoodleQrArt } from './doodleQrEngine'
import type { DoodleGenerateInput, DoodleGenerateResult } from './doodleQrRender'

export interface DoodleWorkerRequest extends DoodleGenerateInput {
  runId: number
}

export interface DoodleWorkerResponse extends DoodleGenerateResult {
  runId: number
}

let pending: DoodleWorkerRequest | null = null
let scheduled = false

function flush() {
  scheduled = false
  const req = pending
  if (!req) return
  pending = null
  const result = generateDoodleQrArt({
    payload: req.payload,
    text: req.text,
    seed: req.seed,
  })
  const msg: DoodleWorkerResponse = {
    runId: req.runId,
    art: result.art,
    error: result.error,
  }
  self.postMessage(msg)
}

self.addEventListener('message', (event: MessageEvent<DoodleWorkerRequest>) => {
  pending = event.data
  if (!scheduled) {
    scheduled = true
    setTimeout(flush, 0)
  }
})
