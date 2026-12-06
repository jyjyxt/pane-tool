import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  "en": {
    "summary": "Browser-native SVG minifier and developer converter inspired by SVGOMG: cleans Inkscape/Illustrator/Sketch bloat, rounds path coordinates, recolors shapes, and outputs JSX or CSS Data URIs.",
    "specs": [
      {
        "label": "Cleanup Rules",
        "value": "Strip comments, editor metadata/namespaces, empty <g>, minify whitespace"
      },
      {
        "label": "Precision & Color",
        "value": "0–5 decimal rounding plus global Fill/Stroke color override"
      },
      {
        "label": "Code Exports",
        "value": "Minified .svg file, typed React TSX component, CSS background Data URI"
      }
    ],
    "steps": [
      "Upload a .svg file or paste raw SVG code into the editor.",
      "Toggle optimization rules, adjust decimal precision, or override fill/stroke colors.",
      "Copy the minified SVG, React JSX, or CSS Data URI, or download the .min.svg file."
    ]
  },
  "zh-CN": {
    "summary": "类似 SVGOMG 的纯本地 SVG 优化与前端代码工具，自动剥离设计软件冗余属性、按精度压缩路径，并支持一键改色及转 React JSX / CSS Data URI。",
    "specs": [
      {
        "label": "清理规则",
        "value": "移除注释、Inkscape/Illustrator/Sketch 元数据、空分组与多余空白"
      },
      {
        "label": "精度与改色",
        "value": "0–5 位小数精度压缩，支持批量覆盖 Fill 与 Stroke 颜色"
      },
      {
        "label": "前端导出",
        "value": "下载 .min.svg、复制 TypeScript React JSX 组件与 CSS Data URI"
      }
    ],
    "steps": [
      "上传本地 .svg 文件或直接粘贴 SVG 源码。",
      "勾选优化项、调节坐标精度，或启用一键替换填充/描边色。",
      "在下方切换并复制 SVG / React JSX / CSS Data URI，或下载优化文件。"
    ]
  },
  "ja": {
    "summary": "SVGの軽量化・リカラー・React JSX化をブラウザ内で即座に行える開発者向けベクターツールです。",
    "specs": [
      {
        "label": "最適化項目",
        "value": "コメント・エディタ属性・空グループ削除、空白圧縮、小数丸め"
      },
      {
        "label": "カラー変更",
        "value": "Fill / Stroke カラーの一括上書き"
      },
      {
        "label": "出力形式",
        "value": "最適化SVG・React TSXコンポーネント・CSS Data URI"
      }
    ],
    "steps": [
      ".svg ファイルを読み込むかコードを貼り付けます。",
      "最適化オプションや小数桁数、色変更を調整します。",
      "SVG・JSX・Data URI をコピーまたは保存します。"
    ]
  }
}

export default guide
