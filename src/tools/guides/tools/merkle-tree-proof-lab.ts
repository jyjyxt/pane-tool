import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Build interactive binary Merkle trees, inspect O(log N) sibling inclusion proofs, simulate leaf tampering, and verify JSON Merkle proofs offline using native WebCrypto SHA-256, SHA-384, or SHA-512.',
    specs: [
      {
        label: 'Interactive Visual Tree & Proof Highlighting',
        value: 'Click any leaf node to immediately highlight its required sibling proof hashes and ancestor path all the way to the Merkle Root',
      },
      {
        label: 'RFC 6962 & Sorted-Pair Standards',
        value: 'Toggle 0x00/0x01 domain separation prefixes (Certificate Transparency style) and lexicographical pair sorting (OpenZeppelin allowlist style)',
      },
      {
        label: 'Live Leaf Tamper Simulator',
        value: 'Modify the selected leaf in one click to watch the cascading hash mismatch propagate up to the root compared against the original snapshot',
      },
      {
        label: 'Standalone Inclusion Proof Verifier',
        value: 'Paste any Merkle Root, target leaf, and JSON sibling array to verify inclusion offline with step-by-step parent hash reconstruction',
      },
    ],
  },
  'zh-CN': {
    summary:
      '基于浏览器原生 WebCrypto 的 Merkle 树构建器与包含性证明验证实验室。支持 SHA-256 / SHA-384 / SHA-512，点击任意叶子节点高亮 O(log N) 兄弟证明路径，内置篡改传播模拟与独立离线验签器。',
    specs: [
      {
        label: '可视化二叉树与证明路径高亮',
        value: '点击任意叶子节点即可在树形图中同步高亮验证所需的兄弟哈希节点（PROOF）以及逐层向上的祖先链路',
      },
      {
        label: 'RFC 6962 域分离与排序配对',
        value: '支持开启叶子 0x00 / 内部节点 0x01 域分离前缀防止第二原像攻击，并可选左右哈希字典序排序（兼容白名单标准）',
      },
      {
        label: '一键叶子篡改扩散模拟',
        value: '模拟修改目标叶子的单个字段，直观展示根哈希如何雪崩式变化并高亮整条失效分支',
      },
      {
        label: '独立包含性证明验证器',
        value: '支持粘贴任意 Merkle Root、叶子原文与 JSON Proof 数组，离线逐步重构父节点哈希并输出通过/失败结论',
      },
    ],
  },
  ja: {
    summary:
      'ブラウザ標準 WebCrypto（SHA-256 / SHA-384 / SHA-512）で二分マークルツリーを構築し、O(log N) の包含証明パス可視化・改ざん伝播シミュレーション・JSON 証明オフライン検証を行える暗号検証ラボです。',
    specs: [
      {
        label: 'インタラクティブ木構造＆証明パス強調',
        value: '任意のリーフをクリックすると、包含証明に必要な兄弟ハッシュとルートまでの祖先経路をリアルタイムで色分け表示します',
      },
      {
        label: 'RFC 6962 ドメイン分離＆ソートペア対応',
        value: 'リーフ 0x00 / ノード 0x01 プレフィックス付与や OpenZeppelin 互換の辞書順ペアソートをワンクリックで切替可能',
      },
      {
        label: '改ざん伝播シミュレーター',
        value: '選択中リーフの改ざんをシミュレートし、ルートハッシュの変化と不正ブランチの波及を視覚的に確認できます',
      },
      {
        label: '独立ベリファイヤー＆JSON 出力',
        value: '任意のルート・リーフ・Proof JSON 配列から親ハッシュを段階的に再計算し、包含の正当性をオフライン判定します',
      },
    ],
  },
}

export default guide
