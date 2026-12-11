import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Visualize deeply nested JSON as an interactive SVG node-relationship graph or a collapsible searchable tree locally in your browser. Inspect exact JSONPath selectors, highlight search matches across nodes, copy sub-objects, and export the graph as SVG.',
    specs: [
      {
        label: 'Auto-Laid-Out SVG Node Graph',
        value: 'Renders nested objects and arrays as connected cards with Bézier edges, zoom controls, and one-click SVG export',
      },
      {
        label: 'Collapsible Interactive Tree',
        value: 'Switch seamlessly to an expandable tree view with expand/collapse controls and color-coded primitive types',
      },
      {
        label: 'Live Search & Node Highlighting',
        value: 'Filter and highlight matching keys or values across both the visual node graph and tree hierarchy',
      },
      {
        label: 'JSONPath & Sub-Tree Inspector',
        value: 'Click any card or tree item to inspect its exact `$.path[0].key` selector and copy the path or isolated JSON',
      },
    ],
  },
  'zh-CN': {
    summary:
      '将复杂深层嵌套的 JSON 数据在浏览器本地渲染为可视化节点连线图（类 JSON Crack）或可搜索折叠树。支持一键搜索高亮节点、点击任意节点查看并复制精确 JSONPath 路径与子树 JSON，并可将关系图导出为高清 SVG。',
    specs: [
      {
        label: '自动布局 SVG 节点关系图',
        value: '将对象与数组层级自动排布为无重叠卡片与贝塞尔连线图，支持缩放浏览与一键导出矢量 SVG',
      },
      {
        label: '交互式折叠树形浏览器',
        value: '支持一键切换至折叠树视图，提供全展开/折叠控制与字符串/数字/布尔类型着色区分',
      },
      {
        label: '实时关键字搜索高亮',
        value: '输入键名或值关键字，在节点关系图与树形结构中同步高亮命中节点，快速定位深层字段',
      },
      {
        label: 'JSONPath 与子树详情检查',
        value: '点击任意图形卡片或树节点即可查看精确 JSONPath 路径，并一键复制路径或该节点完整子 JSON',
      },
    ],
  },
  ja: {
    summary:
      '複雑な入れ子 JSON をブラウザ上でインタラクティブな SVG ノード関係図または折りたたみツリーとして可視化。キー・値の検索ハイライト、クリックでの JSONPath 取得・サブツリーコピー、SVG 画像エクスポートに対応します。',
    specs: [
      {
        label: '自動レイアウト SVG ノード図',
        value: 'オブジェクトと配列の階層をベジェ曲線で結ぶカード図として描画し、ズーム操作と SVG 保存に対応',
      },
      {
        label: '折りたたみツリービュー切替',
        value: '全展開・折りたたみ制御やデータ型別の色分けを備えたツリー表示へワンクリックで切り替え可能',
      },
      {
        label: 'キー・値のリアルタイム検索ハイライト',
        value: 'ノード図・ツリーの両方で一致箇所を即座に強調表示し、深い階層のフィールドを素早く発見',
      },
      {
        label: 'JSONPath・部分 JSON インスペクタ',
        value: '任意のノードをクリックして正確な `$.path` と部分 JSON を確認しワンクリックでコピー',
      },
    ],
  },
}

export default guide
