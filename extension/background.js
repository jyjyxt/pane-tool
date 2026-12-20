const MENU_ROOT = 'panetool-root'

const MENU_ITEMS = [
  // Selection actions
  {
    id: 'pt-text-omni',
    title: '智能解析 / 格式化选中内容 (Omni)',
    contexts: ['selection'],
    kind: 'text',
    targetToolId: '',
  },
  {
    id: 'pt-text-airlock',
    title: '用 AI 隐私气闸脱敏选中内容',
    contexts: ['selection'],
    kind: 'text',
    targetToolId: 'airlock',
  },
  {
    id: 'pt-text-json',
    title: 'JSON 格式化',
    contexts: ['selection'],
    kind: 'text',
    targetToolId: 'json-formatter',
  },
  {
    id: 'pt-text-diff',
    title: '发送到文本 Diff 对比',
    contexts: ['selection'],
    kind: 'text',
    targetToolId: 'text-diff',
  },
  {
    id: 'pt-text-regex',
    title: '发送到正则测试器',
    contexts: ['selection'],
    kind: 'text',
    targetToolId: 'regex-tester',
  },
  // Image actions
  {
    id: 'pt-img-compress',
    title: '压缩 / 转格式此图片',
    contexts: ['image'],
    kind: 'image',
    targetToolId: 'image-compressor',
  },
  {
    id: 'pt-img-ocr',
    title: '本地 OCR 识别图片文字',
    contexts: ['image'],
    kind: 'image',
    targetToolId: 'image-ocr',
  },
  {
    id: 'pt-img-bg',
    title: '本地 AI 一键抠图',
    contexts: ['image'],
    kind: 'image',
    targetToolId: 'image-bg-remover',
  },
  {
    id: 'pt-img-exif',
    title: '查看 / 清空图片 EXIF 元数据',
    contexts: ['image'],
    kind: 'image',
    targetToolId: 'image-metadata',
  },
  // Link actions
  {
    id: 'pt-link-url',
    title: '解析此链接 URL 参数',
    contexts: ['link'],
    kind: 'link',
    targetToolId: 'url-parser',
  },
  {
    id: 'pt-link-qr',
    title: '为此链接生成二维码',
    contexts: ['link'],
    kind: 'link',
    targetToolId: 'qr-code',
  },
]

function registerMenus() {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: MENU_ROOT,
      title: '用 PaneTool 处理',
      contexts: ['selection', 'image', 'link'],
    })
    for (const item of MENU_ITEMS) {
      chrome.contextMenus.create({
        id: item.id,
        parentId: MENU_ROOT,
        title: item.title,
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
