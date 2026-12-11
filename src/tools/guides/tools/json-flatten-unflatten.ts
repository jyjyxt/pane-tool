import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Flatten deeply nested JSON into dot/underscore/slash key paths—or unflatten flat i18n dictionaries back into nested objects and arrays—with array path modes, key filtering, alphabetical sorting, and JSON, .env, CSV, or TypeScript key-union export.',
    specs: [
      {
        label: 'Bidirectional Flatten & Unflatten',
        value: 'Converts nested JSON into flat key-value maps and accurately reconstructs nested objects and arrays in reverse',
      },
      {
        label: 'Custom Delimiters & Array Modes',
        value: 'Choose `.`, `_`, `/`, `:` or any custom delimiter, and switch arrays between `a.0.b`, `a[0].b`, or intact array preservation',
      },
      {
        label: 'i18n Key Filtering & Sorting',
        value: 'Filter keys by prefix/substring, limit expansion depth, and sort keys alphabetically for clean localization diffs',
      },
      {
        label: 'Multi-Format Export',
        value: 'Export flattened keys directly as JSON, `.env` `UPPER_SNAKE` variables, CSV (`key,value`), or a TypeScript key union type',
      },
    ],
  },
  'zh-CN': {
    summary:
      '将深层嵌套 JSON 按点号/下划线/斜杠路径一键扁平化，或将平铺多语言 i18n 词条 JSON 反向还原为嵌套对象与数组。支持数组路径风格切换、深度限制、前缀筛选、按键排序及 JSON/.env/CSV/TypeScript 键名类型导出。',
    specs: [
      {
        label: '双向扁平化与嵌套还原',
        value: '支持嵌套 JSON 展平为单层键值对，以及从点号/方括号路径无损重建原始对象与数组结构',
      },
      {
        label: '自定义分隔符与数组策略',
        value: '自由切换 `.` / `_` / `/` / `:` 分隔符，数组可选下标路径 `a.0.b`、方括号 `a[0].b` 或保持原数组',
      },
      {
        label: 'i18n 词条筛选与排序',
        value: '支持按子串过滤键名、限制最大展开深度及 A–Z 字母排序，大幅提升多语言词条核对效率',
      },
      {
        label: '多格式一键导出',
        value: '展平结果可直接输出标准 JSON、`.env` 环境变量、`key,value` CSV 表格或 TypeScript 键名联合类型',
      },
    ],
  },
  ja: {
    summary:
      '深くネストされた JSON をドット・アンダースコア・スラッシュ区切りのフラット形式へ展開、またはフラットな i18n 辞書から元のネスト構造へ復元します。配列展開モード、キー絞り込み、JSON / .env / CSV / TS 型出力に対応。',
    specs: [
      {
        label: '双方向フラット化＆ネスト復元',
        value: 'ネスト JSON の平坦化と、ドット／ブラケット記法キーからのオブジェクト・配列再構築を双方向サポート',
      },
      {
        label: '区切り文字＆配列展開モード',
        value: '`.` / `_` / `/` / `:` や任意区切り文字に加え、配列を `a.0.b`・`a[0].b`・配列維持から選択可能',
      },
      {
        label: 'i18n キー検索・階層制限・ソート',
        value: '部分一致フィルタ、最大展開階層、キー昇順ソートにより翻訳ファイル比較や整理を効率化',
      },
      {
        label: 'マルチフォーマット出力',
        value: 'JSON・`.env` 環境変数・CSV（key,value）・TypeScript キー Union 型として即コピー／保存可能',
      },
    ],
  },
}

export default guide
