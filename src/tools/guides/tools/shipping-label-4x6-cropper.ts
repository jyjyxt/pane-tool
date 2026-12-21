import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Batch crop full-page 8.5×11 US Letter or A4 shipping label PDFs into 4×6 (100×150mm) thermal-printer-ready PDFs 100% locally in your browser. Auto-detects label bounds, strips packing slips and whitespace, auto-rotates landscape labels, and preserves razor-sharp vector barcodes with zero customer address uploads.',
    specs: [
      {
        label: 'Vector Barcode Preservation',
        value: 'Uses pdf-lib page clipping rather than bitmap rasterization so 203 DPI thermal barcodes stay 100% sharp',
      },
      {
        label: 'Auto-Detect Ink & Label Bounds',
        value: 'Finds dense shipping label regions automatically and separates them from tear-off packing slips',
      },
      {
        label: 'Carrier & Thermal Presets',
        value: 'Supports 4×6 in (Rollo / Munbyn / Zebra), 100×150 mm (DHL / Vinted EU), 4×4 in, and A6 across eBay, USPS, UPS, FedEx, Mercari, and Poshmark',
      },
      {
        label: 'Zero Customer Data Upload',
        value: 'Buyer names, street addresses, and tracking numbers never leave your local computer',
      },
    ],
    steps: [
      'Drop one or multiple 8.5×11 / A4 carrier shipping label PDFs (or click Load 2-Page Sample Carrier PDF).',
      'Keep Auto-Detect Label Bounds selected, or choose a fixed layout like Top Half (USPS/eBay) or Top-Left Quadrant (A4 4-up).',
      'Click any label in the batch queue to verify the red vector crop frame and uncheck packing-slip-only pages.',
      'Choose 4×6 in or 100×150 mm, click Export Thermal Labels PDF, and print at 100% / Actual Size.',
    ],
    faq: [
      {
        question: 'Why do barcodes stay sharper here than screenshot or image converters?',
        answer: 'Instead of converting PDF pages to blurry PNGs, this tool uses vector PDF page embedding with exact point-level clipping boxes. Carrier barcodes remain pure vector rectangles that print crisply on 203 DPI thermal printers.',
      },
      {
        question: 'Does this work with Rollo, Munbyn, Jadens, Phomemo, Brother, and Zebra printers?',
        answer: 'Yes. Select 4 × 6 in (for US thermal rolls) or 100 × 150 mm (for EU/UK thermal rolls). Make sure your OS print dialog is set to 100% / Actual Size with no extra scaling.',
      },
      {
        question: 'What if my carrier PDF puts the label sideways on the top half?',
        answer: 'Auto-Rotate Landscape Labels to Portrait (90°) is enabled by default, automatically rotating wide labels so they fill your 4×6 portrait thermal roll cleanly.',
      },
      {
        question: 'Is it safe to process customer shipping labels here?',
        answer: 'Yes. All PDF analysis and cropping happen purely in your browser memory — no customer address or order details are ever uploaded to a server.',
      },
    ],
  },
  'zh-CN': {
    summary:
      '专为跨境与二手电商卖家打造的纯本地快递面单裁切器：批量把 8.5×11 / A4 整页快递面单 PDF 自动裁切、旋转并合并为 4×6 英寸（100×150mm）热敏纸打印 PDF。自动剔除装箱单与半页留白，全程保留原始矢量条码不发糊，买家收货地址零上传。',
    specs: [
      {
        label: '100% 原始矢量条码不发糊',
        value: '采用 pdf-lib 矢量裁剪框而非截图转图片，在 203 DPI 热敏打印机上条码依然清晰易扫',
      },
      {
        label: '智能识别面单边界',
        value: '自动检测高密度条码与面单边框，智能剥离下方装箱单（Packing Slip）与大面积留白',
      },
      {
        label: '主流平台与热敏纸预设',
        value: '支持 4×6 in（Rollo/Munbyn/斑马/汉印）、100×150 mm（DHL/Vinted 欧标）、4×4 in 与 A6，适配 eBay/USPS/UPS/FedEx/Mercari/Poshmark',
      },
      {
        label: '买家隐私地址零上传',
        value: '所有订单收件人姓名、电话与地址全程在本地浏览器内存处理，绝不触网',
      },
    ],
    steps: [
      '拖入单份或多份整页 A4 / US Letter 快递面单 PDF（或点击「加载 2 页快递面单示例」体验）。',
      '默认使用「智能自动识别面单边界」，也可按平台切换上半页、左半页、A4 四合一或自定义裁切百分比。',
      '点击左侧队列核对每页的红色裁切框，取消勾选纯装箱单或空白页。',
      '选择 4×6 in 或 100×150 mm 后一键批量导出合并 PDF，打印时选择「100% / 实际大小」。',
    ],
    faq: [
      {
        question: '为什么用这个工具裁出的热敏面单条码比截图清晰得多？',
        answer: '普通在线工具或截图法会把面单栅格化成位图导致边缘发虚。本工具通过 PDF 矢量裁剪框直接提取原始矢量路径，条码在 203 DPI 热敏机上依然锐利无锯齿。',
      },
      {
        question: '横向占满上半页的面单怎么竖着打在 4×6 热敏纸上？',
        answer: '工具默认开启「自动把横向面单旋转 90°」，会自动识别宽高比并将横向面单旋转居中铺满竖版 4×6 热敏纸。',
      },
      {
        question: '一次能批量处理几十张面单吗？',
        answer: '可以。你可以一次拖入多份不同平台的 PDF，全部页面会汇总到队列中一键导出为一个多页 4×6 合并 PDF，直接一次发给热敏机连续打印。',
      },
      {
        question: '客户收货地址会上传到你们服务器吗？',
        answer: '完全不会。全部解析与导出在浏览器本地执行，即使加载完页面后断开网络也能正常裁切导出。',
      },
    ],
  },
  ja: {
    summary:
      'A4 や US Letter サイズの配送ラベル PDF を 4×6 インチ（100×150mm）サーマルプリンタ用 PDF へ完全ローカルで一括トリミング。ラベル枠を自動検出し納品書や余白をカット、横長ラベルを自動回転し、バーコードをベクターのまま鮮明に出力します。',
    specs: [
      {
        label: '100% ベクターバーコード保持',
        value: '画像化せず pdf-lib のベクター切り抜きを使うため 203 DPI サーマル印字でもバーコードが潰れません',
      },
      {
        label: 'ラベル領域の自動検出',
        value: 'インク密度から配送ラベル枠を自動特定し、下部の納品書や余白を分離カット',
      },
      {
        label: '主要サイズ＆プリセット対応',
        value: '4×6 in・100×150 mm・4×4 in・A6 に対応し、上半分・左半分・A4 4面付けやカスタム座標も利用可能',
      },
      {
        label: '顧客住所データの完全保護',
        value: '宛先氏名や住所を含む PDF は一切サーバーへ送信されず、ブラウザ内のみで処理',
      },
    ],
    steps: [
      '配送ラベル PDF を1つまたは複数ドロップ（または 2 ページのサンプルを読み込み）。',
      '「ラベル枠を自動検出」のままにするか、上半分・左上 1/4・カスタム座標を選びます。',
      'バッチキューで各ページの赤枠プレビューを確認し、不要な納品書ページはチェックを外します。',
      '用紙サイズを選んで PDF を書き出し、印刷時は倍率 100%（実際のサイズ）で出力します。',
    ],
    faq: [
      {
        question: 'スクリーンショット切り抜きよりバーコードが綺麗に印刷される理由は？',
        answer: 'ラスタライズせず PDF のベクター図形のままクリッピングして再配置するため、熱転写・感熱プリンタでも線が滲みません。',
      },
      {
        question: '横向きに印刷されたラベルも自動で縦向きになりますか？',
        answer: 'はい。デフォルトで自動 90° 回転が有効なため、横長ラベルを縦型 4×6 ロール紙に最適化して配置します。',
      },
      {
        question: '複数の注文 PDF をまとめて 1 つのファイルに結合できますか？',
        answer: '可能です。複数ファイルをまとめてドロップすれば、選択したラベルだけを 1 本の連続印刷用 PDF として出力します。',
      },
      {
        question: '顧客の住所情報が外部サーバーに送信される心配はありませんか？',
        answer: '完全にローカル処理のため外部通信は発生しません。オフライン状態でも動作します。',
      },
    ],
  },
}

export default guide
