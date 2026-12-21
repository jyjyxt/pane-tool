import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Deterministic local PDF-to-Markdown, Bounding-Box JSON, and HTML parser built for AI and RAG workflows. Reconstructs multi-column reading order via recursive XY-Cut, detects headings and GFM tables, renders visual Annotated PDF bounding boxes, and blocks hidden prompt-injection text 100% locally in your browser.',
    specs: [
      {
        label: 'XY-Cut Layout & Reading Order',
        value: 'Splits multi-column academic papers and reports vertically before reading so columns never scramble',
      },
      {
        label: 'Annotated PDF & BBox JSON',
        value: 'Overlays color-coded bounding boxes and reading-order numbers on PDF pages and exports [L, B, R, T] coordinates for RAG citations',
      },
      {
        label: 'Hidden Prompt-Injection Defense',
        value: 'Deterministically intercepts white-on-white text, micro fonts (<1.8pt), off-page coordinates, invisible mode-3 text, and suspicious annotations',
      },
      {
        label: 'Local AI Pipeline Relay',
        value: 'Send clean Markdown directly into RAG Chunk Visualizer, AI Privacy Airlock, or LLM Token Counter with zero server uploads',
      },
    ],
    steps: [
      'Drop any PDF (or click Load 2-Column Demo PDF to test XY-Cut reading order and hidden prompt-injection blocking immediately).',
      'Inspect the left Annotated PDF overlay to verify heading, table, list, and paragraph bounding boxes and reading order numbers.',
      'Check the Security Audit tab for any intercepted white-text, micro-font, or off-page hidden instructions.',
      'Copy or download Markdown, Bounding-Box JSON, or HTML — or relay directly to RAG Chunk Visualizer or AI Privacy Airlock.',
    ],
    faq: [
      {
        question: 'Why does naive PDF copy-paste scramble two-column papers and financial reports?',
        answer: 'Simple text dumpers read line-by-line across the full page width, merging left-column and right-column sentences together. Recursive XY-Cut detects clean vertical gutters first so each column is read completely top-to-bottom before moving to the next column.',
      },
      {
        question: 'How does deterministic hidden prompt-injection filtering work?',
        answer: 'Instead of asking an LLM to guess if text is malicious, the parser inspects PDF geometry and graphics operators directly: stripping white-on-white ink, micro fonts under 1.8pt, coordinates outside the visible page MediaBox, and invisible render-mode-3 layers before outputting Markdown.',
      },
      {
        question: 'What are PDF Bounding Box [L, B, R, T] coordinates used for in RAG?',
        answer: 'Every extracted heading, paragraph, list, and table in the JSON output includes its exact page number and PDF-point bounding box [left, bottom, right, top], enabling RAG apps to highlight the exact source citation on the original PDF.',
      },
      {
        question: 'What if my PDF is a scanned image with no selectable text?',
        answer: 'Rule-based layout parsing is near-instant on digital PDFs with an embedded text layer. If a page has almost no text characters, the tool automatically flags it as scanned and links you straight to PaneTool local Image OCR.',
      },
    ],
  },
  'zh-CN': {
    summary:
      '面向 AI 与 RAG 工作流的纯本地确定性 PDF 转 Markdown / 坐标 JSON / HTML 解析器。采用递归 XY-Cut 还原多栏阅读顺序，自动识别标题层级与 Markdown 表格，支持 Annotated PDF 彩色结构框预览，并默认拦截隐藏白字/微字号/页面外提示词注入。',
    specs: [
      {
        label: 'XY-Cut 多栏阅读顺序还原',
        value: '自动识别双栏论文、财报与简报的纵向栏沟，先完整读完左栏再读右栏，避免跨栏串行',
      },
      {
        label: 'Annotated PDF 可视化与坐标 JSON',
        value: '在原 PDF 页面叠加彩色结构框与阅读顺序编号，并导出精确 [左, 下, 右, 上] 坐标供 RAG 引用溯源',
      },
      {
        label: '隐藏提示词注入确定性拦截',
        value: '基于几何与渲染规则拦截白底白字、极小字号（<1.8pt）、画布外越界文本及隐形文字层，防范间接提示词注入',
      },
      {
        label: '本地 AI 流水线一键接力',
        value: '零服务器上传，结果可直接接力送入 RAG 切片可视化、AI 隐私气闸舱或 LLM Token 计数',
      },
    ],
    steps: [
      '拖入本地 PDF 文件（或点击「加载双栏示例 PDF」直接体验 XY-Cut 分栏与隐藏提示词注入拦截）。',
      '在左侧 Annotated PDF 视图中核对标题、表格、列表、段落的彩色结构框与阅读顺序编号。',
      '切换到「安全审计」标签页查看所有被拦截的白字、微字号或页面外隐藏指令。',
      '复制或下载 Markdown / 坐标 JSON / HTML，或一键接力到 RAG 切片可视化与 AI 隐私气闸。',
    ],
    faq: [
      {
        question: '为什么普通复制粘贴或简单解析双栏 PDF 会串行乱序？',
        answer: '传统文本提取器只按整页水平扫描行拼接，会把左栏和右栏同一行的句子硬拼在一起。本工具先用递归 XY-Cut 找到干净的纵向空白栏沟，逐栏从上到下还原正确阅读顺序。',
      },
      {
        question: '隐藏提示词注入（Indirect Prompt Injection）是怎么检测和拦截的？',
        answer: '不同于容易被绕过的语义猜测，本工具直接分析 PDF 几何坐标与渲染操作符：自动拦截白底白字、小于 1.8pt 的微缩字、坐标在可见页面 MediaBox 之外的文本以及 Mode 3 隐形文字层。',
      },
      {
        question: 'JSON 输出里的 Bounding Box 坐标 [L, B, R, T] 有什么用？',
        answer: '每个提取出的标题、段落、表格都附带页码与 PDF 点坐标，RAG 系统在展示 AI 回答引用时可以直接定位并高亮原 PDF 的对应位置。',
      },
      {
        question: '如果上传的是纯图片扫描版 PDF 怎么办？',
        answer: '规则引擎针对含内嵌文字层的电子版 PDF 毫秒级出结果；当检测到某页几乎没有可提取文字时，界面会自动标出扫描页并引导使用本地图片 OCR 工具提取。',
      },
    ],
  },
  ja: {
    summary:
      'AI・RAG ワークフロー向けの完全ローカル・決定論的 PDF → Markdown / 座標 JSON / HTML パーサー。再帰 XY-Cut で多段組の読み順を復元し、見出し・Markdown テーブル抽出、Annotated PDF の構造枠可視化、隠しプロンプトインジェクション防御をブラウザ内完結で実行します。',
    specs: [
      {
        label: 'XY-Cut 多段組読み順復元',
        value: '論文やレポートの縦ガターを検出して左段から順に読み取り、段跨ぎの文章崩壊を防止',
      },
      {
        label: 'Annotated PDF ＆ 座標 JSON',
        value: '原紙上に色分け Bounding Box と読み順番号を重ねて確認し、RAG 引用用の [L, B, R, T] 座標を出力',
      },
      {
        label: '隠しプロンプト注入防御',
        value: '白文字・極小フォント（<1.8pt）・ページ外座標・不可視 Mode 3 テキストを決定論的に自動遮断',
      },
      {
        label: 'ローカル AI パイプライン連携',
        value: '外部送信ゼロのまま RAG チャンク可視化・AI エアロック・LLM トークン計測へワンクリック連携',
      },
    ],
    steps: [
      'PDF をドロップするか「2段組デモ PDF を読込」をクリックして XY-Cut と隠し文字検知を試します。',
      '左側の Annotated PDF ビューで見出し・表・リスト・段落の構造枠と読み順番号を確認します。',
      '「セキュリティ監査」タブで遮断された白文字・極小文字・ページ外テキストを確認します。',
      'Markdown / 座標 JSON / HTML を保存するか、RAG チャンク可視化・AI エアロックへ直接引き継ぎます。',
    ],
    faq: [
      {
        question: '通常の PDF コピーや単純抽出で2段組の文章が混ざるのはなぜですか？',
        answer: 'ページ全幅を横方向に走査するため左右の段が連結されてしまうからです。XY-Cut により縦方向の空白溝を先に分割することで、左段を最後まで読んでから右段へ進む自然な読み順を復元します。',
      },
      {
        question: '隠しプロンプトインジェクションはどのように防御されますか？',
        answer: 'AI 判定に頼らず PDF の描画命令と座標を直接検証し、白文字・1.8pt 未満の極小文字・MediaBox 外のテキスト・不可視レンダリング層を出力前に自動除去します。',
      },
      {
        question: 'JSON の Bounding Box 座標 [L, B, R, T] は何に使いますか？',
        answer: '抽出された各要素のページ番号と PDF ポイント座標を保持しているため、RAG アプリで回答の出典箇所を元 PDF 上で正確にハイライトできます。',
      },
      {
        question: '文字レイヤーのないスキャン PDF はどうなりますか？',
        answer: 'ルールエンジンはテキスト埋め込み PDF を高速処理します。文字がほぼ抽出できないスキャンページは自動検知し、ローカル画像 OCR ツールへ案内します。',
      },
    ],
  },
}

export default guide
