import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Turn any clean digital PDF into a realistic printed-and-scanned PDF 100% locally in your browser. Adds natural per-page tilt, flatbed lid shadows, paper warmth, sensor grain, and optical softness while flattening all pages into unselectable scanned images with zero server uploads.',
    specs: [
      {
        label: '4 Realistic Scanner Presets',
        value: 'Office Copier (B&W), Color Flatbed (preserves blue ink signatures), High-Contrast Fax, and Desk Camera Scan',
      },
      {
        label: 'Per-Page Random Micro-Tilt & Dust',
        value: 'Deterministic seed applies distinct subtle rotation, placement shift, and glass dust specks on every page',
      },
      {
        label: 'Full Raster Flattening',
        value: 'Converts every PDF page into clean JPEG-backed pages via pdf-lib so forms, annotations, and editable text layers are flattened',
      },
      {
        label: '100% Private Local Processing',
        value: 'Signed contracts, leases, tax forms, and IDs never leave your device — works completely offline',
      },
    ],
    steps: [
      'Drop any digital PDF (or click Load Sample Signed Contract PDF to preview the effect immediately).',
      'Pick a scanner preset such as Office Copier (B&W) or Color Flatbed Scanner to keep blue ink signatures intact.',
      'Drag the split Before/After slider and fine-tune tilt, noise, contrast, edge shadow, or paper fold crease.',
      'Click Generate & Download Scanned PDF to export a flattened, authentic-looking scanned document.',
    ],
    faq: [
      {
        question: 'Why do banks, landlords, or institutions ask for scanned copies of digital forms?',
        answer: 'Legacy workflows often expect flat, non-editable PDFs that look physically signed and scanned. This tool lets you sign digitally first and produce a realistic flattened scan without wasting paper or hunting for a printer.',
      },
      {
        question: 'Can anyone select or edit the original text in the exported scanned PDF?',
        answer: 'No. Every page is rendered to a raster canvas, processed with realistic scanner optics, and rebuilt as a clean image-backed PDF, stripping editable form fields and selectable text layers.',
      },
      {
        question: 'How do I keep my blue pen signature or red stamp visible?',
        answer: 'Switch Color Space to Full Color (or choose the Color Flatbed Scanner preset). Grayscale and High-Contrast Fax modes convert all ink to black-and-white tones.',
      },
      {
        question: 'Are my signed contracts or private documents uploaded anywhere?',
        answer: 'Never. Rendering via PDF.js, scanner filtering on HTML5 Canvas, and PDF assembly via pdf-lib all run strictly inside your browser memory.',
      },
    ],
  },
  'zh-CN': {
    summary:
      '纯浏览器本地将电子版 PDF 一键做旧成逼真的“打印扫描件”。支持每页独立微倾斜、平板扫描仪边缘阴影、纸张发黄、传感器噪点与折痕，同时将页面彻底扁平化为不可选中文字的真实扫描版 PDF，零文件上传。',
    specs: [
      {
        label: '4 种真实扫描仪预设',
        value: '办公室黑白复印机、彩色平板扫描仪（保留蓝笔签名/红印章）、高对比传真件、手机桌面拍扫描感',
      },
      {
        label: '逐页自然随机细节',
        value: '基于随机种子为每一页生成略微不同的偏转角、位移、玻璃微尘与折痕，杜绝多页机械重复',
      },
      {
        label: '彻底扁平化防篡改',
        value: '通过 pdf-lib 重建纯图像型扫描 PDF，原生抹除可编辑表单字段与可选中文本层',
      },
      {
        label: '100% 本地离线零上传',
        value: '合同、租约、盖章声明与敏感表单全程停留在浏览器内存，断网也可正常导出',
      },
    ],
    steps: [
      '拖入任意电子 PDF 文件（或点击「加载已签字合同示例 PDF」立即体验）。',
      '选择「办公室黑白复印机」或「彩色平板扫描仪」预设（需要保留蓝笔签字或红章时选彩色）。',
      '拖动左右分屏对比滑块，按需微调微倾斜、噪点、边缘阴影、对比度与折痕强度。',
      '点击「生成并下载扫描版 PDF」，直接得到扁平化后的实体扫描质感文档。',
    ],
    faq: [
      {
        question: '什么时候需要把电子 PDF 做旧成实体扫描件？',
        answer: '银行、房东、学校或传统机构常要求“打印出来签字再扫描回传”。配合 PaneTool 的 PDF 电子签名（A-48）先签好名，再用本工具一键做旧，无需打印机即可满足归档要求。',
      },
      {
        question: '导出的扫描版 PDF 还能选中复制文字或修改表单吗？',
        answer: '不能。所有页面都会在本地栅格化并重建为图像型 PDF，交互表单、电子签名图层和可选中文本都会被彻底扁平化固化。',
      },
      {
        question: '如何保留蓝色手写签名或红色印章？',
        answer: '选择「彩色平板扫描仪」预设，或将色彩模式切换为「彩色（保留蓝印章/手写签名）」即可保留真实色彩同时附带扫描质感。',
      },
      {
        question: '上传合同文件安全吗？会传到服务器吗？',
        answer: '完全不会上传。PDF 渲染、Canvas 扫描光学做旧与 PDF 重建全部在本地浏览器内完成，你可以随时打开 F12 Network 验证零上传。',
      },
    ],
  },
  ja: {
    summary:
      'デジタル PDF をブラウザ内完結でリアルな「印刷・スキャン済み PDF」へ変換します。ページごとの微妙な傾き、スキャナ蓋の影、紙の質感、ノイズ、折り目を再現し、編集不可のフラット化スキャン PDF を外部送信ゼロで生成します。',
    specs: [
      {
        label: '4 種類のスキャナプリセット',
        value: 'オフィス白黒コピー、カラースキャナ（青ペン・朱肉保持）、高コントラスト FAX、スマホ撮影スキャン',
      },
      {
        label: 'ページ別ランダム微傾斜＆ノイズ',
        value: '複数ページでも 1 ページずつ微妙に異なる傾き・ズレ・微細ダストを自然付与',
      },
      {
        label: '完全ラスタライズ・フラット化',
        value: 'フォームや署名レイヤーを画像として焼き込み、テキスト選択不可のスキャン PDF を再構築',
      },
      {
        label: '完全ローカル・オフライン動作',
        value: '契約書や申込書はサーバーへ一切送信されず、オフライン環境でも安全に変換可能',
      },
    ],
    steps: [
      'PDF をドロップするか「署名済み契約書サンプルを読み込む」で即座に試します。',
      '用途に合うプリセットを選択します（印鑑や青ペン署名を維持する場合はカラーを選択）。',
      'ビフォー・アフター分割スライダーで確認しながら傾き・ノイズ・影・折り目を微調整します。',
      '「スキャン風 PDF を生成・ダウンロード」をクリックして保存します。',
    ],
    faq: [
      {
        question: 'デジタル PDF をスキャン風にするメリットは何ですか？',
        answer: '印刷→押印→再スキャンを求める手続きを、プリンタや紙を使わずにデジタル署名＋スキャン風フラット化で完結できます。',
      },
      {
        question: '変換後の PDF からテキストをコピーできますか？',
        answer: 'いいえ。すべてのページを画像として再構築するため、フォーム欄やテキスト層は完全にフラット化されます。',
      },
      {
        question: '赤い印鑑や青い手書き署名の色は残せますか？',
        answer: 'はい。「カラースキャナ」プリセットまたはカラーモード「カラー」を選ぶと色を保ったままスキャン質感を付与できます。',
      },
      {
        question: '機密契約書がサーバーに送信されることはありませんか？',
        answer: '一切送信されません。PDF.js と Canvas、pdf-lib による処理はすべてお使いのブラウザ内で完結します。',
      },
    ],
  },
}

export default guide
