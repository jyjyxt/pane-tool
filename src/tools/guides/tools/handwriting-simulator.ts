import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Browser-local V2 handwriting simulator that turns plain text or Word (.docx) documents into realistic handwritten sheets and multi-page PDFs. Features connected-component stroke perturbation, multi-font mixing, typo cross-outs, procedural & custom papers, multi-region box filling, desk lighting & paper folds, and exact 4-corner perspective warp.',
    specs: [
      {
        label: 'Stroke-Level Connected-Component Perturbation',
        value: 'Splits each glyph into independent strokes via 8-connected labeling and applies seeded micro-offset, rotation, and scale so repeated characters never look identical',
      },
      {
        label: 'Word (.docx) & Multi-Font Mixing',
        value: 'Zero-dependency .docx parser preserves paragraph alignment and first-line indentation; mix built-in, on-demand web fonts, uploaded .ttf/.otf/.woff2, and local system fonts',
      },
      {
        label: 'Paper Templates & Multi-Region Box Flow',
        value: 'Built-in lined, 20-col essay grid, graph, Cornell, dot grid, and custom photo backgrounds with interactive drag-and-resize writing regions',
      },
      {
        label: 'Desk Photo Realism & 4-Corner Homography',
        value: 'Adds paper fiber grain, directional desk lighting, fold creases, sensor noise, and interactive 4-corner projective perspective warp; exports PNG, JPG, ZIP, and multi-page PDF',
      },
    ],
    steps: [
      'Type or paste text, or drop a .docx / .txt file directly onto the page to import paragraphs with preserved alignment and indents.',
      'Choose a quick style preset (Notebook, Exam Essay Grid, Phone Desk Photo, Cornell Notes) or load on-demand handwriting fonts / drop your own .ttf/.otf files.',
      'Fine-tune character & stroke perturbation, typo scratch-out rate, custom paper photo, multi-region boxes, or 4-corner perspective handles directly on the canvas.',
      'Export the current page as PNG/JPG, download all pages as a multi-page PDF or ZIP archive, or relay straight to PaneTool image tools.',
    ],
    faq: [
      {
        question: 'Why does the same character look slightly different every time it appears?',
        answer: 'Unlike basic text-on-image tools that only rotate whole letters, the V2 engine isolates individual connected strokes of each character and perturbs each stroke independently with seeded Gaussian jitter in position, angle, scale, and ink density.',
      },
      {
        question: 'Are my documents, custom fonts, or background photos uploaded anywhere?',
        answer: 'No. .docx parsing, glyph stroke perturbation, paper rendering, homography perspective warping, and PDF/ZIP export all run 100% locally in your browser. External requests only occur if you explicitly click to load an optional Google handwriting font.',
      },
      {
        question: 'How do I write inside specific boxes on a scanned form or photographed notebook?',
        answer: 'Upload your form or notebook photo under the Paper & Boxes tab, switch the preview bar to "Edit Boxes", and drag to draw one or more numbered writing regions (R1, R2, …). Text automatically flows across regions in order.',
      },
      {
        question: 'Can I use my own downloaded Chinese, Japanese, or English handwriting fonts?',
        answer: 'Yes. Drop or upload any .ttf, .otf, or .woff2 font file—or use the System Fonts picker in Chromium browsers—and enable multiple fonts simultaneously to mix styles organically per character.',
      },
    ],
  },
  'zh-CN': {
    summary:
      '纯浏览器本地运行的 V2 高仿真手写体生成器，将普通文本或 Word (.docx) 文档一键生成以假乱真的手写稿图片与多页 PDF。内置笔画级连通域独立扰动、多字体按权重混排、错字涂抹划掉、作文格/信纸/自定义底图多区域框选、台灯光影纸张折痕与交互式四点透视实拍变形。',
    specs: [
      {
        label: '笔画级连通域独立扰动',
        value: '将每个字按 8 连通域拆分为独立笔画，分别施加高斯随机位移、旋转、伸缩与墨色轻重抖动，彻底打破“同一个字完全一样”的机械感',
      },
      {
        label: 'Word (.docx) 导入与多字体混排',
        value: '纯前端零依赖解析 .docx 段落对齐与首行缩进；支持内置字库、按需加载开源手写体、拖入本地 .ttf/.otf/.woff2 以及读取系统字体多款混排',
      },
      {
        label: '纸张底板与多区域框选流转',
        value: '内置横线本、标准作文格、方格纸、康奈尔笔记、点阵本与自定义底纸上传，支持在画布上拖拽多个写入框自动按顺序接续排版',
      },
      {
        label: '手机实拍质感与四点透视变形',
        value: '支持正片叠底融墨、纸张纤维肌理、对折折痕、斜射光影暗角、镜头微噪点与四点射影透视拖拽，一键导出 PNG / JPG / ZIP / 多页 PDF',
      },
    ],
    steps: [
      '输入或粘贴文本，或直接拖入 .docx / .txt 文档自动保留段落对齐与首行缩进。',
      '点击顶部风格预设（课堂笔记、考试作文格、手机实拍感、康奈尔笔记）快速出片，也可在「字体与墨水」按需加载手写字体或上传本地 .ttf/.otf 字体混排。',
      '按需微调字形与笔画扰动、错字涂抹率，或切换画布到「区域框选 / 透视四点拖拽」直接在预览图上调整写入区域与拍摄倾斜角度。',
      '导出单页 PNG/JPG、一键打包全部页面为多页 PDF 或 ZIP，或通过底部工具接力条直接压缩、裁剪、传给手机。',
    ],
    faq: [
      {
        question: '为什么生成的同一汉字每次出现都略有不同？',
        answer: '相比只做整字旋转的普通生成器，本工具的 V2 引擎会在渲染时对每个字做连通域拆分，把偏旁与独立笔画拆开并分别施加微小的位移、旋转、伸缩与墨水浓淡抖动，从而复刻真实手写的自然变化。',
      },
      {
        question: '我的 Word 文档、本地字体和底图会上传服务器吗？',
        answer: '不会。所有 .docx 解析、笔画扰动渲染、透视变换与 PDF/ZIP 打包均在浏览器本地完成；仅当您手动点击加载可选的在线开源手写字体时，才会按需从字体 CDN 拉取所需字符子集。',
      },
      {
        question: '如何把文字精准写到表格或自定义实拍底纸的指定区域里？',
        answer: '在「纸张与框选」标签页上传底纸照片并开启「正片叠底融墨」，再点击画布上方的「区域框选」即可直接拖出多个编号写入框（R1、R2…），正文会自动按框顺序流转填满。',
      },
      {
        question: '如何让生成图更像手机拍出来的真实手写纸？',
        answer: '可直接点击顶部的「手机实拍感」预设，或在「实拍与透视」中适度开启纸张纤维肌理、台灯斜射光影、对折折痕阴影与四点透视倾斜，并配合 1%~2% 的错字涂抹率。',
      },
    ],
  },
  ja: {
    summary:
      'テキストや Word (.docx) 文書をリアルな手書き画像・複数ページ PDF にローカル変換する V2 手書きシミュレーター。連結成分による画（ストローク）単位の独立ゆらぎ、複数フォント混植、書き間違い訂正跡、原稿用紙・複数領域ボックス、照明・折り目・4隅パース変形をすべてブラウザ内で完結します。',
    specs: [
      {
        label: '画（ストローク）単位の独立ゆらぎ',
        value: '文字を8近傍連結成分で個別の画に分解し、位置ズレ・回転・伸縮・筆圧ムラを独立に適用して同一文字の機械的な重複を解消',
      },
      {
        label: 'Word (.docx) 読込 ＆ 複数フォント混植',
        value: '外部送信なしで .docx の段落揃え・字下げを復元。内蔵・オンデマンド Web 手書きフォント・ローカル .ttf/.otf・システムフォントの自由な混植に対応',
      },
      {
        label: '多彩な用紙 ＆ 複数領域ボックス編集',
        value: '横罫ノート、原稿用紙（マス目）、方眼、コーネルノート、カスタム背景紙に加え、キャンバス上で複数の書き込み枠をドラッグ配置可能',
      },
      {
        label: '実写ライティング ＆ 4隅ホモグラフィ変形',
        value: '紙繊維・斜め照明・折り目影・カメラノイズ・4隅射影パース変形をリアルタイム描画し、PNG / JPG / ZIP / 複数ページ PDF で出力',
      },
    ],
    steps: [
      '本文を入力・貼り付けするか、.docx / .txt ファイルをドロップして段落書式ごと読み込みます。',
      'プリセット（きれいノート・原稿用紙・スマホ撮影風など）を選ぶか、手書きフォントを読み込み・アップロードします。',
      '文字・画単位のゆらぎや書き間違い率を調整し、必要に応じてキャンバス上で領域ボックスや4隅パースハンドルをドラッグ調整します。',
      '現在のページを PNG/JPG 保存、全ページを PDF や ZIP で一括書き出し、または他の PaneTool 画像ツールへ直接リレーします。',
    ],
    faq: [
      {
        question: '同じ漢字が並んでも手書きらしく微妙に違って見えるのはなぜですか？',
        answer: '文字全体の回転だけでなく、画（連結成分）ごとに微細な位置ズレ・傾き・サイズ・インク濃度のランダムゆらぎを付与しているため、人間が書いたような自然な揺れが再現されます。',
      },
      {
        question: 'Word ファイルや独自フォント、背景紙の写真はサーバーに送信されますか？',
        answer: 'いいえ。.docx 解析、ストロークゆらぎ描画、パース変形、PDF/ZIP 出力はすべてブラウザ内でローカル完結します。外部通信が発生するのは任意の Web フォントを手動で読み込む場合のみです。',
      },
      {
        question: 'スキャンした用紙や表の決まった枠の中に文字を流し込めますか？',
        answer: '「用紙・領域」タブで背景紙をアップロードし、プレビュー上部の「領域ボックス編集」に切り替えて複数の枠（R1, R2…）をドラッグ配置すると、文章が順番に自動で流し込まれます。',
      },
      {
        question: 'スマホで机の上のノートを撮ったような質感にするには？',
        answer: '「スマホ撮影風」プリセットを選ぶか、「撮影・パース」タブで紙繊維・照明グラデーション・折り目影・4隅パース変形を組み合わせると自然な実写感が出ます。',
      },
    ],
  },
}

export default guide
