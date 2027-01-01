import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'A fast, single-screen online clipboard for pasting text, stripping rich HTML or hidden characters, saving Ctrl+V screenshots as PNG/JPG, storing reusable local slots, and sharing short text across devices via QR code or encrypted URL fragments.',
    specs: [
      {
        label: 'Smart Paste Box',
        value: 'Handles plain text, rich webpage HTML (with optional raw source peek), hidden zero-width/BiDi cleanup, and Ctrl+V screenshot capture in one place',
      },
      {
        label: 'Local Clipboard Shelf',
        value: 'Saves up to 30 pinned or recent clips in browser localStorage with one-click copy and merge-copy',
      },
      {
        label: 'Screenshot Saver',
        value: 'Paste or drop an image to download as PNG or JPG, or copy PNG back to clipboard',
      },
      {
        label: 'Zero-Server QR & Link',
        value: 'Encodes text into a compressed URL #clip fragment (with optional WebCrypto AES-256-GCM passphrase) and scannable QR code — never stored on a server',
      },
    ],
    steps: [
      'Press Ctrl+V / ⌘V anywhere on the page (or click Paste) to drop text, webpage rich text, or a screenshot into the clipboard box.',
      'Click Clean Format to strip HTML and hidden characters, Save PNG/JPG for pasted screenshots, or Save Slot (Ctrl/⌘+Enter) to keep clips in the shelf below.',
      'Toggle QR / Link to transfer the current text to another device via scannable QR code or an optional passphrase-encrypted link.',
    ],
  },
  'zh-CN': {
    summary:
      '一屏即用的纯前端在线剪贴板：一个主框自动识别文字、网页富文本与 Ctrl+V 截图，支持一键去格式清理、截图保存 PNG/JPG、本地多条暂存以及扫码或加密 URL 片段跨设备传输。',
    specs: [
      {
        label: '智能主剪贴板框',
        value: '同时处理纯文本、网页 HTML 富文本（可展开源码）、零宽/BiDi 隐藏字符清理以及 Ctrl+V 截图捕获',
      },
      {
        label: '本地暂存条',
        value: '浏览器 localStorage 本地保存最多 30 条剪贴板记录，支持置顶、点击即复制与合并复制',
      },
      {
        label: '截图贴图保存',
        value: '直接粘贴或拖入图片即可保存为 PNG / JPG，或一键复制 PNG 回剪贴板',
      },
      {
        label: '免后端扫码与链接',
        value: '文本自动压缩并支持可选 AES-256-GCM 口令加密编入 URL #clip 片段与二维码，不经过任何服务器',
      },
    ],
    steps: [
      '在页面直接按 Ctrl+V / ⌘V（或点击「粘贴」），即可将文字、网页富文本或截图放入剪贴板框。',
      '点击「去格式清理」清除隐藏字符和富文本样式，点击「保存 PNG/JPG」保存截图，或按 Ctrl/⌘+Enter 暂存到下方列表。',
      '点击「扫码 / 链接」展开二维码与 #hash 链接，扫码或转发即可在另一台设备打开并一键复制。',
    ],
  },
  ja: {
    summary:
      'タブ切替なしで使える 1 画面オンラインクリップボード。テキスト・Web のリッチ HTML・Ctrl+V スクリーンショットを 1 つの枠で自動判別し、書式解除、PNG/JPG 保存、ローカル複数保存、QR・暗号化 URL 共有を完結します。',
    specs: [
      {
        label: 'スマート貼り付け枠',
        value: 'プレーンテキスト・リッチ HTML（ソース表示可）・ゼロ幅/BiDi 不可視文字除去・Ctrl+V 画像貼り付けを 1 か所で処理',
      },
      {
        label: 'ローカルクリップ履歴',
        value: '最大 30 件を localStorage に保存。ピン留め・ワンクリックコピー・一括コピー対応',
      },
      {
        label: 'スクリーンショット保存',
        value: '貼り付けやドロップした画像を PNG / JPG で保存、または PNG として再コピー',
      },
      {
        label: 'サーバーレス QR ＆ リンク',
        value: 'Deflate 圧縮＋任意の AES-256-GCM 暗号化付き URL #clip リンクと QR コードを生成',
      },
    ],
    steps: [
      'ページ上で Ctrl+V / ⌘V を押す（または「貼り付け」をクリック）と、テキスト・リッチ HTML・スクリーンショットを取り込みます。',
      '「書式解除」で不可視文字や装飾を除去、画像は PNG/JPG で保存、よく使う文面は Ctrl/⌘+Enter で下の履歴に保存します。',
      '「QR / リンク」を開くと別端末へ転送できる QR コードと共有リンクが生成されます。',
    ],
  },
}

export default guide
