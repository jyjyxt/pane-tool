import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Interactive local color wheel and harmony generator inspired by classic color theory workflows. Drag handles directly on an RGB or traditional RYB artist color wheel, tune luminance and harmony spread, test color blindness accessibility, preview palettes on live UI cards, and export CSS, Tailwind v4, JSON, SVG, or PNG palette cards.',
    specs: [
      {
        label: 'Interactive RGB & RYB Color Wheel',
        value: 'Drag primary or harmony handles directly on a smooth HiDPI color wheel and switch between digital RGB and traditional RYB painter color spaces',
      },
      {
        label: '7 Color Theory Harmony Rules',
        value: 'Instantly compute Complementary, Monochromatic, Analogous, Triadic, Tetradic, Split-Complementary, and Square palettes with tunable spread angles',
      },
      {
        label: 'Live UI Context & Accessibility Checks',
        value: 'Inspect HEX, RGB, HSL, OKLCH, CMYK, WCAG contrast ratios, Tints/Shades/Tones scales, Protanopia/Deuteranopia/Tritanopia simulation, and UI preview cards',
      },
      {
        label: 'One-Click Token & Card Export',
        value: 'Copy CSS Custom Properties, Tailwind v4 @theme tokens, JSON, or SVG markup and download high-resolution PNG palette cards 100% offline',
      },
    ],
    steps: [
      'Drag the primary handle on the interactive RGB or RYB color wheel, or enter a starting HEX color.',
      'Choose a harmony rule (Complementary, Analogous, Triadic, Tetradic, Split-Complementary, Square, or Monochromatic) and fine-tune spread angle and luminance.',
      'Check WCAG contrast and color-blindness previews, then copy CSS / Tailwind v4 / JSON tokens or download a PNG palette card.',
    ],
    faq: [
      {
        question: 'What is the difference between the RGB and RYB color wheel modes?',
        answer:
          'The digital RGB wheel reflects additive screen light (where blue pairs with yellow and cyan pairs with red), while the traditional RYB wheel follows artist pigment theory (red-green, blue-orange, yellow-purple) for warm, painterly palettes.',
      },
      {
        question: 'Can I copy HEX, OKLCH, CSS variables, or Tailwind v4 tokens directly?',
        answer:
          'Yes. Every swatch displays HEX, RGB, HSL, OKLCH, and CMYK values, and you can copy ready-to-paste CSS Custom Properties, Tailwind v4 @theme tokens, JSON, SVG, or a high-res PNG card in one click.',
      },
      {
        question: 'How do I check if my color wheel palette is accessible?',
        answer:
          'Open the built-in WCAG contrast readout, live UI preview cards, and Protanopia/Deuteranopia/Tritanopia simulations right beside the wheel before exporting.',
      },
    ],
  },
  'zh-CN': {
    summary:
      '对标专业设计工作流的交互式本地色轮与色彩和谐配色器：在高清色轮上直接拖拽主色或辅色圆点，自由切换数字 RGB 与传统绘画 RYB 色轮，支持互补、单色、邻近、三等分、四色矩形、分裂互补与四方等 7 种配色法则，并内置明度条、色阶扩展、色盲模拟、UI 预览及 CSS/Tailwind/PNG 色卡导出。',
    specs: [
      {
        label: '可拖拽 RGB / RYB 双模型色轮',
        value: '支持鼠标与触屏直接在色轮上拖拽任意圆点实时联动，并可在屏幕 RGB 色轮与传统伊顿 RYB 绘画色轮之间无缝切换',
      },
      {
        label: '7 大经典色彩理论和谐规则',
        value: '内置互补色、单色系、邻近色、三等分、四色矩形、分裂互补与四方等距组合，支持微调夹角展开度与明度/饱和度滑块',
      },
      {
        label: '多格式色值、阶梯与无障碍检验',
        value: '实时输出 HEX、RGB、HSL、OKLCH、CMYK 与 WCAG 对比度，提供 Tints/Shades/Tones 色阶、三类色盲模拟与真实 UI 界面效果预览',
      },
      {
        label: '代码变量与高清色卡离线导出',
        value: '一键复制 CSS 变量、Tailwind v4 @theme、JSON 或 SVG 源码，并可直接本地渲染下载 1200×640 高清 PNG 配色海报卡片',
      },
    ],
    steps: [
      '在高清 RGB 或 RYB 色轮上直接拖动主色圆点，或输入起始 HEX 色值。',
      '切换互补、邻近、三等分、四色矩形、分裂互补等配色法则，并微调展开角度与明度条。',
      '通过 WCAG 对比度、色盲模拟与 UI 预览验收后，一键复制 CSS / Tailwind v4 / JSON 或下载 PNG 色卡。',
    ],
    faq: [
      {
        question: '数字 RGB 色轮和传统绘画 RYB 色轮有什么区别？',
        answer:
          'RGB 色轮基于屏幕色光三原色（如红配青、蓝配黄），适合网页与 UI 配色；RYB 色轮遵循传统颜料色相环（红配绿、蓝配橙、黄配紫），更容易调出自然和谐的视觉搭配。',
      },
      {
        question: '支持直接导出 CSS 变量、Tailwind v4 或色卡图片吗？',
        answer:
          '支持。除实时输出 HEX、RGB、HSL、OKLCH、CMYK 外，可一键复制 CSS 变量、Tailwind v4 @theme、JSON、SVG，或本地下载 1200×640 高清 PNG 色卡。',
      },
      {
        question: '如何在色轮里检查配色是否满足无障碍可读性？',
        answer:
          '工具内置 WCAG 对比度评分、真实 UI 卡片预览以及三类色觉障碍（红/绿/蓝盲）模拟，调色同时即可验证可读性。',
      },
    ],
  },
  ja: {
    summary:
      '色彩理論に基づいて直感的に配色を作れる完全ローカルのインタラクティブ・カラーホイール。高精細ホイール上のハンドルをドラッグして RGB（デジタル）と RYB（伝統絵画）を切り替え、補色・モノクロマチック・類似色・トライアド・テトラードなど7種の調和ルール、色覚シミュレーション、UI プレビュー、PNG/SVG/CSS 書き出しに対応します。',
    specs: [
      {
        label: 'ドラッグ操作対応 RGB / RYB 色相環',
        value: 'メインおよび調和ハンドルをホイール上で直接ドラッグ可能。デジタル RGB 環と伝統絵画 RYB 環をワンクリックで切り替えられます',
      },
      {
        label: '7種類の色彩調和ルール＆角度調整',
        value: '補色・モノクロマチック・類似色・トライアド・テトラード・分裂補色・スクエアを即座に生成し、開き角度や明度バーも自在に調整',
      },
      {
        label: '色空間変換・階調・色覚チェック',
        value: 'HEX・RGB・HSL・OKLCH・CMYK・WCAG コントラスト比、ティント/シェード/トーン展開、1型/2型/3型色覚模擬とライブ UI プレビューを搭載',
      },
      {
        label: 'トークン＆高解像度カード出力',
        value: 'CSS 変数、Tailwind v4 @theme、JSON、SVG コードをコピーでき、1200×640 の PNG パレットカードもブラウザ内で直接生成・保存可能',
      },
    ],
    steps: [
      'RGB または RYB カラーホイール上のハンドルをドラッグするか、基準となる HEX コードを入力します。',
      '補色・類似色・トライアド・テトラードなどの調和ルールと明度・開き角度を調整します。',
      'WCAG コントラストや色覚シミュレーションを確認し、CSS / Tailwind v4 / JSON または PNG カードを書き出します。',
    ],
    faq: [
      {
        question: 'RGB カラーホイールと RYB カラーホイールの違いは何ですか？',
        answer:
          'RGB は画面表示向けの加法混色ホイール、RYB は絵画の絵具理論に基づく伝統的な色相環で、イラストやデザイン向けの自然な補色関係を作りやすいのが特徴です。',
      },
      {
        question: 'CSS 変数や Tailwind v4 形式でそのままコピーできますか？',
        answer:
          'はい。HEX・OKLCH 等の各色値に加え、CSS カスタムプロパティ、Tailwind v4 @theme、JSON、SVG、PNG パレットカードをワンクリックで出力できます。',
      },
    ],
  },
}

export default guide
