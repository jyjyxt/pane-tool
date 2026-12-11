import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Turn code snippets into crisp, share-ready PNG cards entirely in your browser with multi-language syntax highlighting, curated editor themes, gradient or transparent backdrops, line highlighting, and 1x/2x/3x Retina export.',
    specs: [
      {
        label: 'Zero-Upload Canvas Renderer',
        value: 'Renders crisp 1x, 2x, and 3x PNG images locally on HTML5 Canvas with one-click download or direct clipboard copy',
      },
      {
        label: '10 Languages & 6 Editor Themes',
        value: 'Built-in highlighting for TS/JS, Python, JSON, HTML, CSS, Rust, Go, SQL, and Bash across Tokyo Night, Dracula, Nord, One Dark, GitHub Light, and Solarized',
      },
      {
        label: 'Window Chrome & Line Focus',
        value: 'Switch between macOS dots, minimal, sharp terminal, or headerless frames with custom filenames, start line numbers, and highlighted line ranges',
      },
      {
        label: 'Flexible Backdrops & Watermark',
        value: 'Choose gradient, solid, or transparent canvas backgrounds, fine-tune padding and corner radius, and add an optional corner watermark',
      },
    ],
  },
  'zh-CN': {
    summary:
      '纯本地 Carbon 风格代码高清美图生成器。内置多语言语法高亮、六套精选代码配色主题、渐变/透明背景与行号高亮标记，一键导出 1x/2x/3x 视网膜级 PNG 或直接复制图片到剪贴板。',
    specs: [
      {
        label: '纯本地高清 Canvas 渲染',
        value: '支持 1x / 2x / 3x 多倍率无损导出 PNG 及一键复制图片，代码零上传',
      },
      {
        label: '多语言语法与 6 套经典主题',
        value: '支持 TypeScript/JS、Python、JSON、HTML、CSS、Rust、Go、SQL、Bash，内置 Tokyo Night、Dracula、Nord、One Dark、GitHub Light 等配色',
      },
      {
        label: '窗口样式与重点行高亮',
        value: '自由切换 macOS 三色圆点、极简、终端风或无标题栏，支持自定义文件名、起始行号与范围行高亮（如 2,5-8）',
      },
      {
        label: '多变画布与署名水印',
        value: '提供渐变、纯色与透明背景，可自由调节边距、字号、圆角、阴影与角落水印',
      },
    ],
  },
  ja: {
    summary:
      'ソースコードを美しい SNS・記事向け PNG カードに変換するローカル完結型コード画像ジェネレーター。多言語シンタックスハイライト、6種のエディタテーマ、行ハイライト、1x〜3x 高解像度書き出しに対応しています。',
    specs: [
      {
        label: '高解像度 Canvas ローカル書き出し',
        value: '1x / 2x / 3x の Retina PNG ダウンロードおよびクリップボードへの直接コピーに対応',
      },
      {
        label: '10言語＆6つの定番テーマ',
        value: 'TS/JS・Python・JSON・HTML・CSS・Rust・Go・SQL・Bash を Tokyo Night・Dracula・Nord・GitHub Light などで美しく着色',
      },
      {
        label: 'ウィンドウ枠＆行ハイライト',
        value: 'macOS 風ドットやミニマル枠の切替、ファイル名表示、開始行番号、特定行の強調表示（例: 2,5-8）をサポート',
      },
      {
        label: '自在な背景＆透かし設定',
        value: 'グラデーション・単色・透過背景、余白・角丸・影・フォントサイズをリアルタイム調整可能',
      },
    ],
  },
}

export default guide
