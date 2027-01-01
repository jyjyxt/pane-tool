import type { LocaleId } from '#/i18n/types'

interface OnlineClipboardCopy {
  paste: string
  copy: string
  copied: string
  clean: string
  cleanedToast: string
  save: string
  savedToast: string
  share: string
  clear: string
  placeholder: string
  emptyTitle: string
  emptySub: string
  pickImage: string
  dropOverlay: string
  shortcutHint: string
  pasteDenied: string
  pasteEmpty: string
  htmlBadge: string
  hiddenBadge: (n: number) => string
  viewHtml: string
  hideHtml: string
  copyHtml: string
  stats: (chars: number, lines: number) => string
  image: {
    badge: string
    downloadPng: string
    downloadJpg: string
    copyPng: string
    copiedPng: string
    dismiss: string
    copyUnsupported: string
  }
  sharePanel: {
    title: string
    passphrasePlaceholder: string
    copyLink: string
    downloadQr: string
    qrTooLarge: string
    hashTooLarge: string
    encrypted: string
    emptyHint: string
  }
  incoming: {
    badge: string
    encryptedHint: string
    passphrasePlaceholder: string
    unlock: string
    wrongPass: string
    invalid: string
    dismiss: string
  }
  shelf: {
    title: (n: number) => string
    copyAll: string
    clearUnpinned: string
    pin: string
    unpin: string
    load: string
    remove: string
  }
}

