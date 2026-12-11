import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Design email-client-safe HTML business signatures with 4 table-based layouts, brand accent colors, local auto-resized avatar/logo embedding, social links, and optional confidentiality disclaimers—then copy rich HTML directly into Gmail, Outlook, or Apple Mail.',
    specs: [
      {
        label: '4 Email-Safe Table Layouts',
        value: 'Built with inline-styled HTML `<table>` markup for reliable rendering across Gmail, Outlook, and Apple Mail',
      },
      {
        label: 'One-Click Rich Signature Copy',
        value: 'Uses Clipboard API `text/html` so you can paste the formatted signature directly into your mail client settings',
      },
      {
        label: 'Local Avatar Auto-Resize',
        value: 'Upload a headshot or logo and automatically crop & compress it to a compact 144×144 base64 image locally',
      },
      {
        label: 'Full HTML Source & Download',
        value: 'Inspect, copy, or download the standalone `.html` signature file for advanced desktop mail client imports',
      },
    ],
  },
  'zh-CN': {
    summary:
      '可视化定制高兼容性商务 HTML 邮件签名，内置 4 套 Table 表格布局、品牌强调色、本地头像自动裁剪嵌入、社交链接与免责声明。支持一键复制富文本直接粘贴至 Gmail、Apple Mail、Outlook 或 QQ/网易邮箱。',
    specs: [
      {
        label: '4 套跨客户端 Table 布局',
        value: '采用内联样式 `<table>` 结构，涵盖经典分栏、左色条、紧凑双行与品牌顶栏名片，兼容主流桌面与网页邮箱',
      },
      {
        label: '一键复制富文本签名',
        value: '通过剪贴板 `text/html` 写入富文本，无需懂代码即可直接 Ctrl+V 粘贴到邮箱签名设置框',
      },
      {
        label: '本地头像自动裁剪压缩',
        value: '上传个人头像或公司 Logo 自动在本地居中裁剪为轻量 144×144 Base64 图片，无外部图床失效风险',
      },
      {
        label: '完整 HTML 源码与文件导出',
        value: '支持随时查看、复制完整 HTML 源码或下载独立 `.html` 文件用于客户端导入备份',
      },
    ],
  },
  ja: {
    summary:
      'Gmail・Outlook・Apple Mail で崩れにくいテーブル構造のビジネス HTML メール署名を簡単作成。4種類のレイアウト、ブランドカラー、アイコン画像のローカル自動縮小埋め込み、ワンクリックのリッチ署名コピーに対応します。',
    specs: [
      {
        label: 'メール互換 4種の Table レイアウト',
        value: 'インライン CSS と `<table>` で構築され、主要メールソフトで安定した表示を実現',
      },
      {
        label: 'リッチ署名ワンクリックコピー',
        value: 'Clipboard API で HTML 形式のままコピーでき、Gmail や Outlook の署名欄へそのまま貼り付け可能',
      },
      {
        label: 'アイコン画像のローカル自動圧縮',
        value: '顔写真やロゴをブラウザ内で 144×144 の軽量 Base64 へ自動トリミング埋め込み',
      },
      {
        label: 'HTML ソース出力＆ファイル保存',
        value: '生 HTML コードのコピーおよび単独 `.html` ファイルのダウンロードに対応',
      },
    ],
  },
}

export default guide
