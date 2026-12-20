const PROD_ORIGIN = 'https://panetool.com'
const LOCAL_ORIGIN = 'http://localhost:5539'
const ORIGIN_STORAGE_KEY = 'panetoolOriginMode'

const frame = document.getElementById('pt-frame')
const btnHome = document.getElementById('btn-home')
const btnGrab = document.getElementById('btn-grab')
const btnOrigin = document.getElementById('btn-origin')

let currentOrigin = PROD_ORIGIN
let frameReady = false
let queuedPayloads = []

function buildFrameUrl(origin, path = '/') {
  const url = new URL(path, origin)
  url.searchParams.set('embed', 'sidepanel')
  return url.toString()
}

function loadFrame(path = '/') {
  frameReady = false
  frame.src = buildFrameUrl(currentOrigin, path)
}

function postPayloadToFrame(payload) {
  if (!payload) return
  if (!frameReady || !frame.contentWindow) {
    queuedPayloads.push(payload)
    return
  }
  frame.contentWindow.postMessage(
    {
      type: 'panetool:ext-payload',
      ...payload,
    },
    currentOrigin,
  )
}

function flushQueue() {
  if (!frameReady || !frame.contentWindow || queuedPayloads.length === 0) return
  const list = queuedPayloads
  queuedPayloads = []
  for (const payload of list) {
    postPayloadToFrame(payload)
  }
}

async function consumeSessionPendingPayload() {
  try {
    const data = await chrome.storage.session.get('pendingPayload')
    const payload = data?.pendingPayload
    if (!payload) return
    await chrome.storage.session.remove('pendingPayload')
    // Ignore stale payloads older than 30 seconds
    if (Date.now() - (payload.createdAt || 0) > 30_000) return
    postPayloadToFrame(payload)
  } catch {
    // ignore
  }
}

window.addEventListener('message', (event) => {
  if (event.origin !== currentOrigin) return
  if (event.data?.type === 'panetool:ready') {
    frameReady = true
    flushQueue()
    void consumeSessionPendingPayload()
  }
})

chrome.runtime.onMessage.addListener((msg) => {
  if (msg?.type === 'PANETOOL_DISPATCH' && msg.payload) {
    chrome.storage.session.remove('pendingPayload').catch(() => {})
    postPayloadToFrame(msg.payload)
  }
})

btnHome.addEventListener('click', () => {
  loadFrame('/')
})

btnGrab.addEventListener('click', async () => {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
    if (!tab?.id) return
    const results = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => window.getSelection()?.toString() || '',
    })
    const selected = results?.[0]?.result?.trim()
    if (selected) {
      postPayloadToFrame({ kind: 'text', text: selected })
    }
  } catch {
    // ignore restricted pages (e.g. chrome://)
  }
})

btnOrigin.addEventListener('click', async () => {
  const nextMode = currentOrigin === PROD_ORIGIN ? 'local' : 'prod'
  currentOrigin = nextMode === 'local' ? LOCAL_ORIGIN : PROD_ORIGIN
  btnOrigin.textContent = nextMode === 'local' ? '本地:5539' : '线上'
  await chrome.storage.local.set({ [ORIGIN_STORAGE_KEY]: nextMode })
  loadFrame('/')
})

async function init() {
  try {
    const saved = await chrome.storage.local.get(ORIGIN_STORAGE_KEY)
    const mode = saved?.[ORIGIN_STORAGE_KEY] || 'prod'
    currentOrigin = mode === 'local' ? LOCAL_ORIGIN : PROD_ORIGIN
    btnOrigin.textContent = mode === 'local' ? '本地:5539' : '线上'
  } catch {
    currentOrigin = PROD_ORIGIN
  }
  loadFrame('/')
  await consumeSessionPendingPayload()
}

void init()
