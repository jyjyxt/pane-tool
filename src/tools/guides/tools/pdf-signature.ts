import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Sign and stamp PDF documents 100% locally in your browser. Draw velocity-sensitive ink signatures, design typed signatures or official circular/rectangular red seals, knock out white paper backgrounds from scanned stamp images, place and resize marks interactively across multiple pages, and export signed PDFs or standalone transparent PNGs with zero server uploads.',
    specs: [
      {
        label: '3 Signature & Electronic Seal Modes',
        value: 'Draw velocity-sensitive Pointer Events signatures with 4 ink colors and undo, type Script/Serif/Mono or official circular & rectangular red seals, or upload PNG/JPG/WebP scans with auto white-background knockout',
      },
      {
        label: 'Interactive Multi-Page Placement Canvas',
        value: 'Preview every page via PDF.js, click tray items or one-click YYYY-MM-DD date stamps to place marks, drag to reposition, resize from the corner handle, and fine-tune rotation, opacity, or duplicate to all pages',
      },
      {
        label: 'Instant 2-Page Sample Agreement PDF',
        value: 'Generate a realistic 2-page service agreement with a dedicated Page 2 execution and seal block via pdf-lib to test signing workflows without uploading any file',
      },
      {
        label: 'Exact Local PDF & PNG Export',
        value: 'Embeds deduplicated transparent PNGs via pdf-lib with accurate Y-axis and rotation coordinate math into <original>-signed.pdf, plus one-click standalone PNG export for any created signature or seal',
      },
    ],
  },
  'zh-CN': {
    summary:
      '纯浏览器本地 PDF 电子签名与印章盖章工具。支持压感手写签字板、文字签名与圆形/方形电子红章制作、扫描图片白底一键抠除转透明 PNG，并可在 PDF.js 多页实时画布上拖拽定位、手柄缩放、旋转与批量复制到全页，本地合成已签名 PDF，合同文件零上传。',
    specs: [
      {
        label: '三种签名与电子公章制作方式',
        value: '提供速度感压手写签字板（4 种墨色与撤销）、手写体/衬线体/等宽体与圆形五角星红章/方形业务章生成器，以及支持白底自动抠透明的扫描印章上传',
      },
      {
        label: '多页交互拖拽定位与一键日期章',
        value: '通过 PDF.js 逐页翻阅预览，点击托盘印章或一键插入 YYYY-MM-DD 日期章，支持直接拖拽移动、角点手柄缩放、旋转/透明度微调与一键复制到全部页面',
      },
      {
        label: '内置 2 页示例合同 PDF 一键体验',
        value: '使用 pdf-lib 实时生成含第 2 页双栏签字盖章区的 2 页服务协议样本，无需上传私有合同即可立刻测试完整盖章流程',
      },
      {
        label: '精准坐标本地导出 PDF 与透明 PNG',
        value: '基于 pdf-lib 按页面坐标系与旋转角度精准嵌入去重后的透明 PNG，本地下载 <原文件名>-signed.pdf，同时支持单独导出任意手写签名或电子章透明 PNG',
      },
    ],
  },
  ja: {
    summary:
      'ブラウザ完結のローカル PDF 署名＆電子印鑑ツールです。速度感応の手書きサイン、筆記体・明朝・丸型/角型の電子朱肉スタンプ生成、スキャン画像の白背景透過に対応し、複数ページ上でドラッグ配置・リサイズ・回転を行って署名済み PDF または透過 PNG をサーバー送信ゼロで出力できます。',
    specs: [
      {
        label: '3つの署名・電子印鑑作成モード',
        value: '4色インク＆アンドゥ対応の速度感応手書きパッド、筆記体/セリフ/等幅および丸印・角印スタンプ生成、白背景の自動透過しきい値付き画像アップロードに対応',
      },
      {
        label: '複数ページ対話キャンバス＆日付印',
        value: 'PDF.js で各ページを表示し、トレイの印影や YYYY-MM-DD 日付印をワンクリック配置。ドラッグ移動・角ハンドル拡大縮小・回転・不透明度調整・全ページ複製が可能',
      },
      {
        label: '2頁サンプル契約書 PDF を即時生成',
        value: '2ページ目に署名・押印欄を備えたサンプル契約書を pdf-lib で即座に生成し、手元の文書をアップロードせずに押印フローを試せます',
      },
      {
        label: '高精度ローカル PDF ＆透過 PNG 書き出し',
        value: 'pdf-lib による正確な Y 軸反転・回転座標計算で <元ファイル名>-signed.pdf をローカル出力。作成した署名や電子印鑑単体の透過 PNG 保存にも対応',
      },
    ],
  },
}

export default guide
