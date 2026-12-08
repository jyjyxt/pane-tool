import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Compare two JSON documents semantically while ignoring object key order and formatting noise. Inspect structured additions, removals, replacements, and type changes by JSON Pointer path, generate RFC 6902 JSON Patch or RFC 7396 Merge Patch payloads, and test applying patches directly in the browser.',
    specs: [
      {
        label: 'Semantic Comparison',
        value: 'Ignores key ordering and indentation noise, with an optional toggle to ignore array element order',
      },
      {
        label: 'JSON Pointer Breakdown',
        value: 'Lists every added, removed, replaced, or type-changed field with exact RFC 6901 JSON Pointer paths',
      },
      {
        label: 'RFC 6902 & RFC 7396 Output',
        value: 'Generates standard JSON Patch operation arrays (add/remove/replace) and compact JSON Merge Patch objects',
      },
      {
        label: 'Built-in Patch Tester',
        value: 'Send generated patches to the Apply tab to verify transformed JSON documents before shipping API requests',
      },
    ],
  },
  'zh-CN': {
    summary:
      '结构化 JSON 语义对比与 Patch 生成工具。自动忽略对象键顺序与缩进格式干扰，按 JSON Pointer 路径精准列出新增、删除、修改与类型变更，一键生成标准 RFC 6902 JSON Patch 与 RFC 7396 Merge Patch，并内置本地 Patch 应用验证页。',
    specs: [
      {
        label: '纯语义深度对比',
        value: '自动忽略对象属性顺序与空白缩进差异，可选开启「忽略数组元素顺序」进行集合式对比',
      },
      {
        label: 'JSON Pointer 变更清单',
        value: '按 RFC 6901 路径清晰标注每一处新增、删除、值替换与数据类型变化，直观对照原值与新值',
      },
      {
        label: '双标准 Patch 生成',
        value: '同时支持导出 RFC 6902 操作数组（add/remove/replace）与 RFC 7396 Merge Patch 增量对象',
      },
      {
        label: '内置 Patch 应用验证',
        value: '一键将生成的 Patch 发送至应用标签页，实时验证打补丁后的目标 JSON 是否符合预期',
      },
    ],
  },
  ja: {
    summary:
      'キー順やインデントの差異を無視して2つの JSON ドキュメントを意味的に構造比較するツール。JSON Pointer 単位で追加・削除・変更・型変更を可視化し、RFC 6902 JSON Patch および RFC 7396 Merge Patch の生成とブラウザ内適用テストまで完結します。',
    specs: [
      {
        label: '意味的な構造比較',
        value: 'オブジェクトのキー順や整形差分を無視し、配列順序を無視するオプション比較にも対応',
      },
      {
        label: 'JSON Pointer 差分一覧',
        value: '追加・削除・置換・型変更の各項目を RFC 6901 パスと変更前後プレビュー付きで表示',
      },
      {
        label: 'RFC 6902 / 7396 生成',
        value: '標準 JSON Patch 配列とコンパクトな JSON Merge Patch をワンクリック切替で生成',
      },
      {
        label: 'Patch 適用シミュレータ',
        value: '生成した RFC 6902 Patch をそのまま適用タブへ送り、変換後 JSON の妥当性を即時検証',
      },
    ],
  },
}

export default guide
