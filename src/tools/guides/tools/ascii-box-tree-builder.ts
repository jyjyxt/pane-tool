import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'All-in-one local monospace diagram and documentation builder for READMEs, RFCs, CLI help text, and source-code headers. Generates directory trees, framed comment banners, and formatted ASCII/Unicode tables with accurate CJK full-width and Emoji column-width calculation.',
    specs: [
      {
        label: 'Directory Tree Builder',
        value: 'Parses indented hierarchies or slash-separated paths with inline # comment alignment, auto folder slashes, root node toggle, Emoji icons, and 4 tree styles',
      },
      {
        label: 'Framed Box & Code Comment Banner',
        value: '7 border styles (Single, Double, Rounded, Heavy, ASCII, Dashed, Stars), optional title, padding/min-width controls, and //, #, --, /* */, <!-- --> wrappers',
      },
      {
        label: 'ASCII / Unicode Table Formatter',
        value: 'Converts CSV, TSV, or messy Markdown tables into Unicode, Double, Rounded, MySQL/Postgres, GitHub Markdown, or Compact layouts with per-column alignment',
      },
      {
        label: 'Accurate CJK & Emoji Column Alignment',
        value: 'Computes East Asian full-width and Emoji display widths locally so mixed Chinese, Japanese, Korean, and ASCII borders stay cleanly aligned',
      },
    ],
  },
  'zh-CN': {
    summary:
      '面向 README、技术文档、RFC 与源码头部注释的一站式等宽字符图表生成器。内置目录树、文本边框横幅、ASCII/Unicode 表格三大模式，精准计算中文、日文与 Emoji 全角显示宽度，彻底告别等宽框线错位。',
    specs: [
      {
        label: '目录树生成器',
        value: '同时支持缩进层级与斜杠路径输入，提供行尾 # 注释列对齐、目录自动补 /、根节点显示、Emoji 图标及 4 种树形输出风格',
      },
      {
        label: '文本边框与代码注释横幅',
        value: '内置单线、双线、圆角、粗线、ASCII、虚线、星号 7 种边框，支持标题、对齐、边距与 //、#、--、/* */、<!-- --> 注释一键包裹',
      },
      {
        label: 'ASCII / Unicode 表格对齐',
        value: '自动识别 CSV、TSV 或凌乱 Markdown 表格，支持 Unicode、双线、圆角、MySQL/Postgres、GitHub Markdown 与极简样式及单列对齐覆盖',
      },
      {
        label: 'CJK 全角与 Emoji 宽度精准对齐',
        value: '纯浏览器本地按等宽终端列宽计算中英文与 Emoji 占位，确保混合文本的边框与表格竖线严丝合缝',
      },
    ],
  },
  ja: {
    summary:
      'README・設計ドキュメント・ソースコードヘッダー向けの完全ローカル等幅図表ビルダー。ディレクトリツリー、枠線コメントバナー、ASCII/Unicode テーブルの3モードを備え、日本語・中国語・絵文字の全角幅を正確に計算して罫線ズレを防ぎます。',
    specs: [
      {
        label: 'ディレクトリツリー生成',
        value: 'インデント記法・スラッシュ区切りパスの両対応。行末 # コメント揃え、フォルダ末尾 /、ルート表示、絵文字アイコン、4種類の罫線形式を搭載',
      },
      {
        label: '枠線ボックス＆コードコメントバナー',
        value: '細線・二重線・角丸・太線・ASCII・破線・アスタリスクの7種枠線とタイトル・余白・幅指定、//・#・--・/* */・<!-- --> ラッパーに対応',
      },
      {
        label: 'ASCII / Unicode テーブル整形',
        value: 'CSV・TSV・崩れた Markdown 表を Unicode・二重線・角丸・MySQL/Postgres・GitHub Markdown・コンパクト形式へ変換し列ごとの揃えも指定可能',
      },
      {
        label: '全角 CJK・絵文字カラム幅の正確な計算',
        value: '東アジア全角文字と絵文字の表示幅をブラウザ内で正確に計測し、和英混在でも罫線と列境界を美しく整列します',
      },
    ],
  },
}

export default guide
