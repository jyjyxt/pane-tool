const MENU_ROOT = 'panetool-root'

function t(key, fallback) {
  try {
    return chrome.i18n?.getMessage(key) || fallback
  } catch {
    return fallback
  }
}

const MENU_ITEMS = [
  // Selection actions
  {
    id: 'pt-text-omni',
    titleKey: 'menuTextOmni',
    fallbackTitle: 'Smart Parse / Format Selection (Omni)',
    contexts: ['selection'],
    kind: 'text',
    targetToolId: '',
  },
  {
    id: 'pt-text-airlock',
    titleKey: 'menuTextAirlock',
    fallbackTitle: 'Redact with AI AirLock',
    contexts: ['selection'],
    kind: 'text',
    targetToolId: 'airlock',
  },
  {
    id: 'pt-text-json',
    titleKey: 'menuTextJson',
    fallbackTitle: 'Format JSON',
    contexts: ['selection'],
    kind: 'text',
    targetToolId: 'json-formatter',
  },
  {
    id: 'pt-text-diff',
    titleKey: 'menuTextDiff',
    fallbackTitle: 'Send to Text Diff',
    contexts: ['selection'],
    kind: 'text',
    targetToolId: 'text-diff',
  },
  {
    id: 'pt-text-regex',
    titleKey: 'menuTextRegex',
    fallbackTitle: 'Send to Regex Tester',
    contexts: ['selection'],
    kind: 'text',
    targetToolId: 'regex-tester',
  },
  // Image actions
  {
    id: 'pt-img-compress',
    titleKey: 'menuImgCompress',
    fallbackTitle: 'Compress / Convert Image',
    contexts: ['image'],
    kind: 'image',
    targetToolId: 'image-compressor',
  },
  {
    id: 'pt-img-ocr',
    titleKey: 'menuImgOcr',
    fallbackTitle: 'Local OCR Text Extraction',
    contexts: ['image'],
    kind: 'image',
    targetToolId: 'image-ocr',
  },
  {
    id: 'pt-img-bg',
    titleKey: 'menuImgBg',
    fallbackTitle: 'Local AI Background Remover',
    contexts: ['image'],
    kind: 'image',
    targetToolId: 'image-bg-remover',
  },
  {
    id: 'pt-img-exif',
    titleKey: 'menuImgExif',
    fallbackTitle: 'Inspect / Strip EXIF Metadata',
    contexts: ['image'],
    kind: 'image',
    targetToolId: 'image-metadata',
  },
  // Link actions
  {
    id: 'pt-link-url',
    titleKey: 'menuLinkUrl',
    fallbackTitle: 'Parse URL Parameters',
    contexts: ['link'],
    kind: 'link',
    targetToolId: 'url-parser',
  },
  {
    id: 'pt-link-qr',
    titleKey: 'menuLinkQr',
    fallbackTitle: 'Generate QR Code',
    contexts: ['link'],
    kind: 'link',
    targetToolId: 'qr-code',
  },
]

function registerMenus() {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: MENU_ROOT,
      title: t('menuRoot', 'Process with PaneTool'),
      contexts: ['selection', 'image', 'link'],
    })
    for (const item of MENU_ITEMS) {
      chrome.contextMenus.create({
        id: item.id,
        parentId: MENU_ROOT,
        title: t(item.titleKey, item.fallbackTitle),
        contexts: item.contexts,
      })
    }
  })
}

chrome.runtime.onInstalled.addListener(() => {
  registerMenus()
  if (chrome.sidePanel?.setPanelBehavior) {
    chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {})
  }
})

async function fetchImageAsDataUrl(url) {
  const resp = await fetch(url)
  if (!resp.ok) throw new Error(`HTTP ${resp.status}`)
  const blob = await resp.blob()
  const mimeType = blob.type || 'image/png'
  const buffer = await blob.arrayBuffer()
  const bytes = new Uint8Array(buffer)
  let binary = ''
  const chunkSize = 0x8000
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize))
  }
  const dataUrl = `data:${mimeType};base64,${btoa(binary)}`
  let fileName = 'web-image.png'
  try {
    const pathname = new URL(url).pathname
    const base = pathname.split('/').filter(Boolean).pop()
    if (base && base.includes('.')) {
      fileName = decodeURIComponent(base).slice(0, 80)
    }
  } catch {
    // fallback name
  }
  return { dataUrl, mimeType, fileName }
}

async function dispatchToSidePanel(payload) {
  // Store as pending so a freshly opened sidepanel can pick it up on load
  await chrome.storage.session.set({
    pendingPayload: { ...payload, createdAt: Date.now() },
  })
  // Also broadcast immediately if sidepanel is already mounted
  chrome.runtime.sendMessage({ type: 'PANETOOL_DISPATCH', payload }).catch(() => {})
}

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  const item = MENU_ITEMS.find((m) => m.id === info.menuItemId)
  if (!item) return

  // Open Chrome/Edge Side Panel immediately in response to user gesture
  if (tab?.windowId && chrome.sidePanel?.open) {
    try {
      await chrome.sidePanel.open({ windowId: tab.windowId })
    } catch {
      // ignore if already open or unsupported
    }
  }

  if (item.kind === 'text' && info.selectionText) {
    await dispatchToSidePanel({
      kind: 'text',
      text: info.selectionText,
      targetToolId: item.targetToolId || undefined,
    })
    return
  }

  if (item.kind === 'link' && info.linkUrl) {
    await dispatchToSidePanel({
      kind: 'text',
      text: info.linkUrl,
      targetToolId: item.targetToolId || undefined,
    })
    return
  }

  if (item.kind === 'image' && info.srcUrl) {
    try {
      const img = await fetchImageAsDataUrl(info.srcUrl)
      await dispatchToSidePanel({
        kind: 'file',
        dataUrl: img.dataUrl,
        mimeType: img.mimeType,
        fileName: img.fileName,
        targetToolId: item.targetToolId || undefined,
      })
    } catch {
      // Fallback: pass image URL as text if remote fetch blocked
      await dispatchToSidePanel({
        kind: 'text',
        text: info.srcUrl,
        targetToolId: item.targetToolId || undefined,
      })
    }
  }
})
