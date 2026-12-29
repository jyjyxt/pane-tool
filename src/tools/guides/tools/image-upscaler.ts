import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Free online image upscaler and enhancer for JPG, PNG, and WebP. Enlarge low-resolution photos, UI graphics, and pixel art 2×, 3×, or 4× locally with Detail SR, Lanczos-3 CAS, or EPX Scale2x, 100% split-screen inspection, and batch ZIP export with no watermark.',
    specs: [
      {
        label: 'Scale Factors',
        value: '2×, 3×, 4× (capped at 4096 px edge for responsive browser memory)',
      },
      {
        label: 'Engines',
        value: 'Progressive Detail SR (Denoise + Lanczos-3 + CAS), Fast CAS, Pixel-Art EPX / Scale2x',
      },
      {
        label: 'Inspection & Batch',
        value: 'Interactive drag split compare, 100% actual-pixel zoom, Hold-to-Compare & batch ZIP',
      },
      {
        label: 'Privacy',
        value: '100% client-side — photos never leave your browser',
      },
    ],
    steps: [
      'Upload, drag & drop, or paste (⌘V / Ctrl+V) one or multiple low-resolution images.',
      'Choose 2×, 3×, or 4× and switch between Detail SR, Fast CAS, or Pixel EPX in the floating dock.',
      'Drag across the split canvas or toggle 100% zoom to verify crispness, then download PNG, WebP, JPG, or batch ZIP.',
    ],
  },
  'zh-CN': {
    summary:
      '免费在线图片高清放大与清晰化工具，支持单张与多图批量 2× / 3× / 4× 放大。内置保边降噪、渐进 Lanczos-3 + AMD CAS 自适应锐化与像素画 EPX 引擎，提供 100% 细节分屏对比，免登录无水印。',
    specs: [
      {
        label: '放大倍率',
        value: '2× / 3× / 4×（单边上限 4096 px，保障大倍率处理流畅）',
      },
      {
        label: '算法引擎',
        value: '细节超分增强（降噪 + Lanczos-3 + CAS）、高速锐化、像素画 EPX / Scale2x',
      },
      {
        label: '验收与批量',
        value: '拖拽式分屏对比、100% 原像素查看、按住看原图与多图批量打包 ZIP',
      },
      {
        label: '隐私安全',
        value: '100% 本地浏览器计算，图片绝不上传服务器',
      },
    ],
    steps: [
      '选择、拖入或按 ⌘V / Ctrl+V 粘贴单张或多张需要放大变清晰的小图。',
      '在底部悬浮控制条切换 2× / 3× / 4× 倍率与算法引擎，按需微调锐化、降噪和导出格式。',
      '在画布上左右拖动或切到 100% 检查边缘清晰度后，一键下载高清成品或批量 ZIP。',
    ],
  },
  ja: {
    summary:
      '登録不要・透かしなしで使える無料オンライン画像アップスケーラー。低解像度の写真・UI・ドット絵をブラウザ内で 2×〜4× へ鮮明に拡大し、100% 等倍比較や複数画像の一括 ZIP 保存に対応します。',
    specs: [
      {
        label: '拡大倍率',
        value: '2×・3×・4×（最大出力辺 4096 px）',
      },
      {
        label: 'エンジン',
        value: 'ディテール SR（ノイズ除去＋Lanczos-3＋CAS）、高速 CAS、ドット絵 EPX / Scale2x',
      },
      {
        label: '比較・一括',
        value: 'ドラッグ分割比較、100% 等倍ズーム、元画像切替、一括 ZIP 書き出し',
      },
      {
        label: 'プライバシー',
        value: '完全ローカル処理 — 画像が外部送信されることはありません',
      },
    ],
    steps: [
      '拡大したい画像をドロップ、選択、または ⌘V / Ctrl+V で貼り付けます（複数可）。',
      '下部ドックで 2×/3×/4× 倍率とアルゴリズムを選び、必要に応じてシャープ強度と形式を調整します。',
      '分割比較や 100% 表示で輪郭の鮮明さを確認し、高解像度画像または ZIP を保存します。',
    ],
  },
}

export default guide
