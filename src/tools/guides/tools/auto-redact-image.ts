import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Privacy-first local auto-redaction studio for screenshots, receipts, chats, and documents. Combines in-browser Tesseract.js OCR with QR/barcode scanning to automatically locate and mask phone numbers, emails, IDs, order numbers, cards, IPs, custom blocklist words, and QR codes — with one-click text toggling, seamless Hide Text background erase, mosaic, blur, tiled security watermarks, and automatic EXIF stripping.',
    specs: [
      {
        label: 'Automatic OCR & QR Sensitive Scan',
        value: 'Detects every text line and QR/barcode locally, auto-flagging phone numbers, emails, cards, IDs/order refs, IPs, and custom keywords',
      },
      {
        label: 'Click-to-Toggle & Manual Fine-Tuning',
        value: 'Tap any detected text box or QR outline directly on the image to toggle redaction, or switch to Draw mode for avatars and logos',
      },
      {
        label: '5 Redaction Styles Including Seamless Hide Text',
        value: 'Choose surrounding-color Hide Text erase, Pixel Mosaic, Gaussian Blur, Solid Block, or Marker Stroke, plus optional tiled security watermarks',
      },
      {
        label: 'Zero Uploads & Automatic EXIF Removal',
        value: 'Runs 100% locally in your browser tab and re-encodes exports cleanly to PNG, JPEG, or WebP with GPS and camera EXIF stripped',
      },
    ],
  },
  'zh-CN': {
    summary:
      '对标 DAMA 交互体验的纯本地截图隐私智能打码工具：结合浏览器端 Tesseract.js OCR 与本地二维码定位，一键自动识别并遮挡图片中的手机号、邮箱、银行卡、身份证/订单号、IP 地址、自定义关键词与二维码；支持直接点选文字框开关、吸色无痕隐藏文字、马赛克、模糊、马克笔、防盗平铺水印及导出自动清除 EXIF。',
    specs: [
      {
        label: '本地 OCR + 二维码自动敏感扫描',
        value: '自动定位每行文字与二维码边界框，按类别一键勾选手机、邮箱、卡号、证件/单号、IP 及自定义屏蔽词',
      },
      {
        label: '点选文字行 + 手动补框微调',
        value: '在画布上轻点任意识别框即可单条开启/取消打码，也可随时切到手动补画框遮挡头像、徽标或非文字区域',
      },
      {
        label: '五种遮罩与无痕「隐藏文字」',
        value: '支持周边取色无痕覆盖（Hide Text）、像素马赛克、高斯模糊、纯色条与马克笔风格，并可一键叠加全屏防盗平铺水印',
      },
      {
        label: '零上传且导出自动剥离 EXIF',
        value: '所有识别与渲染均在浏览器本地完成，导出 PNG/JPEG/WebP 时自动剥离 GPS 定位与拍摄设备等 EXIF 隐私元数据',
      },
    ],
  },
  ja: {
    summary:
      'スクショ・領収書・チャット画面・書類向けの完全ローカル自動プライバシーマスキングツール。ブラウザ内 OCR と QR 検出で電話番号・メール・カード番号・ID／伝票番号・IP・カスタム指定語・QR コードを自動特定し、ワンクリック切替・背景色自然な文字隠し・モザイク・ぼかし・タイル透かし・EXIF 自動削除に対応します。',
    specs: [
      {
        label: 'ローカル OCR＆QR 機密自動検出',
        value: 'テキスト行と QR／バーコード位置を自動検出し、電話・メール・カード・ID・IP・指定キーワードを自動でマスク選択',
      },
      {
        label: 'クリック個別切替＆手動枠追加',
        value: '画像上の検出枠をクリックするだけで個別に ON/OFF 切替でき、アイコンやロゴには手動ドラッグで追加マスク可能',
      },
      {
        label: '自然な文字隠しを含む 5 種のマスク',
        value: '周囲色で文字を自然に消すモード、モザイク、ガウスぼかし、黒塗り、マーカー風、さらに全画面タイル透かしにも対応',
      },
      {
        label: '完全オフライン処理＆EXIF 自動除去',
        value: '画像は一切サーバーへ送信されず、PNG/JPEG/WebP 書き出し時に GPS 位置情報やカメラ EXIF メタデータも自動で除去します',
      },
    ],
  },
}

export default guide
