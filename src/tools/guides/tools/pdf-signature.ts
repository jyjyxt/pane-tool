import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Complete printerless PDF contract signing workflow 100% locally in your browser: draw or type signatures and red seals, drag and resize across multiple pages, and export either a Standard Signed PDF, a Portal-Ready Flattened PDF (200 DPI static burn-in), or a 1-Click "Sign & Look Scanned" PDF—or relay straight into PDF Look Scanned for fine-tuning.',
    specs: [
      {
        label: '3 Signature & Electronic Seal Modes',
        value:
          'Velocity-sensitive handwritten draw pad, Script/Serif/Mono typed marks or official circular/rectangular red seals, and PNG/JPG/WebP stamp upload with auto white-background knockout',
      },
      {
        label: 'Interactive Multi-Page Placement Canvas',
        value:
          'Preview every page via PDF.js, place signatures or YYYY-MM-DD date stamps, drag, resize, rotate, adjust opacity, or duplicate across all pages',
      },
      {
        label: 'Printerless Contract Workflow (Flatten & Scan)',
        value:
          'One-click Portal-Ready Flattened PDF (burns signatures & form layers into read-only pages) or 1-click Color/B&W Look Scanned PDF—plus seamless relay to PDF Look Scanned and PDF Metadata Cleaner',
      },
      {
        label: '100% Local Zero-Upload Privacy',
        value:
          'Contracts, NDAs, and tax documents never leave your browser; works offline after page load',
      },
    ],
    steps: [
      'Drop your contract PDF (or generate the built-in 2-page sample agreement) and create or upload your signature, date stamp, or official seal.',
      'Click any item in your tray to place it on the page, then drag, resize, rotate, or duplicate to all pages.',
      'Choose Standard Signed PDF, Portal-Ready Flattened PDF (so banks/gov portals never drop signatures), or 1-Click Sign & Look Scanned—or send to PDF Look Scanned to fine-tune tilt, paper grain, and shadows.',
    ],
    faq: [
      {
        question: 'How do I "print, sign, and scan back" a PDF without owning a printer?',
        answer:
          'Draw your signature in blue or black ink, place it with a date stamp on your PDF, and click "1-Click Sign & Color Scan" (or relay directly to PDF Look Scanned). Your signed PDF is rendered with subtle tilt, paper texture, and flatbed shadow into a fully flattened scanned PDF locally.',
      },
      {
        question: 'Why does a government or bank portal say my signed PDF is invalid or blank?',
        answer:
          'Many legacy portals fail to render floating PDF annotation/signature layers or reject interactive form fields. Use "Export Portal-Ready Flattened PDF" to permanently burn every page and signature into static 200 DPI read-only pages.',
      },
    ],
  },
  'zh-CN': {
    summary:
      '一站式「免打印机签合同」纯本地 PDF 签名与印章工作台：支持压感手写签字、电子红章制作、扫描件去白底与多页拖拽盖章，并内置三大导出模式——标准矢量签名版、防政务/银行拒收的「扁平化只读 PDF」，以及一键「签字 + 仿真打印扫描版」，还可无缝接力至「PDF 扫描做旧」精调。',
    specs: [
      {
        label: '三种签名与电子公章制作方式',
        value:
          '压感手写签字板（4 色墨水与撤销）、手写/衬线/等宽体与圆形五角星红章/方形业务章生成器，以及扫描印章一键去白底转透明 PNG',
      },
      {
        label: '多页交互拖拽定位与一键日期章',
        value:
          '基于 PDF.js 逐页翻阅，一键插入 YYYY-MM-DD 日期章，支持拖拽移动、角点缩放、旋转/透明度微调与批量复制到全页',
      },
      {
        label: '免打印机签合同 Workflow（扁平化 + 仿真扫描）',
        value:
          '一键导出 200 DPI 扁平化只读 PDF（防银行/税务/房东门户不显示签名或拒收），或一键直出彩色/黑白仿真扫描版 PDF，亦可一键送入「PDF 扫描做旧」与「元数据清理」',
      },
      {
        label: '100% 浏览器本地零上传',
        value: '合同、租约与财务文件全程保留在本地内存，绝不经过第三方服务器',
      },
    ],
    steps: [
      '拖入合同 PDF（或一键生成 2 页示例合同），绘制手写签名、制作红章或上传白底图章。',
      '点击托盘素材或「一键插入日期章」放置到对应页面，拖拽对齐并调整大小、角度与不透明度。',
      '按对方要求直接选择「导出已签名 PDF」、「导出扁平化只读 PDF」或「一键签字 + 彩色/黑白扫描版」，也可一键接力至「PDF 扫描做旧」精调倾角与噪点。',
    ],
    faq: [
      {
        question: '对方要求“打印出来签字盖章再扫描回传”，没有打印机怎么办？',
        answer:
          '用蓝墨或黑墨手写签字并盖好日期章后，直接点击「一键签字 + 彩色扫描版」（或点击送入「PDF 扫描做旧」精调参数），工具会在本地彻底扁平化页面并模拟真实纸张微倾角、扫描纹理与盖板阴影。',
      },
      {
        question: '为什么有些政务、报税或银行网站上传签名 PDF 后看不到签名或报错？',
        answer:
          '许多老旧门户系统不支持未扁平化的 PDF 批注/图层或交互式表单字段。点击「导出扁平化只读 PDF」可将文字、表单与签名彻底烧录为静态 200 DPI 页面，彻底避免拒收。',
      },
    ],
  },
  ja: {
    summary:
      'プリンタ不要で契約書署名が完結する完全ローカル PDF 署名＆電子印鑑ワークフロー。手書きサイン・丸印/角印スタンプを複数ページに配置し、通常の署名済み PDF に加え、提出用の「完全フラット化 PDF」やワンクリック「署名＋スキャン風仕上げ」をブラウザ内だけで書き出せます。',
    specs: [
      {
        label: '3つの署名・電子印鑑作成モード',
        value:
          '速度感応手書きパッド、筆記体/明朝/丸印・角印スタンプ生成、スキャン画像の白背景自動透過アップロードに対応',
      },
      {
        label: '複数ページ対話キャンバス＆日付印',
        value:
          'PDF.js で各ページを確認しながら、YYYY-MM-DD 日付印や印影をドラッグ配置・拡大縮小・回転・全ページ複製が可能',
      },
      {
        label: 'プリンタ不要の契約署名ワークフロー',
        value:
          '役所・銀行提出向けの 200 DPI フラット化 PDF 書き出し、ワンクリックのカラー/白黒スキャン風書き出し、さらに「PDF スキャン風加工」「メタデータ削除」へのワンクリック連携を搭載',
      },
      {
        label: '100% ローカル処理・送信ゼロ',
        value: '機密契約書や請求書をサーバーへ一切アップロードせずブラウザ内のみで処理します',
      },
    ],
    steps: [
      '契約書 PDF をドロップ（またはサンプル契約書を生成）し、手書きサインや電子印鑑を作成します。',
      'トレイの印影や日付印をクリックして配置し、ドラッグで位置・サイズ・角度を調整します。',
      '用途に応じて「署名済み PDF」「提出用フラット化 PDF」「ワンクリック署名＋スキャン風」を選ぶか、スキャン風加工ツールへ引き継いで微調整します。',
    ],
  },
}

export default guide
