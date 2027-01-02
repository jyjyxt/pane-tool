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
    steps: [
      'Pick one of the 4 table-based business layouts and enter your name, role, company, email, phone, website, and social links.',
      'Choose a brand accent color and optionally upload a headshot or logo (automatically cropped and compressed to 144×144 locally).',
      'Click Copy Signature to paste rich HTML straight into Gmail, Outlook, or Apple Mail—or copy/download the raw `.html` source.',
    ],
    faq: [
      {
        question: 'How do I add this HTML email signature to Gmail, Outlook, or Apple Mail?',
        answer:
          'Click Copy Signature to copy formatted rich HTML to your clipboard, open your mail client’s signature settings box, and press Ctrl+V / ⌘V. Because it uses inline-styled HTML tables, the layout stays intact across desktop and mobile clients.',
      },
      {
        question: 'Does the HTML email signature generator add watermarks or host my photo externally?',
        answer:
          'No watermarks and no external image hosting. Uploaded avatars or logos are cropped and embedded locally as compact 144×144 base64 images—or you can paste your own hosted image URL.',
      },
      {
        question: 'Can I edit or export the raw HTML code of my signature?',
        answer:
          'Yes. You can inspect, copy, or download the standalone `.html` file at any time with zero signup.',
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
    steps: [
      '从 4 套跨客户端 Table 布局中任选一款，填入姓名、职位、公司、邮箱、电话、官网与社交链接。',
      '设置品牌主题色，按需上传头像或 Logo（自动在本地居中裁剪压缩为 144×144 轻量图片）。',
      '点击「复制富文本签名」直接粘贴到 Gmail、Apple Mail、Outlook 或企业邮箱设置中，也可复制/下载完整 `.html` 源码。',
    ],
    faq: [
      {
        question: '生成的 HTML 邮件签名怎么贴进 Gmail、Outlook 或 Apple Mail？',
        answer:
          '点击「复制富文本签名」将排版好的 HTML 写入剪贴板，打开邮箱客户端的签名设置框直接 Ctrl+V / ⌘V 粘贴即可。因采用内联样式 Table 表格，跨端显示稳定不乱行。',
      },
      {
        question: '生成的签名会带工具推广水印，或把头像传到外部图床吗？',
        answer:
          '完全没有水印，也不依赖外部图床。上传的头像会在本地压缩为轻量 Base64 嵌入，你也可以自由填写自有图片链接。',
      },
      {
        question: '可以导出纯 HTML 源代码方便发给团队统一部署吗？',
        answer:
          '可以。随时一键复制完整 HTML 代码或下载独立 `.html` 文件，免注册、无限制。',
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
    steps: [
      '4 種類のテーブルレイアウトから選び、氏名・役職・会社名・連絡先・SNS リンクを入力します。',
      'ブランドカラーを選び、必要に応じて顔写真やロゴをアップロードします（ローカルで 144×144 へ自動圧縮）。',
      '「署名をコピー」で Gmail・Outlook・Apple Mail の署名欄へそのまま貼り付けるか、`.html` ソースを保存します。',
    ],
    faq: [
      {
        question: 'Gmail や Outlook に HTML メール署名を貼り付ける方法は？',
        answer:
          '「署名をコピー」を押すとリッチ HTML 形式でクリップボードへコピーされるため、各メールソフトの署名設定欄でそのまま貼り付け（Ctrl+V / ⌘V）できます。',
      },
      {
        question: '透かしや外部サーバーへの画像アップロードはありますか？',
        answer:
          '一切ありません。透かしなしで生成でき、アップロードした画像もブラウザ内で自動縮小・埋め込み処理されます。',
      },
    ],
  },
}

export default guide