export const ONLINE_CLIPBOARD_COPY: Record<LocaleId, OnlineClipboardCopy> = {
  en: {
    paste: 'Paste',
    copy: 'Copy',
    copied: 'Copied',
    clean: 'Clean Format',
    cleanedToast: 'Stripped formatting & hidden characters',
    save: 'Save Slot',
    savedToast: 'Saved to clipboard shelf',
    share: 'QR / Link',
    clear: 'Clear',
    placeholder:
      'Type or paste text, links, or rich webpage content…',
    emptyTitle: 'Paste text, rich HTML, or a screenshot',
    emptySub: 'Click anywhere to type, or paste directly from your clipboard.',
    pickImage: 'Pick Image',
    dropOverlay: 'Drop image to capture',
    shortcutHint:
      'Ctrl+V / ⌘V anywhere to paste text or screenshots · Ctrl/⌘+Enter to save a slot.',
    pasteDenied: 'Browser blocked clipboard read — press Ctrl+V / ⌘V directly.',
    pasteEmpty: 'Clipboard is empty.',
    htmlBadge: 'Rich HTML',
    hiddenBadge: (n) => `${n} hidden chars`,
    viewHtml: 'Raw HTML',
    hideHtml: 'Hide HTML',
    copyHtml: 'Copy HTML',
    stats: (chars, lines) => `${chars} chars · ${lines} lines`,
    image: {
      badge: 'Pasted Image',
      downloadPng: 'Save PNG',
      downloadJpg: 'Save JPG',
      copyPng: 'Copy PNG',
      copiedPng: 'Copied PNG',
      dismiss: 'Remove',
      copyUnsupported: 'Image copy is not supported in this browser.',
    },
    sharePanel: {
      title: 'Send to Another Device',
      passphrasePlaceholder: 'Optional passphrase (AES-256-GCM)…',
      copyLink: 'Copy Link',
      downloadQr: 'Download QR',
      qrTooLarge: 'Too long for QR — copy the link instead.',
      hashTooLarge: 'Exceeds 16 KB link limit — shorten text to share.',
      encrypted: 'Encrypted',
      emptyHint: 'Type or paste text above to generate a QR code and link.',
    },
    incoming: {
      badge: 'Shared Clip',
      encryptedHint: 'Enter passphrase to unlock this shared clip',
      passphrasePlaceholder: 'Passphrase…',
      unlock: 'Unlock',
      wrongPass: 'Wrong passphrase.',
      invalid: 'Could not decode shared link.',
      dismiss: 'Dismiss',
    },
    shelf: {
      title: (n) => `Saved Clips (${n})`,
      copyAll: 'Copy All',
      clearUnpinned: 'Clear Unpinned',
      pin: 'Pin',
      unpin: 'Unpin',
      load: 'Edit / Share',
      remove: 'Delete',
    },
  },
  'zh-CN': {
    paste: '粘贴',
    copy: '复制',
    copied: '已复制',
    clean: '去格式清理',
    cleanedToast: '已清除富文本与隐藏字符',
    save: '暂存一条',
    savedToast: '已保存到下方暂存条',
    share: '扫码 / 链接',
    clear: '清空',
    placeholder:
      '直接输入或粘贴文字、链接、网页富文本…',
    emptyTitle: '粘贴文字、网页富文本或屏幕截图',
    emptySub: '点击空白处直接输入，或按快捷键从剪贴板导入。',
    pickImage: '选择图片',
    dropOverlay: '松手即可捕获图片',
    shortcutHint:
      '任意位置按 Ctrl+V / ⌘V 粘贴文字或截图 · Ctrl/⌘+Enter 快速暂存一条。',
    pasteDenied: '浏览器拦截了主动读取，请直接按 Ctrl+V / ⌘V 粘贴。',
    pasteEmpty: '剪贴板为空。',
    htmlBadge: '含 HTML 富文本',
    hiddenBadge: (n) => `含 ${n} 个隐藏字符`,
    viewHtml: '查看源码',
    hideHtml: '收起源码',
    copyHtml: '复制 HTML',
    stats: (chars, lines) => `${chars} 字 · ${lines} 行`,
    image: {
      badge: '已粘贴图片',
      downloadPng: '保存 PNG',
      downloadJpg: '保存 JPG',
      copyPng: '复制 PNG',
      copiedPng: '已复制 PNG',
      dismiss: '移除',
      copyUnsupported: '当前浏览器不支持复制图片到剪贴板。',
    },
    sharePanel: {
      title: '扫码或链接传到另一台设备',
      passphrasePlaceholder: '可选加密口令（留空直接扫码）…',
      copyLink: '复制链接',
      downloadQr: '下载二维码',
      qrTooLarge: '内容超出二维码上限，可直接复制链接分享。',
      hashTooLarge: '超出 16 KB 链接上限，请精简文本后再分享。',
      encrypted: '已加密',
      emptyHint: '在上方输入或粘贴文本，即刻生成二维码与分享链接。',
    },
    incoming: {
      badge: '收到分享内容',
      encryptedHint: '该链接已加密，请输入口令解锁',
      passphrasePlaceholder: '输入解密口令…',
      unlock: '解锁',
      wrongPass: '口令不正确。',
      invalid: '无法解析该分享链接。',
      dismiss: '关闭',
    },
    shelf: {
      title: (n) => `已暂存 (${n})`,
      copyAll: '合并复制',
      clearUnpinned: '清空未置顶',
      pin: '置顶',
      unpin: '取消置顶',
      load: '载入 / 分享',
      remove: '删除',
    },
  },
  ja: {
    paste: '貼り付け',
    copy: 'コピー',
    copied: 'コピー済',
    clean: '書式解除',
    cleanedToast: '装飾と不可視文字を除去しました',
    save: '保存',
    savedToast: '履歴に保存しました',
    share: 'QR / リンク',
    clear: 'クリア',
    placeholder:
      'テキスト・URL・Web のリッチテキストを入力または貼り付け…',
    emptyTitle: 'テキスト・HTML・スクリーンショットを貼り付け',
    emptySub: 'クリックして直接入力するか、クリップボードから読み込みます。',
    pickImage: '画像を選択',
    dropOverlay: '画像をドロップして取り込む',
    shortcutHint:
      'どこでも Ctrl+V / ⌘V で文字・画像を貼付 · Ctrl/⌘+Enter で履歴に保存。',
    pasteDenied: '自動読込が制限されました。直接 Ctrl+V / ⌘V で貼り付けてください。',
    pasteEmpty: 'クリップボードが空です。',
    htmlBadge: 'HTML 検出',
    hiddenBadge: (n) => `不可視文字 ${n} 個`,
    viewHtml: 'HTML 表示',
    hideHtml: 'HTML 非表示',
    copyHtml: 'HTML コピー',
    stats: (chars, lines) => `${chars} 文字 · ${lines} 行`,
    image: {
      badge: '貼り付け画像',
      downloadPng: 'PNG 保存',
      downloadJpg: 'JPG 保存',
      copyPng: 'PNG コピー',
      copiedPng: 'PNG コピー済',
      dismiss: '削除',
      copyUnsupported: 'このブラウザは画像コピーに未対応です。',
    },
    sharePanel: {
      title: '別端末へ QR・リンクで転送',
      passphrasePlaceholder: '任意の暗号化パスフレーズ（空欄可）…',
      copyLink: 'リンクをコピー',
      downloadQr: 'QR 保存',
      qrTooLarge: 'QR 上限超過のため、リンクをコピーしてご利用ください。',
      hashTooLarge: '16 KB 上限を超えています。テキストを短くしてください。',
      encrypted: '暗号化済',
      emptyHint: '上にテキストを入力すると QR コードとリンクを生成します。',
    },
    incoming: {
      badge: '受信クリップ',
      encryptedHint: 'パスフレーズを入力して復号してください',
      passphrasePlaceholder: 'パスフレーズ…',
      unlock: '復号',
      wrongPass: 'パスフレーズが違います。',
      invalid: '共有リンクを復号できませんでした。',
      dismiss: '閉じる',
    },
    shelf: {
      title: (n) => `保存済み (${n})`,
      copyAll: '一括コピー',
      clearUnpinned: '未固定を削除',
      pin: 'ピン留め',
      unpin: 'ピン解除',
      load: '編集 / 共有',
      remove: '削除',
    },
  },
}
