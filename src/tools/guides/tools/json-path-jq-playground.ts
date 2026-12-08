import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Query, filter, and extract nested data from JSON documents using JSONPath expressions locally. Supports recursive descent, wildcards, array slices, negative indexing, filter predicates with regex and length checks, path inspection, and JSON/JSONL/CSV export.',
    specs: [
      {
        label: 'Rich JSONPath Engine',
        value: 'Supports $, .key, ["key"], *, .. recursive descent, unions, slices [start:end:step], and [?(...)] filters',
      },
      {
        label: 'Predicate Expressions',
        value: 'Filter arrays and objects with ==, !=, <, <=, >, >=, &&, ||, !, regex =~ /re/i, in, and length()',
      },
      {
        label: 'Path + Value Inspector',
        value: 'Inspect every matched node alongside its exact normalized JSONPath selector',
      },
      {
        label: 'Multi-Format Export',
        value: 'Copy or download extracted matches as formatted JSON, line-delimited JSONL, or flat CSV',
      },
    ],
  },
  'zh-CN': {
    summary:
      '纯本地 JSONPath 数据查询与条件过滤提取器。支持递归扫描、通配符、数组切片、负索引以及含正则匹配和长度函数的复杂过滤谓词，可对照查看每个命中节点的精确路径，并将提取结果导出为 JSON、JSONL 或 CSV。',
    specs: [
      {
        label: '完整 JSONPath 引擎',
        value: '支持 $、点号/方括号属性、* 通配符、.. 递归扫描、联合索引、切片 [起:止:步长] 与条件过滤',
      },
      {
        label: '条件过滤表达式',
        value: '支持 == / != / < / <= / > / >=、&& / || / !、正则 =~ /re/i、in 与 length() 表达式',
      },
      {
        label: '路径与值对照视图',
        value: '逐条展示命中节点的标准 JSONPath 路径与对应值，支持单项复制',
      },
      {
        label: '多格式结果导出',
        value: '一键复制或下载匹配结果为格式化 JSON、JSONL 或 CSV 表格文件',
      },
    ],
  },
  ja: {
    summary:
      'JSON ドキュメントから JSONPath 式でネストされたデータをリアルタイムに検索・フィルタ抽出するローカルツール。再帰検索・スライス・正規表現フィルタ・一致パス表示に対応し、JSON / JSONL / CSV で出力できます。',
    specs: [
      {
        label: 'JSONPath 構文対応',
        value: '$・.key・["key"]・*・.. 再帰検索・複合インデックス・スライス・フィルタ式をサポート',
      },
      {
        label: 'フィルタ条件式',
        value: '比較演算子・&& / || / !・正規表現 =~ /re/i・in 演算子・length() による絞り込みが可能',
      },
      {
        label: 'パス + 値ビュー',
        value: '一致した各ノードの正規化 JSONPath と値を一覧表示して個別コピー可能',
      },
      {
        label: '出力形式',
        value: '抽出結果を JSON・JSONL・CSV としてコピーまたはファイル保存できます',
      },
    ],
  },
}

export default guide
