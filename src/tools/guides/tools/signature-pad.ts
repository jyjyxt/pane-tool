import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Draw smooth, velocity-sensitive handwritten electronic signatures or generate stylized calligraphy text signatures directly in your browser. Auto-trim empty margins and export crisp transparent PNGs or scalable SVG vectors with zero server uploads.',
    specs: [
      {
        label: 'Velocity & Pressure Ink',
        value: 'Quadratic Bézier curve smoothing with pointer velocity taper and stylus pressure support across mouse, touch, and Apple Pencil',
      },
      {
        label: 'Freehand & Typed Modes',
        value: 'Switch between freehand drawing with undo/redo history and typed calligraphy signatures with adjustable size and slant',
      },
      {
        label: 'Auto-Trim Transparent Export',
        value: 'Automatically crops empty margins and exports transparent, white, or paper-cream PNG, vector SVG, or direct clipboard PNG',
      },
      {
        label: '100% Local Privacy',
        value: 'Your personal signature never leaves your device — rendered entirely on local HTML5 Canvas',
      },
    ],
  },
  'zh-CN': {
    summary:
      '纯本地电子手写签名板，支持鼠标、触控板、手机触屏与手写笔流畅签字，自带速度笔锋与贝塞尔曲线平滑，也提供文字艺术签模式；一键自动裁切四周留白并导出透明背景 PNG、可无限缩放 SVG 或直接复制到剪贴板。',
    specs: [
      {
        label: '自然笔锋与平滑轨迹',
        value: '基于 Pointer Events 压感与书写速度动态调节粗细，二次贝塞尔曲线消除锯齿折角',
      },
      {
        label: '手绘 + 文字艺术签双模式',
        value: '支持多步撤销/重做、5 种常用墨色与自定义取色，也可输入姓名生成倾斜艺术签名',
      },
      {
        label: '智能去白边与多格式导出',
        value: '自动裁切透明边距，一键导出透明底/白底/信纸米白 PNG、矢量 SVG 或复制到剪贴板',
      },
      {
        label: '零上传隐私保障',
        value: '个人签名数据全程留在浏览器本地 Canvas，适合合同签章、电子表单与个人文档落款',
      },
    ],
  },
  ja: {
    summary:
      'マウス・タッチ・スタイラス対応のブラウザ完結手書き電子サイン作成ツール。速度に応じた筆跡の強弱とベジェ補間で滑らかに描画でき、余白の自動トリミング付きで透過 PNG・ベクター SVG を書き出せます。',
    specs: [
      {
        label: '自然な筆致と曲線補間',
        value: 'ポインター速度・筆圧に応じた線幅変化と二次ベジェ補間で滑らかなサインを描画',
      },
      {
        label: '手書き＆テキスト署名',
        value: '取り消し／やり直し対応の手書きモードと、書体・サイズ・傾きを調整できるテキスト署名を搭載',
      },
      {
        label: '自動トリミング＆透過出力',
        value: '周囲の余白を自動で切り抜き、透過 PNG・SVG 保存やクリップボードへの PNG コピーに対応',
      },
      {
        label: '完全ローカル処理',
        value: '署名データは一切サーバー送信されず、契約書やPDFへの電子署名に安心して利用できます',
      },
    ],
  },
}

export default guide
