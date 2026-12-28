import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'All-in-one local QR Code & Picture QR Art Studio: blend full photos into scannable Halftone or Color Mosaic QR codes, embed center brand logos with clean module cutouts, customize 9 data patterns, 6 corner eyes, gradients, and CTA frames, verify live scannability with built-in decoding, and export crisp vector SVG or up to 4096px PNG — zero uploads and zero tracking redirects.',
    specs: [
      {
        label: 'Picture & Logo Fusion',
        value: 'Halftone photo QR, Color Mosaic blend, or Center Logo badge with automatic cutout & built-in sample artworks',
      },
      {
        label: 'Patterns, Eyes & Frames',
        value: '9 module shapes (Liquid, Dots, Hearts, Circuit, Diamond…), 6 corner eyes, linear/radial gradients & 6 CTA frames',
      },
      {
        label: 'Live Scannability Verifier',
        value: 'Real-time local jsQR pixel decoding + WCAG contrast check with one-click Auto-Fix',
      },
      {
        label: 'Export & Privacy',
        value: '512px–4096px PNG, lossless Vector SVG, 1-click clipboard copy — 100% static local encoding with no expiration',
      },
    ],
    steps: [
      'Pick a content type (URL, Restyle QR / Social, Text, Wi-Fi, vCard, Email, or Phone/SMS) — or upload any existing WeChat, Telegram, WhatsApp, LINE, or X QR image to decode locally.',
      'Drag any photo straight onto the 3D preview card (or choose a 1-click designer preset) to blend pictures, logos, shapes, and frames.',
      'Check the live Verified Scannable badge, then copy the image or download crisp 4096px PNG / Vector SVG.',
    ],
    faq: [
      {
        question: 'Do QR codes generated here ever expire or track scans?',
        answer:
          'Never. Every QR code encodes your exact static content directly in your browser — no short-link redirects, no scan limits, and no subscription expiry.',
      },
      {
        question: 'How does Halftone Photo QR stay scannable over a full picture?',
        answer:
          'Each QR module places a high-contrast micro-dot at the exact sampling center of the module grid while letting the full picture shine around it, paired with high-contrast finder eyes and Level H (30%) error correction.',
      },
      {
        question: 'Should I download SVG or high-res PNG for posters and packaging?',
        answer:
          'Choose Vector SVG for solid/gradient/logo print designs so edges remain infinitely sharp. For Halftone Photo QR codes or social sharing, choose 2048px or 4096px PNG.',
      },
    ],
  },
  'zh-CN': {
    summary:
      '纯本地高颜值艺术二维码与图片融合工作室：支持将完整照片以「半色调艺术融图」或「炫彩像素融图」直接融入可扫二维码，或叠加带智能镂空的中心 Logo 徽章；内置 9 种艺术码点、6 种定位角眼、双色渐变、6 种扫码引导外框、3D 互动预览与真机级实时 jsQR 可扫性校验，支持无损 SVG 与最高 4096px 超清 PNG 导出，零上传、无追踪永不过期。',
    specs: [
      {
        label: '照片融合与中心 Logo',
        value: '支持半色调整图融合、炫彩像素融图、中心 Logo 徽章自动镂空，内置多款艺术示例图一键体验',
      },
      {
        label: '码点、角眼与外框',
        value: '9 种码点形态（液态、圆珠、爱心、电路、菱形等）、6 种角眼、线性/径向渐变与 6 种引导外框',
      },
      {
        label: '实时真扫码可扫性校验',
        value: '实时调用本地 jsQR 对预览像素直接解码验证 + 对比度评估，异常可一键自动修复',
      },
      {
        label: '高清导出与隐私安全',
        value: '支持 512px–4096px 超清 PNG、无损矢量 SVG 与一键复制图片；静态直出无短链劫持',
      },
    ],
    steps: [
      '选择内容类型（网址、美化旧码/社交码、文本、Wi-Fi、名片、邮件或电话/短信），也可直接上传微信、Telegram、WhatsApp、LINE、收款码等任意二维码图片在本地提取重绘。',
      '直接将照片拖到右侧 3D 预览卡片上，或点击顶部一键风格模板定制融图、码点、角眼与外框。',
      '确认底部「实测秒扫通过」绿标后，一键复制图片或导出超清 PNG / 矢量 SVG。',
    ],
    faq: [
      {
        question: '这里生成的二维码会过期或带第三方跳转追踪吗？',
        answer:
          '绝对不会。所有内容都在你的浏览器本地直接静态编码，不经过任何短链服务器，永久有效且无扫码次数限制。',
      },
      {
        question: '整张照片融入二维码后，手机真的能秒扫吗？',
        answer:
          '可以。半色调融图会在每个码元中心保留高对比度微型采样点，同时对三个定位角做清晰护板并默认开启 H 级（30%）高容错；而且预览下方会实时用解码器实测当前画面是否可直接扫出。',
      },
      {
        question: '印刷海报该选 SVG 还是 PNG？',
        answer:
          '纯色、渐变或中心 Logo 码建议选矢量 SVG，无限放大不失真；半色调照片融图或发社交媒体建议导出 2048px 或 4096px 高清 PNG。',
      },
    ],
  },
  ja: {
    summary:
      '写真融合・アート QR コードをブラウザ内完結で作成できるデザインスタジオ。写真を全面に溶け込ませるハーフトーン融合やカラーモザイク、中央ロゴバッジ、9 種のドット形状、6 種のコーナー、グラデーション、CTA フレームに対応し、内蔵デコーダで実スキャン読取検証しながら高精細 PNG（最大 4096px）や SVG を書き出せます。',
    specs: [
      {
        label: '写真融合＆ロゴ配置',
        value: '写真ハーフトーン融合・カラーモザイク・中央ロゴ（自動くり抜き対応）＆サンプルアート内蔵',
      },
      {
        label: '形状・カラー・フレーム',
        value: '9種のドット（リキッド・ハート・回路・ダイヤ等）、6種の目形状、グラデーション、6種のフレーム',
      },
      {
        label: 'ライブ読取検証',
        value: 'ローカル jsQR による実ピクセル読取テスト＆コントラスト判定＋ワンクリック自動修正',
      },
      {
        label: '書き出し＆プライバシー',
        value: '512px〜4096px PNG・ベクター SVG・画像コピー対応。静的エンコードで有効期限なし',
      },
    ],
    steps: [
      'URL・既存QR/SNS・テキスト・Wi-Fi・vCard・メール・電話から種類を選び、入力または WeChat・Telegram・LINE 等の既存 QR 画像をローカル読込します。',
      '写真を 3D プレビューカードへ直接ドロップするか、ワンクリックプリセットでデザインを仕上げます。',
      '「スキャン検証 OK」を確認し、画像コピーまたは PNG / SVG で保存します。',
    ],
    faq: [
      {
        question: '作成した QR コードに有効期限やアクセス追跡はありますか？',
        answer:
          '一切ありません。入力データをブラウザ内で直接静的エンコードするため、リダイレクトや期限切れは発生しません。',
      },
      {
        question: '写真入りハーフトーン QR コードでもスマホで読み取れますか？',
        answer:
          'はい。各モジュールの中心に高コントラストのドットを配置し、誤り訂正レベル H（30%）とライブ読取検証で確実なスキャン性を保ちます。',
      },
    ],
  },
}

export default guide
