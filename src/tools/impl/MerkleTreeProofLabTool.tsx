import {
  AlertTriangle,
  CheckCircle2,
  GitBranch,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import {
  CodeOutput,
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
  ToolTextarea,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type HashAlg = 'SHA-256' | 'SHA-384' | 'SHA-512'
type ActiveTab = 'builder' | 'verifier'

interface ProofStep {
  level: number
  position: 'left' | 'right'
  siblingHash: string
  resultHash: string
}

interface MerkleTreeData {
  levels: string[][] // level 0 = leaves, last level = [root]
  leafInputs: string[]
  root: string
}

const COPY: Record<
  LocaleId,
  {
    tabBuilder: string
    tabVerifier: string
    eyebrowLeaves: string
    titleLeaves: string
    eyebrowTree: string
    titleTree: string
    eyebrowProof: string
    titleProof: string
    eyebrowVerify: string
    titleVerify: string
    leavesLabel: string
    leavesHint: string
    hashAlgLabel: string
    domainSepLabel: string
    sortedPairLabel: string
    presetTx: string
    presetAllowlist: string
    presetAuditLog: string
    tamperBtn: string
    restoreBtn: string
    statRoot: string
    statLeaves: string
    statDepth: string
    statProofSteps: string
    clickLeafHint: string
    selectedLeafLabel: string
    proofJsonLabel: string
    tamperNotice: string
    verifyRootLabel: string
    verifyLeafLabel: string
    verifyProofLabel: string
    loadFromBuilder: string
    verifyPass: string
    verifyFail: string
    verifyStepsTitle: string
    stepComputed: string
    posLeft: string
    posRight: string
    sampleTx: string
    sampleAllowlist: string
    sampleAuditLog: string
    clearBtn: string
  }
> = {
  en: {
    tabBuilder: 'Tree Builder & Proof Explorer',
    tabVerifier: 'Standalone Proof Verifier',
    eyebrowLeaves: 'Leaf Records & Options',
    titleLeaves: 'Leaves, Hash Algorithm & Domain Separation',
    eyebrowTree: 'Interactive Binary Tree',
    titleTree: 'Merkle Tree Structure & Proof Path',
    eyebrowProof: 'Inclusion Proof Export',
    titleProof: 'Compact Merkle Proof (JSON)',
    eyebrowVerify: 'Offline Inclusion Check',
    titleVerify: 'Verify Root, Leaf & Sibling Proof',
    leavesLabel: 'Leaf items (one record per line)',
    leavesHint: 'Empty lines ignored; click any leaf in the tree to highlight its proof path',
    hashAlgLabel: 'Hash Function',
    domainSepLabel: 'RFC 6962 Domain Prefix (0x00 leaf / 0x01 node)',
    sortedPairLabel: 'Sort Hash Pairs (OpenZeppelin / Allowlist style)',
    presetTx: 'Transactions',
    presetAllowlist: 'Allowlist',
    presetAuditLog: 'Audit Log',
    tamperBtn: 'Simulate Tamper on Selected Leaf',
    restoreBtn: 'Restore Original Leaf',
    statRoot: 'Merkle Root (short)',
    statLeaves: 'Leaf Count',
    statDepth: 'Tree Levels',
    statProofSteps: 'Proof Siblings',
    clickLeafHint: 'Highlighted accent nodes are the sibling hashes required for the inclusion proof.',
    selectedLeafLabel: 'Selected Leaf',
    proofJsonLabel: 'Proof Payload (JSON)',
    tamperNotice: 'Tamper active: root hash diverged from the untampered snapshot.',
    verifyRootLabel: 'Expected Merkle Root (hex)',
    verifyLeafLabel: 'Target Leaf String',
    verifyProofLabel: 'Proof JSON Array ([{"position":"left"|"right","hash":"..."}])',
    loadFromBuilder: 'Import Current Proof',
    verifyPass: 'VALID PROOF — Reconstructed root matches expected Merkle Root',
    verifyFail: 'INVALID PROOF — Reconstructed root does not match expected root',
    verifyStepsTitle: 'Step-by-Step Hash Reconstruction',
    stepComputed: 'Computed Parent',
    posLeft: 'Left Sibling',
    posRight: 'Right Sibling',
    sampleTx:
      'tx:001 alice -> bob 12.50\ntx:002 bob -> carol 4.25\ntx:003 carol -> dave 1.80\ntx:004 dave -> erin 9.00\ntx:005 erin -> frank 3.10\ntx:006 frank -> grace 6.40',
    sampleAllowlist:
      'user:0x9f1a...c402|tier=founder\nuser:0x4b2e...811d|tier=early\nuser:0x7c80...2f19|tier=early\nuser:0x11aa...90bc|tier=member',
    sampleAuditLog:
      '2026-12-16T08:00Z|auth.login|uid=1042\n2026-12-16T08:03Z|key.rotate|kid=k9\n2026-12-16T08:05Z|policy.update|v=14\n2026-12-16T08:09Z|export.done|rows=512',
    clearBtn: 'Clear',
  },
  'zh-CN': {
    tabBuilder: 'Merkle 树构建与路径探索',
    tabVerifier: '独立包含性证明验证器',
    eyebrowLeaves: '叶子数据与哈希规则',
    titleLeaves: '叶子节点列表、算法与防碰撞选项',
    eyebrowTree: '可视化二叉树',
    titleTree: 'Merkle 树层级结构与兄弟证明路径',
    eyebrowProof: '包含性证明导出',
    titleProof: '紧凑 Merkle Proof (JSON)',
    eyebrowVerify: '离线独立验签',
    titleVerify: '校对 Merkle Root、目标叶子与兄弟路径',
    leavesLabel: '叶子记录（每行一条原始数据）',
    leavesHint: '忽略空行；点击下方任意叶子节点即可高亮对应的证明路径',
    hashAlgLabel: '哈希算法',
    domainSepLabel: 'RFC 6962 域分离前缀（叶子 0x00 / 节点 0x01）',
    sortedPairLabel: '左右子哈希字典序排序（OpenZeppelin / 白名单模式）',
    presetTx: '账本交易',
    presetAllowlist: '白名单列表',
    presetAuditLog: '审计日志',
    tamperBtn: '模拟篡改当前叶子',
    restoreBtn: '恢复原始叶子',
    statRoot: 'Merkle Root (简写)',
    statLeaves: '叶子数量',
    statDepth: '树高（层数）',
    statProofSteps: '证明兄弟节点数',
    clickLeafHint: '高亮标注的节点为验证该叶子所需的最小兄弟哈希集合（O(log N)）。',
    selectedLeafLabel: '当前选中叶子',
    proofJsonLabel: '证明载荷 (JSON)',
    tamperNotice: '篡改模拟已开启：根节点哈希已发生变化，整条祖先链路失效。',
    verifyRootLabel: '期望的 Merkle Root（十六进制）',
    verifyLeafLabel: '待验证的叶子原文',
    verifyProofLabel: 'Proof JSON 数组（[{"position":"left"|"right","hash":"..."}]）',
    loadFromBuilder: '从构建器一键导入',
    verifyPass: '验证通过 — 逐层重构的 Root 与目标 Merkle Root 完全一致',
    verifyFail: '验证失败 — 重构 Root 与目标不匹配，数据或路径可能已被篡改',
    verifyStepsTitle: '逐层哈希重构过程',
    stepComputed: '合成父节点',
    posLeft: '左兄弟',
    posRight: '右兄弟',
    sampleTx:
      'tx:001 alice -> bob 12.50\ntx:002 bob -> carol 4.25\ntx:003 carol -> dave 1.80\ntx:004 dave -> erin 9.00\ntx:005 erin -> frank 3.10\ntx:006 frank -> grace 6.40',
    sampleAllowlist:
      'user:0x9f1a...c402|tier=founder\nuser:0x4b2e...811d|tier=early\nuser:0x7c80...2f19|tier=early\nuser:0x11aa...90bc|tier=member',
    sampleAuditLog:
      '2026-12-16T08:00Z|auth.login|uid=1042\n2026-12-16T08:03Z|key.rotate|kid=k9\n2026-12-16T08:05Z|policy.update|v=14\n2026-12-16T08:09Z|export.done|rows=512',
    clearBtn: '清空',
  },
  ja: {
    tabBuilder: 'ツリー構築＆証明パス探索',
    tabVerifier: '包含証明ベリファイヤー',
    eyebrowLeaves: 'リーフ項目＆ハッシュ設定',
    titleLeaves: 'リーフデータ・アルゴリズム・ドメイン分離',
    eyebrowTree: 'インタラクティブ二分木',
    titleTree: 'マークルツリー構造＆兄弟証明パス',
    eyebrowProof: '包含証明エクスポート',
    titleProof: 'コンパクト Merkle Proof (JSON)',
    eyebrowVerify: 'オフライン検証',
    titleVerify: 'ルート・リーフ・証明パスの照合',
    leavesLabel: 'リーフ項目（1行につき1レコード）',
    leavesHint: '空行は無視されます。ツリー内のリーフをクリックすると証明パスを強調表示します',
    hashAlgLabel: 'ハッシュ関数',
    domainSepLabel: 'RFC 6962 ドメイン分離（リーフ 0x00 / ノード 0x01）',
    sortedPairLabel: 'ペアを辞書順ソート（OpenZeppelin 形式）',
    presetTx: '取引ログ',
    presetAllowlist: '許可リスト',
    presetAuditLog: '監査ログ',
    tamperBtn: '選択リーフの改ざんテスト',
    restoreBtn: '元のリーフに戻す',
    statRoot: 'ルート (短縮)',
    statLeaves: 'リーフ数',
    statDepth: '階層数',
    statProofSteps: '証明ステップ数',
    clickLeafHint: '強調ノードは、選択リーフの包含証明に必要な兄弟ハッシュ（O(log N)）です。',
    selectedLeafLabel: '選択中のリーフ',
    proofJsonLabel: '証明データ (JSON)',
    tamperNotice: '改ざんシミュレーション中：ルートハッシュが元と不一致になりました。',
    verifyRootLabel: '期待する Merkle Root (16進)',
    verifyLeafLabel: '検証対象のリーフ文字列',
    verifyProofLabel: 'Proof JSON 配列（[{"position":"left"|"right","hash":"..."}]）',
    loadFromBuilder: 'ビルダーから読み込む',
    verifyPass: '検証成功 — 再計算されたルートが期待値と完全一致しました',
    verifyFail: '検証失敗 — 再計算されたルートが期待値と一致しません',
    verifyStepsTitle: 'ステップ別ハッシュ再計算',
    stepComputed: '計算された親ハッシュ',
    posLeft: '左兄弟',
    posRight: '右兄弟',
    sampleTx:
      'tx:001 alice -> bob 12.50\ntx:002 bob -> carol 4.25\ntx:003 carol -> dave 1.80\ntx:004 dave -> erin 9.00\ntx:005 erin -> frank 3.10\ntx:006 frank -> grace 6.40',
    sampleAllowlist:
      'user:0x9f1a...c402|tier=founder\nuser:0x4b2e...811d|tier=early\nuser:0x7c80...2f19|tier=early\nuser:0x11aa...90bc|tier=member',
    sampleAuditLog:
      '2026-12-16T08:00Z|auth.login|uid=1042\n2026-12-16T08:03Z|key.rotate|kid=k9\n2026-12-16T08:05Z|policy.update|v=14\n2026-12-16T08:09Z|export.done|rows=512',
    clearBtn: 'クリア',
  },
}

function bytesToHex(buf: ArrayBuffer | Uint8Array): string {
  const arr = buf instanceof Uint8Array ? buf : new Uint8Array(buf)
  return Array.from(arr)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

function normalizeHex(hex: string): string {
  return hex.trim().replace(/^0x/i, '').toLowerCase()
}

function hexToBytes(hex: string): Uint8Array {
  const clean = normalizeHex(hex)
  const out = new Uint8Array(Math.floor(clean.length / 2))
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16) || 0
  }
  return out
}

function compareBytes(a: Uint8Array, b: Uint8Array): number {
  const len = Math.min(a.length, b.length)
  for (let i = 0; i < len; i++) {
    if (a[i] !== b[i]) return a[i] - b[i]
  }
  return a.length - b.length
}

function shortHash(hex: string): string {
  if (!hex || hex.length <= 14) return hex || '—'
  return `${hex.slice(0, 6)}…${hex.slice(-6)}`
}

async function digestBytes(alg: HashAlg, data: Uint8Array): Promise<string> {
  const copy = new Uint8Array(data.length)
  copy.set(data)
  const buf = await crypto.subtle.digest(alg, copy.buffer)
  return bytesToHex(buf)
}

async function hashLeaf(
  alg: HashAlg,
  text: string,
  domainSep: boolean,
): Promise<string> {
  const enc = new TextEncoder().encode(text)
  if (!domainSep) return digestBytes(alg, enc)
  const prefixed = new Uint8Array(enc.length + 1)
  prefixed[0] = 0x00
  prefixed.set(enc, 1)
  return digestBytes(alg, prefixed)
}

async function hashPair(
  alg: HashAlg,
  leftHex: string,
  rightHex: string,
  domainSep: boolean,
  sortedPairs: boolean,
): Promise<string> {
  let ab = hexToBytes(leftHex)
  let bb = hexToBytes(rightHex)
  if (sortedPairs && compareBytes(ab, bb) > 0) {
    const tmp = ab
    ab = bb
    bb = tmp
  }
  const offset = domainSep ? 1 : 0
  const combined = new Uint8Array(offset + ab.length + bb.length)
  if (domainSep) combined[0] = 0x01
  combined.set(ab, offset)
  combined.set(bb, offset + ab.length)
  return digestBytes(alg, combined)
}

async function buildMerkleTree(
  leaves: string[],
  alg: HashAlg,
  domainSep: boolean,
  sortedPairs: boolean,
): Promise<MerkleTreeData> {
  if (leaves.length === 0) {
    return { levels: [], leafInputs: [], root: '' }
  }
  const level0 = await Promise.all(
    leaves.map((text) => hashLeaf(alg, text, domainSep)),
  )
  const levels: string[][] = [level0]
  let cur = level0
  while (cur.length > 1) {
    const next: string[] = []
    for (let i = 0; i < cur.length; i += 2) {
      const left = cur[i]
      const right = i + 1 < cur.length ? cur[i + 1] : cur[i]
      next.push(await hashPair(alg, left, right, domainSep, sortedPairs))
    }
    levels.push(next)
    cur = next
  }
  return {
    levels,
    leafInputs: leaves,
    root: levels[levels.length - 1]?.[0] ?? '',
  }
}

export function MerkleTreeProofLabTool() {
  const c = useLocalizedCopy(COPY)
  const [activeTab, setActiveTab] = useState<ActiveTab>('builder')
  const [rawLeaves, setRawLeaves] = useState('')
  const [alg, setAlg] = useState<HashAlg>('SHA-256')
  const [domainSep, setDomainSep] = useState(true)
  const [sortedPairs, setSortedPairs] = useState(false)
  const [selectedLeafIdx, setSelectedLeafIdx] = useState(1)
  const [tamperedText, setTamperedText] = useState<string | null>(null)

  const [tree, setTree] = useState<MerkleTreeData>({
    levels: [],
    leafInputs: [],
    root: '',
  })
  const [cleanRoot, setCleanRoot] = useState('')

  // Verifier state
  const [verifyRoot, setVerifyRoot] = useState('')
  const [verifyLeaf, setVerifyLeaf] = useState('')
  const [verifyProofRaw, setVerifyProofRaw] = useState('')
  const [verifyResult, setVerifyResult] = useState<{
    valid: boolean
    computedRoot: string
    steps: Array<{ sibling: string; position: 'left' | 'right'; parent: string }>
    error?: string
  } | null>(null)

  const leafList = useMemo(
    () =>
      rawLeaves
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 32),
    [rawLeaves],
  )

  const safeIdx = Math.min(selectedLeafIdx, Math.max(0, leafList.length - 1))

  const effectiveLeaves = useMemo(() => {
    if (tamperedText === null) return leafList
    return leafList.map((item, idx) => (idx === safeIdx ? tamperedText : item))
  }, [leafList, tamperedText, safeIdx])

  useEffect(() => {
    if (typeof crypto === 'undefined' || !crypto.subtle) return
    let cancelled = false
    void (async () => {
      const built = await buildMerkleTree(effectiveLeaves, alg, domainSep, sortedPairs)
      if (!cancelled) setTree(built)
      if (tamperedText === null && !cancelled) {
        setCleanRoot(built.root)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [effectiveLeaves, alg, domainSep, sortedPairs, tamperedText])

  // Compute proof path for selected leaf
  const { proofSteps, siblingCoords, ancestorCoords } = useMemo(() => {
    const steps: ProofStep[] = []
    const sibs = new Set<string>()
    const ancestors = new Set<string>()
    if (tree.levels.length === 0) {
      return { proofSteps: steps, siblingCoords: sibs, ancestorCoords: ancestors }
    }
    let idx = safeIdx
    ancestors.add(`0:${idx}`)
    for (let lvl = 0; lvl < tree.levels.length - 1; lvl++) {
      const row = tree.levels[lvl]
      const isRight = idx % 2 === 1
      const sibIdx = isRight ? idx - 1 : Math.min(idx + 1, row.length - 1)
      const parentIdx = Math.floor(idx / 2)
      sibs.add(`${lvl}:${sibIdx}`)
      ancestors.add(`${lvl + 1}:${parentIdx}`)
      steps.push({
        level: lvl,
        position: isRight ? 'left' : 'right',
        siblingHash: row[sibIdx],
        resultHash: tree.levels[lvl + 1][parentIdx],
      })
      idx = parentIdx
    }
    return { proofSteps: steps, siblingCoords: sibs, ancestorCoords: ancestors }
  }, [tree, safeIdx])

  const proofJson = useMemo(() => {
    if (!tree.root || !effectiveLeaves[safeIdx]) return ''
    return JSON.stringify(
      {
        algorithm: alg,
        domainSeparation: domainSep,
        sortedPairs,
        root: tree.root,
        leafIndex: safeIdx,
        leaf: effectiveLeaves[safeIdx],
        proof: proofSteps.map((s) => ({
          position: s.position,
          hash: s.siblingHash,
        })),
      },
      null,
      2,
    )
  }, [tree.root, effectiveLeaves, safeIdx, alg, domainSep, sortedPairs, proofSteps])

  const handleLoadIntoVerifier = () => {
    setVerifyRoot(cleanRoot || tree.root)
    setVerifyLeaf(effectiveLeaves[safeIdx] ?? '')
    setVerifyProofRaw(
      JSON.stringify(
        proofSteps.map((s) => ({ position: s.position, hash: s.siblingHash })),
        null,
        2,
      ),
    )
    setActiveTab('verifier')
  }

  useEffect(() => {
    if (activeTab !== 'verifier') return
    if (!verifyRoot.trim() || !verifyLeaf.trim() || !verifyProofRaw.trim()) {
      setVerifyResult(null)
      return
    }
    if (typeof crypto === 'undefined' || !crypto.subtle) return
    let cancelled = false
    void (async () => {
      try {
        const parsed = JSON.parse(verifyProofRaw) as Array<{
          position: 'left' | 'right'
          hash: string
        }>
        if (!Array.isArray(parsed)) throw new Error('Proof must be a JSON array')
        let cur = await hashLeaf(alg, verifyLeaf, domainSep)
        const steps: Array<{
          sibling: string
          position: 'left' | 'right'
          parent: string
        }> = []
        for (const step of parsed) {
          if (!step || typeof step.hash !== 'string') {
            throw new Error('Each proof step must contain a hex "hash" string')
          }
          const left = step.position === 'left' ? step.hash : cur
          const right = step.position === 'left' ? cur : step.hash
          cur = await hashPair(alg, left, right, domainSep, sortedPairs)
          steps.push({ sibling: step.hash, position: step.position, parent: cur })
        }
        if (!cancelled) {
          setVerifyResult({
            valid: normalizeHex(cur) === normalizeHex(verifyRoot),
            computedRoot: cur,
            steps,
          })
        }
      } catch (err) {
        if (!cancelled) {
          setVerifyResult({
            valid: false,
            computedRoot: '',
            steps: [],
            error: err instanceof Error ? err.message : String(err),
          })
        }
      }
    })()
    return () => {
      cancelled = true
    }
  }, [activeTab, verifyRoot, verifyLeaf, verifyProofRaw, alg, domainSep, sortedPairs])

  const isTampered = tamperedText !== null && cleanRoot !== '' && tree.root !== cleanRoot

  return (
    <div className="space-y-4">
      {/* Tab switcher */}
      <div className="flex flex-wrap gap-2">
        <ToolButton
          variant={activeTab === 'builder' ? 'primary' : 'ghost'}
          onClick={() => setActiveTab('builder')}
        >
          <GitBranch className="h-4 w-4" />
          <span>{c.tabBuilder}</span>
        </ToolButton>
        <ToolButton
          variant={activeTab === 'verifier' ? 'primary' : 'ghost'}
          onClick={() => setActiveTab('verifier')}
        >
          <ShieldCheck className="h-4 w-4" />
          <span>{c.tabVerifier}</span>
        </ToolButton>
      </div>

      {activeTab === 'builder' ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatTile label={c.statRoot} value={shortHash(tree.root)} />
            <StatTile label={c.statLeaves} value={leafList.length} />
            <StatTile label={c.statDepth} value={tree.levels.length} />
            <StatTile label={c.statProofSteps} value={proofSteps.length} />
          </div>

          <div className="grid gap-4 lg:grid-cols-12">
            {/* Left: Inputs */}
            <div className="space-y-4 lg:col-span-5">
              <ToolPanel eyebrow={c.eyebrowLeaves} title={c.titleLeaves}>
                <div className="space-y-3">
                  <div className="flex flex-wrap gap-1.5">
                    <ToolButton
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setTamperedText(null)
                        setRawLeaves(c.sampleTx)
                      }}
                    >
                      {c.presetTx}
                    </ToolButton>
                    <ToolButton
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setTamperedText(null)
                        setRawLeaves(c.sampleAllowlist)
                      }}
                    >
                      {c.presetAllowlist}
                    </ToolButton>
                    <ToolButton
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setTamperedText(null)
                        setRawLeaves(c.sampleAuditLog)
                      }}
                    >
                      {c.presetAuditLog}
                    </ToolButton>
                    <ToolButton
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setTamperedText(null)
                        setRawLeaves('')
                      }}
                    >
                      {c.clearBtn}
                    </ToolButton>
                  </div>

                  <ToolField label={c.leavesLabel} hint={c.leavesHint}>
                    <ToolTextarea
                      rows={7}
                      value={rawLeaves}
                      onChange={(e) => {
                        setTamperedText(null)
                        setRawLeaves(e.target.value)
                      }}
                      placeholder={c.sampleTx}
                      className="pt-mono text-xs"
                    />
                  </ToolField>

                  <ToolField label={c.hashAlgLabel}>
                    <ToolSelect
                      value={alg}
                      onChange={(e) => {
                        setTamperedText(null)
                        setAlg(e.target.value as HashAlg)
                      }}
                    >
                      <option value="SHA-256">SHA-256</option>
                      <option value="SHA-384">SHA-384</option>
                      <option value="SHA-512">SHA-512</option>
                    </ToolSelect>
                  </ToolField>

                  <div className="space-y-2 pt-1">
                    <ToolToggle
                      checked={domainSep}
                      onChange={(v) => {
                        setTamperedText(null)
                        setDomainSep(v)
                      }}
                      label={c.domainSepLabel}
                    />
                    <ToolToggle
                      checked={sortedPairs}
                      onChange={(v) => {
                        setTamperedText(null)
                        setSortedPairs(v)
                      }}
                      label={c.sortedPairLabel}
                    />
                  </div>
                </div>
              </ToolPanel>

              <ToolPanel
                eyebrow={c.eyebrowProof}
                title={c.titleProof}
                actions={
                  <ToolButton
                    variant="secondary"
                    size="sm"
                    onClick={handleLoadIntoVerifier}
                    disabled={!tree.root}
                  >
                    <ShieldCheck className="h-3.5 w-3.5" />
                    <span>{c.tabVerifier}</span>
                  </ToolButton>
                }
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-[var(--pt-ink-muted)]">
                      {c.selectedLeafLabel} #{safeIdx}:
                    </span>
                    <span className="pt-mono truncate font-semibold text-[var(--pt-ink)]">
                      {effectiveLeaves[safeIdx] ?? '—'}
                    </span>
                  </div>
                  <CodeOutput value={proofJson} className="max-h-56 overflow-auto" />
                </div>
              </ToolPanel>
            </div>

            {/* Right: Visual Binary Tree */}
            <div className="space-y-4 lg:col-span-7">
              <ToolPanel
                eyebrow={c.eyebrowTree}
                title={c.titleTree}
                actions={
                  <div className="flex flex-wrap items-center gap-2">
                    {tamperedText === null ? (
                      <ToolButton
                        variant="ghost"
                        size="sm"
                        disabled={leafList.length === 0}
                        onClick={() =>
                          setTamperedText(`${leafList[safeIdx] ?? ''} [TAMPERED]`)
                        }
                      >
                        <AlertTriangle className="h-3.5 w-3.5" />
                        <span>{c.tamperBtn}</span>
                      </ToolButton>
                    ) : (
                      <ToolButton
                        variant="primary"
                        size="sm"
                        onClick={() => setTamperedText(null)}
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        <span>{c.restoreBtn}</span>
                      </ToolButton>
                    )}
                    <CopyButton value={tree.root} label="Root" />
                  </div>
                }
              >
                {isTampered && (
                  <div className="mb-3 flex items-center gap-2 rounded border border-[var(--pt-danger)] bg-[var(--pt-surface-alt)] px-3 py-2 text-xs text-[var(--pt-danger)]">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    <span>{c.tamperNotice}</span>
                  </div>
                )}

                <p className="mb-3 text-xs text-[var(--pt-ink-muted)]">
                  {c.clickLeafHint}
                </p>

                {/* Render levels top-down (Root at top, Leaves at bottom) */}
                <div className="space-y-3 overflow-x-auto pb-2">
                  {[...tree.levels].reverse().map((row, revIdx) => {
                    const levelIndex = tree.levels.length - 1 - revIdx
                    const isRootLevel = levelIndex === tree.levels.length - 1
                    const isLeafLevel = levelIndex === 0
                    return (
                      <div key={levelIndex} className="space-y-1">
                        <div className="pt-mono text-[0.75rem] uppercase tracking-wider text-[var(--pt-ink-muted)]">
                          {isRootLevel
                            ? 'ROOT'
                            : isLeafLevel
                              ? `LEAVES (L0 · ${row.length})`
                              : `LEVEL ${levelIndex} (${row.length})`}
                        </div>
                        <div className="flex flex-wrap justify-center gap-2">
                          {row.map((hash, nodeIdx) => {
                            const key = `${levelIndex}:${nodeIdx}`
                            const isSibling = siblingCoords.has(key)
                            const isAncestor = ancestorCoords.has(key)
                            const isSelectedLeaf = isLeafLevel && nodeIdx === safeIdx

                            const borderTone =
                              isTampered && isAncestor
                                ? 'border-[var(--pt-danger)] bg-[var(--pt-danger)]/10 text-[var(--pt-danger)]'
                                : isSelectedLeaf
                                  ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                                  : isSibling
                                    ? 'border-[var(--pt-accent-2)] bg-[var(--pt-accent-2)]/15 text-[var(--pt-ink)]'
                                    : isAncestor
                                      ? 'border-[var(--pt-accent)] bg-[var(--pt-surface-elevated)] text-[var(--pt-ink)]'
                                      : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-soft)]'

                            return (
                              <button
                                key={key}
                                type="button"
                                onClick={() => {
                                  if (isLeafLevel) {
                                    setTamperedText(null)
                                    setSelectedLeafIdx(nodeIdx)
                                  }
                                }}
                                title={hash}
                                className={`flex flex-col items-start rounded-md border px-2.5 py-1.5 text-left transition ${borderTone} ${
                                  isLeafLevel ? 'cursor-pointer hover:opacity-90' : 'cursor-default'
                                }`}
                              >
                                <div className="flex w-full items-center justify-between gap-2">
                                  <span className="pt-mono text-[0.75rem] font-bold opacity-80">
                                    {isRootLevel
                                      ? 'ROOT'
                                      : isLeafLevel
                                        ? `L${nodeIdx}`
                                        : `N${levelIndex}.${nodeIdx}`}
                                  </span>
                                  {isSibling && (
                                    <span className="pt-mono text-[0.75rem] font-bold uppercase opacity-90">
                                      PROOF
                                    </span>
                                  )}
                                </div>
                                <span className="pt-mono text-xs font-semibold">
                                  {shortHash(hash)}
                                </span>
                                {isLeafLevel && effectiveLeaves[nodeIdx] && (
                                  <span className="mt-0.5 max-w-[140px] truncate text-[0.75rem] opacity-80">
                                    {effectiveLeaves[nodeIdx]}
                                  </span>
                                )}
                              </button>
                            )
                          })}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </ToolPanel>
            </div>
          </div>
        </div>
      ) : (
        /* Standalone Verifier Tab */
        <ToolPanel
          eyebrow={c.eyebrowVerify}
          title={c.titleVerify}
          actions={
            <ToolButton variant="secondary" size="sm" onClick={handleLoadIntoVerifier}>
              <Sparkles className="h-3.5 w-3.5" />
              <span>{c.loadFromBuilder}</span>
            </ToolButton>
          }
        >
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <ToolField label={c.verifyRootLabel}>
                <ToolInput
                  value={verifyRoot}
                  onChange={(e) => setVerifyRoot(e.target.value)}
                  className="pt-mono text-xs"
                  placeholder="64-char hex SHA-256 root..."
                />
              </ToolField>
              <ToolField label={c.verifyLeafLabel}>
                <ToolInput
                  value={verifyLeaf}
                  onChange={(e) => setVerifyLeaf(e.target.value)}
                  className="pt-mono text-xs"
                  placeholder="tx:002 bob -> carol 4.25"
                />
              </ToolField>
            </div>

            <ToolField label={c.verifyProofLabel}>
              <ToolTextarea
                rows={6}
                value={verifyProofRaw}
                onChange={(e) => setVerifyProofRaw(e.target.value)}
                className="pt-mono text-xs"
              />
            </ToolField>

            {verifyResult && (
              <div className="space-y-3 pt-2">
                <div
                  className={`flex items-center gap-2 rounded-lg border px-3.5 py-2.5 text-xs font-semibold ${
                    verifyResult.valid
                      ? 'border-[var(--pt-success)] bg-[var(--pt-surface-alt)] text-[var(--pt-success)]'
                      : 'border-[var(--pt-danger)] bg-[var(--pt-surface-alt)] text-[var(--pt-danger)]'
                  }`}
                >
                  {verifyResult.valid ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                  ) : (
                    <XCircle className="h-4 w-4 shrink-0" />
                  )}
                  <span>
                    {verifyResult.error
                      ? verifyResult.error
                      : verifyResult.valid
                        ? c.verifyPass
                        : c.verifyFail}
                  </span>
                </div>

                {verifyResult.steps.length > 0 && (
                  <div className="space-y-2 rounded-lg border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3">
                    <div className="pt-label">{c.verifyStepsTitle}</div>
                    {verifyResult.steps.map((st, idx) => (
                      <div
                        key={idx}
                        className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pt-border-subtle)] pb-1.5 text-xs last:border-0 last:pb-0"
                      >
                        <div className="flex items-center gap-2">
                          <ToolBadge tone="accent2">
                            #{idx + 1} · {st.position === 'left' ? c.posLeft : c.posRight}
                          </ToolBadge>
                          <span className="pt-mono text-[var(--pt-ink-muted)]">
                            {shortHash(st.sibling)}
                          </span>
                        </div>
                        <span className="pt-mono font-semibold text-[var(--pt-ink)]">
                          → {c.stepComputed}: {shortHash(st.parent)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </ToolPanel>
      )}
    </div>
  )
}
