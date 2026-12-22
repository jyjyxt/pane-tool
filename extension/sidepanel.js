const PROD_ORIGIN = 'https://panetool.com'

const frame = document.getElementById('pt-frame')
const btnHome = document.getElementById('btn-home')
const btnGrab = document.getElementById('btn-grab')
const btnOpen = document.getElementById('btn-open')

let frameReady = false
let queuedPayloads = []

function t(key, fallback) {
  try {
    return chrome.i18n?.getMessage(key) || fallback
  } catch {
    return fallback
  }
}

function resolveLangParam() {
  try {
    const ui = (chrome.i18n?.getUILanguage?.() || navigator.language || 'en').toLowerCase()
    if (ui.startsWith('zh')) return 'zh-CN'
    if (ui.startsWith('ja')) return 'ja'
  } catch {
    // default en
  }
  return 'en'
}

function buildFrameUrl(path = '/') {
  const url = new URL(path, PROD_ORIGIN)
  url.searchParams.set('embed', 'sidepanel')
  url.searchParams.set('lang', resolveLangParam())
  return url.toString()
}

function buildFullTabUrl() {
  const url = new URL('/', PROD_ORIGIN)
  url.searchParams.set('lang', resolveLangParam())
  return url.toString()
}

function applyLocalization() {
  const lang = resolveLangParam()
  document.documentElement.lang = lang
  btnHome.textContent = t('btnHome', 'Home')
  btnHome.title = t('btnHomeTitle', 'Back to PaneTool home')
  btnGrab.textContent = t('btnGrab', 'Grab Text')
  btnGrab.title = t('btnGrabTitle', 'Grab selected text from the active tab')
  btnOpen.textContent = t('btnOpenTab', 'Full Tab')
  btnOpen.title = t('btnOpenTabTitle', 'Open PaneTool in a new tab')
}

function loadFrame(path = '/') {
  frameReady = false
  frame.src = buildFrameUrl(path)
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
    PROD_ORIGIN,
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
  if (event.origin !== PROD_ORIGIN) return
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

btnOpen.addEventListener('click', () => {
  chrome.tabs.create({ url: buildFullTabUrl() })
})

async function init() {
  applyLocalization()
  loadFrame('/')
  await consumeSessionPendingPayload()
}

void init()
