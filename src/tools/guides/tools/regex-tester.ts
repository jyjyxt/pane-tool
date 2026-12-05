import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary: "Tests JavaScript regular expressions with live match highlighting, capture group extraction, flags, and replacement previews.",
    specs: [
      {
        label: "Flags",
        value: "g (global), i (case-insensitive), m (multiline), s, u",
      },
      {
        label: "Inspection",
        value: "Inline match highlights & numbered capture groups",
      },
      {
        label: "Replace",
        value: "Live $1/$2 substitution preview",
      },
      {
        label: "Runtime",
        value: "Evaluated locally with instant syntax diagnostics",
      },
    ],
    steps: [
      "Enter a JavaScript regex pattern and toggle flags (g, i, m, s, u).",
      "Paste sample text to verify match spans and captured group values.",
      "Optionally enter a replacement template to preview substituted output.",
    ],
  },
  'zh-CN': {
    summary: "实时测试 JavaScript 正则表达式，支持行内匹配高亮、捕获组列表、常用标志位与替换结果预览。",
    specs: [
      {
        label: "支持标志",
        value: "g（全局）、i（忽略大小写）、m（多行）、s、u",
      },
      {
        label: "结果检查",
        value: "行内高亮定位 + 编号捕获组详情表",
      },
      {
        label: "替换调试",
        value: "实时预览 $1/$2 捕获组替换结果",
      },
      {
        label: "运行方式",
        value: "本地即时求值，语法错误立即提示",
      },
    ],
    steps: [
      "输入正则表达式并勾选所需标志位（g、i、m、s、u）。",
      "粘贴测试文本，核对高亮命中区间与各捕获组提取值。",
      "按需填写替换模板，实时验证替换后的输出文本。",
    ],
  },
  ja: {
    summary: "JavaScript正規表現をマッチハイライト・キャプチャグループ表・フラグ切替・置換プレビュー付きで検証できます。",
    specs: [
      {
        label: "フラグ",
        value: "g（全体）, i（大小無視）, m（複数行）, s, u",
      },
      {
        label: "解析表示",
        value: "インラインマッチ強調と番号付きキャプチャ一覧",
      },
      {
        label: "置換検証",
        value: "$1/$2 参照の置換結果をリアルタイム表示",
      },
      {
        label: "動作",
        value: "入力と同時にローカル評価・構文エラー検知",
      },
    ],
    steps: [
      "正規表現パターンを入力し、必要なフラグ（g, i, m, s, u）を設定します。",
      "対象テキストを貼り付け、ハイライト箇所とキャプチャ結果を確認します。",
      "必要に応じて置換テンプレートを入力して変換結果を検証します。",
    ],
  },
}

export default guide
