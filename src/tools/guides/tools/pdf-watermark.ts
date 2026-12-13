import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Stamp text or PNG logo watermarks onto PDF pages 100% locally in your browser — supports full Unicode & CJK characters, anti-leak diagonal tiling, center or 4-corner placement, custom opacity/rotation/page ranges, and live Page 1 preview.',
    specs: [
      {
        label: 'Full Unicode & CJK Text Stamps',
        value: 'Renders high-DPI transparent PNG overlays via canvas and embeds them cleanly via pdf-lib so Chinese, Japanese, and symbols render crisply',
      },
      {
        label: 'Tiled, Center & 4-Corner Layouts',
        value: 'Choose diagonal anti-leak tiling, single centered stamp, or 4-corner marks with adjustable angle, scale, opacity, and spacing',
      },
      {
        label: 'Custom Logo Upload & Page Range',
        value: 'Upload transparent PNG/WebP brand logos and target all pages or expressions like 1-2, odd, or even',
      },
      {
        label: 'Live WYSIWYG Preview & Zero Uploads',
        value: 'Preview watermarks directly on Page 1 rendered by PDF.js before exporting — contracts stay strictly on your device',
      },
    ],
  },
  'zh-CN': {
    summary:
      '纯浏览器本地 PDF 水印添加工具：完美支持中文、日文与透明 PNG Logo 印章，提供全页斜向防盗平铺、居中单水印、四角印记 3 种排布，支持自定义透明度、旋转角度、页码范围与首页实时预览，零文件上传。',
    specs: [
      {
        label: '原生完美支持中文字体与符号',
        value: '通过高 DPI 透明画布生成水印层并经 pdf-lib 嵌入，彻底解决传统 PDF 工具中文乱码或缺失问题',
      },
      {
        label: '防盗平铺 / 居中 / 四角三种排布',
        value: '自由调节平铺密度、旋转角度（-60°~+60°）、字号缩放、颜色与透明度',
      },
      {
        label: '自定义 PNG 印章与页码范围',
        value: '支持上传企业 Logo 或透明印章图片，可指定全部页面或 1-2、odd、even 等范围批量盖章',
      },
      {
        label: '首页所见即所得预览与零上传隐私',
        value: '使用 PDF.js 实时渲染首页叠加效果，合同与敏感资料全程在本地内存处理',
      },
    ],
  },
  ja: {
    summary:
      'ブラウザ内だけで PDF に日本語テキストまたは透過 PNG ロゴ透かしを追加。斜めタイリング・中央・四隅の3配置、不透明度・角度・対象ページ範囲指定と1ページ目リアルタイムプレビューに対応します。',
    specs: [
      {
        label: '日本語・Unicode テキストに完全対応',
        value: '高解像度透過 PNG オーバーレイを pdf-lib で埋め込むため、日本語や記号も美しく印字',
      },
      {
        label: 'タイリング・中央・四隅レイアウト',
        value: '不正転載防止の全面斜めタイル配置から中央1点・四隅スタンプまで自由に調整可能',
      },
      {
        label: 'PNG ロゴ対応＆ページ範囲指定',
        value: '社印・ロゴ画像を読み込み、全ページまたは 1-2, odd, even など指定ページへ一括適用',
      },
      {
        label: 'WYSIWYG プレビュー＆外部送信ゼロ',
        value: 'PDF.js による1ページ目ライブプレビューで確認後、ローカル完結で即時ダウンロード',
      },
    ],
  },
}

export default guide
