import { Cpu, Layers, Sparkles } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

interface ModelPreset {
  id: string
  name: string
  paramsB: number
  activeParamsB: number
  layers: number
  hiddenSize: number
  qHeads: number
  kvHeads: number
  defaultCtx: number
  tag: string
}

interface QuantOption {
  id: string
  label: string
  bpw: number // effective bits per weight including block scales
  qualityNote: string
}

interface KvQuantOption {
  id: 'fp16' | 'q8_0' | 'q4_0'
  label: string
  bytesPerElem: number
}

interface HardwareSpec {
  name: string
  vramGb: number
  usableRatio: number // e.g. 0.94 for discrete GPU, 0.75 for Apple Unified Memory
  bandwidthGbs: number
  kind: 'gpu' | 'apple'
}

const MODEL_PRESETS: ModelPreset[] = [
  {
    id: 'llama3-8b',
    name: 'Llama 3.1 8B',
    paramsB: 8.03,
    activeParamsB: 8.03,
    layers: 32,
    hiddenSize: 4096,
    qHeads: 32,
    kvHeads: 8,
    defaultCtx: 8192,
    tag: 'Dense',
  },
  {
    id: 'qwen25-7b',
    name: 'Qwen 2.5 7B',
    paramsB: 7.62,
    activeParamsB: 7.62,
    layers: 28,
    hiddenSize: 3584,
    qHeads: 28,
    kvHeads: 4,
    defaultCtx: 8192,
    tag: 'Dense',
  },
  {
    id: 'qwen25-14b',
    name: 'Qwen 2.5 14B',
    paramsB: 14.77,
    activeParamsB: 14.77,
    layers: 48,
    hiddenSize: 5120,
    qHeads: 40,
    kvHeads: 8,
    defaultCtx: 8192,
    tag: 'Dense',
  },
  {
    id: 'phi4-14b',
    name: 'Phi-4 14B',
    paramsB: 14.66,
    activeParamsB: 14.66,
    layers: 40,
    hiddenSize: 5120,
    qHeads: 40,
    kvHeads: 10,
    defaultCtx: 8192,
    tag: 'Dense',
  },
  {
    id: 'mistral-24b',
    name: 'Mistral Small 24B',
    paramsB: 23.6,
    activeParamsB: 23.6,
    layers: 40,
    hiddenSize: 5120,
    qHeads: 32,
    kvHeads: 8,
    defaultCtx: 16384,
    tag: 'Dense',
  },
  {
    id: 'gemma3-27b',
    name: 'Gemma 3 27B',
    paramsB: 27.4,
    activeParamsB: 27.4,
    layers: 62,
    hiddenSize: 5376,
    qHeads: 32,
    kvHeads: 16,
    defaultCtx: 8192,
    tag: 'Dense',
  },
  {
    id: 'qwen25-32b',
    name: 'Qwen 2.5 32B',
    paramsB: 32.76,
    activeParamsB: 32.76,
    layers: 64,
    hiddenSize: 5120,
    qHeads: 40,
    kvHeads: 8,
    defaultCtx: 16384,
    tag: 'Dense',
  },
  {
    id: 'llama33-70b',
    name: 'Llama 3.3 70B',
    paramsB: 70.55,
    activeParamsB: 70.55,
    layers: 80,
    hiddenSize: 8192,
    qHeads: 64,
    kvHeads: 8,
    defaultCtx: 8192,
    tag: 'Dense',
  },
  {
    id: 'qwen25-72b',
    name: 'Qwen 2.5 72B',
    paramsB: 72.71,
    activeParamsB: 72.71,
    layers: 80,
    hiddenSize: 8192,
    qHeads: 64,
    kvHeads: 8,
    defaultCtx: 16384,
    tag: 'Dense',
  },
  {
    id: 'deepseek-r1-671b',
    name: 'DeepSeek-R1 / V3 671B',
    paramsB: 671,
    activeParamsB: 37,
    layers: 61,
    hiddenSize: 7168,
    qHeads: 128,
    kvHeads: 4, // effective MLA latent cache compression
    defaultCtx: 16384,
    tag: 'MoE 37B',
  },
]

const QUANT_OPTIONS: QuantOption[] = [
  { id: 'fp32', label: 'FP32 (Full)', bpw: 32.0, qualityNote: 'Reference training precision' },
  { id: 'fp16', label: 'FP16 / BF16', bpw: 16.0, qualityNote: 'Lossless inference baseline' },
  { id: 'fp8', label: 'FP8 (E4M3)', bpw: 8.1, qualityNote: 'Near-lossless datacenter / Ada+' },
  { id: 'q8_0', label: 'Q8_0 (GGUF)', bpw: 8.5, qualityNote: 'Virtually indistinguishable from FP16' },
  { id: 'q6_k', label: 'Q6_K (GGUF)', bpw: 6.56, qualityNote: 'Very low perplexity loss' },
  { id: 'q5_k_m', label: 'Q5_K_M (GGUF)', bpw: 5.65, qualityNote: 'High quality / balanced VRAM' },
  { id: 'q4_k_m', label: 'Q4_K_M (GGUF)', bpw: 4.85, qualityNote: 'Sweet spot for local inference' },
  { id: 'iq4_xs', label: 'IQ4_XS (GGUF)', bpw: 4.25, qualityNote: 'Compact 4-bit importance matrix' },
  { id: 'q3_k_m', label: 'Q3_K_M (GGUF)', bpw: 3.85, qualityNote: 'Noticeable quality trade-off' },
  { id: 'q2_k', label: 'Q2_K (GGUF)', bpw: 2.95, qualityNote: 'Extreme compression / degraded' },
]

const KV_QUANT_OPTIONS: KvQuantOption[] = [
  { id: 'fp16', label: 'FP16 (Standard)', bytesPerElem: 2 },
  { id: 'q8_0', label: 'Q8_0 / FP8 (Half KV)', bytesPerElem: 1.06 },
  { id: 'q4_0', label: 'Q4_0 (Quarter KV)', bytesPerElem: 0.56 },
]

const HARDWARE_LIST: HardwareSpec[] = [
  { name: 'RTX 4060 8GB', vramGb: 8, usableRatio: 0.94, bandwidthGbs: 272, kind: 'gpu' },
  { name: 'RTX 4070 12GB', vramGb: 12, usableRatio: 0.94, bandwidthGbs: 504, kind: 'gpu' },
  { name: 'RTX 4080 Super 16GB', vramGb: 16, usableRatio: 0.94, bandwidthGbs: 736, kind: 'gpu' },
  { name: 'RTX 3090 / 4090 24GB', vramGb: 24, usableRatio: 0.95, bandwidthGbs: 1008, kind: 'gpu' },
  { name: 'RTX 5090 32GB', vramGb: 32, usableRatio: 0.95, bandwidthGbs: 1792, kind: 'gpu' },
  { name: 'RTX 6000 Ada 48GB', vramGb: 48, usableRatio: 0.96, bandwidthGbs: 960, kind: 'gpu' },
  { name: 'A100 / H100 80GB', vramGb: 80, usableRatio: 0.96, bandwidthGbs: 2039, kind: 'gpu' },
  { name: 'Apple M4 16GB Unified', vramGb: 16, usableRatio: 0.75, bandwidthGbs: 120, kind: 'apple' },
  { name: 'Apple M4 Pro 48GB Unified', vramGb: 48, usableRatio: 0.75, bandwidthGbs: 273, kind: 'apple' },
  { name: 'Apple M4 Max 64GB Unified', vramGb: 64, usableRatio: 0.78, bandwidthGbs: 546, kind: 'apple' },
  { name: 'Apple M4 Max 128GB Unified', vramGb: 128, usableRatio: 0.82, bandwidthGbs: 546, kind: 'apple' },
  { name: 'Apple M3 Ultra 192GB Unified', vramGb: 192, usableRatio: 0.85, bandwidthGbs: 800, kind: 'apple' },
]

const CONTEXT_PRESETS = [2048, 4096, 8192, 16384, 32768, 65536, 131072]

interface MemoryEstimate {
  weightsGb: number
  activeWeightsGb: number
  kvCacheGb: number
  overheadGb: number
  totalGb: number
}

function estimateMemory(params: {
  paramsB: number
  activeParamsB: number
  bpw: number
  layers: number
  hiddenSize: number
  qHeads: number
  kvHeads: number
  contextLen: number
  batchSize: number
  kvBytesPerElem: number
}): MemoryEstimate {
  const {
    paramsB,
    activeParamsB,
    bpw,
    layers,
    hiddenSize,
    qHeads,
    kvHeads,
    contextLen,
    batchSize,
    kvBytesPerElem,
  } = params

  const bytesPerGb = 1024 ** 3
  const weightsGb = (paramsB * 1e9 * (bpw / 8)) / bytesPerGb
  const activeWeightsGb = (Math.min(paramsB, activeParamsB) * 1e9 * (bpw / 8)) / bytesPerGb

  const safeQHeads = Math.max(1, qHeads)
  const safeKvHeads = Math.max(1, Math.min(kvHeads, safeQHeads))
  const headDim = hiddenSize / safeQHeads
  const kvElements = 2 * layers * safeKvHeads * headDim * contextLen * batchSize
  const kvCacheGb = (kvElements * kvBytesPerElem) / bytesPerGb

  // CUDA/Metal runtime context + intermediate activation buffers
  const activationGb =
    0.45 +
    0.055 * (contextLen / 1024) * (hiddenSize / 4096) * batchSize +
    0.04 * weightsGb

  return {
    weightsGb,
    activeWeightsGb,
    kvCacheGb,
    overheadGb: activationGb,
    totalGb: weightsGb + kvCacheGb + activationGb,
  }
}

const COPY: Record<
  LocaleId,
  {
    presetsTitle: string
    presetsEyebrow: string
    configTitle: string
    configEyebrow: string
    breakdownTitle: string
    breakdownEyebrow: string
    hardwareTitle: string
    hardwareEyebrow: string
    quantTableTitle: string
    quantTableEyebrow: string
    statTotal: string
    statWeights: string
    statKv: string
    statOverhead: string
    paramsLabel: string
    activeParamsLabel: string
    quantLabel: string
    kvQuantLabel: string
    contextLabel: string
    batchLabel: string
    layersLabel: string
    hiddenLabel: string
    qHeadsLabel: string
    kvHeadsLabel: string
    copyReport: string
    colDevice: string
    colUsable: string
    colFit: string
    colSpeed: string
    fitsSingle: (margin: string) => string
    needsMulti: (count: number) => string
    colQuant: string
    colBpw: string
    colWeights: string
    colTotal: string
    colNotes: string
    gqaRatio: (q: number, kv: number) => string
  }
> = {
  en: {
    presetsTitle: 'Model Presets',
    presetsEyebrow: 'POPULAR OPEN-WEIGHT LLMS',
    configTitle: 'Model & Inference Parameters',
    configEyebrow: 'WEIGHTS · GQA KV CACHE · CONTEXT',
    breakdownTitle: 'VRAM Memory Footprint Breakdown',
    breakdownEyebrow: 'WEIGHTS + KV CACHE + RUNTIME ACTIVATIONS',
    hardwareTitle: 'GPU & Apple Silicon Fit Matrix',
    hardwareEyebrow: 'MEMORY FIT & ROOFLINE DECODE SPEED',
    quantTableTitle: 'Quantization Comparison',
    quantTableEyebrow: 'CLICK ANY ROW TO APPLY QUANTIZATION',
    statTotal: 'Total VRAM Needed',
    statWeights: 'Model Weights',
    statKv: 'KV Cache',
    statOverhead: 'Runtime / Activations',
    paramsLabel: 'Total Parameters (B)',
    activeParamsLabel: 'Active Params (MoE, B)',
    quantLabel: 'Weight Quantization',
    kvQuantLabel: 'KV Cache Precision',
    contextLabel: 'Context Length (tokens)',
    batchLabel: 'Concurrent Streams / Batch',
    layersLabel: 'Transformer Layers',
    hiddenLabel: 'Hidden Size (d_model)',
    qHeadsLabel: 'Query Heads',
    kvHeadsLabel: 'KV Heads (GQA)',
    copyReport: 'Copy Markdown Summary',
    colDevice: 'Hardware',
    colUsable: 'Usable Mem',
    colFit: 'Compatibility',
    colSpeed: 'Est. Decode',
    fitsSingle: (m) => `Fits (+${m} GB free)`,
    needsMulti: (n) => `${n}× GPUs required`,
    colQuant: 'Quantization',
    colBpw: 'Eff. bpw',
    colWeights: 'Weights',
    colTotal: 'Total VRAM',
    colNotes: 'Trade-off',
    gqaRatio: (q, kv) => `${q}:${kv} GQA`,
  },
  'zh-CN': {
    presetsTitle: '主流开源大模型预设',
    presetsEyebrow: '一键加载真实架构参数（支持 GQA / MoE）',
    configTitle: '模型结构与推理配置',
    configEyebrow: '参数量 · 量化精度 · 上下文长度 · 并发数',
    breakdownTitle: '显存占用构成分析',
    breakdownEyebrow: '模型权重 + KV Cache + 激活值与运行时开销',
    hardwareTitle: '显卡与 Apple Silicon 兼容性评估',
    hardwareEyebrow: '显存余量与内存带宽理论吐字速度（tok/s）',
    quantTableTitle: '全量化方案显存对比表',
    quantTableEyebrow: '点击任意行快速切换量化方案',
    statTotal: '预计总显存需求',
    statWeights: '模型权重占用',
    statKv: 'KV Cache 占用',
    statOverhead: '激活值 / 运行时',
    paramsLabel: '总参数量 (B / 十亿)',
    activeParamsLabel: '激活参数量 (MoE 填小值)',
    quantLabel: '权重量化精度',
    kvQuantLabel: 'KV Cache 量化',
    contextLabel: '上下文长度 (Context Tokens)',
    batchLabel: '并发批大小 (Batch Size)',
    layersLabel: '网络层数 (Layers)',
    hiddenLabel: '隐藏维度 (Hidden Size)',
    qHeadsLabel: 'Query 注意力头',
    kvHeadsLabel: 'KV 注意力头 (GQA)',
    copyReport: '复制 Markdown 评估报告',
    colDevice: '硬件型号',
    colUsable: '可用显存',
    colFit: '部署评估',
    colSpeed: '理论生成速度',
    fitsSingle: (m) => `单机可跑（余 ${m} GB）`,
    needsMulti: (n) => `需 ${n} 卡并行`,
    colQuant: '量化档位',
    colBpw: '有效位宽',
    colWeights: '权重体积',
    colTotal: '总显存需求',
    colNotes: '精度与体积权衡',
    gqaRatio: (q, kv) => `${q}:${kv} GQA`,
  },
  ja: {
    presetsTitle: '人気オープンモデルプリセット',
    presetsEyebrow: '主要 LLM の実アーキテクチャ値（GQA / MoE 対応）',
    configTitle: 'モデル・推論パラメータ',
    configEyebrow: '重み量子化・KV キャッシュ・コンテキスト長',
    breakdownTitle: 'VRAM 消費内訳',
    breakdownEyebrow: 'モデル重み + KV キャッシュ + ランタイム領域',
    hardwareTitle: 'GPU / Apple Silicon 動作判定',
    hardwareEyebrow: '必要 VRAM 判定とメモリ帯域ベースの推定 tok/s',
    quantTableTitle: '量子化レベル別比較表',
    quantTableEyebrow: '行をクリックして量子化を切り替え',
    statTotal: '必要 VRAM 合計',
    statWeights: 'モデル重み',
    statKv: 'KV キャッシュ',
    statOverhead: 'ランタイム / 活性値',
    paramsLabel: '総パラメータ数 (B)',
    activeParamsLabel: 'アクティブパラメータ (MoE)',
    quantLabel: '重み量子化',
    kvQuantLabel: 'KV キャッシュ精度',
    contextLabel: 'コンテキスト長 (Tokens)',
    batchLabel: '同時実行 / バッチ数',
    layersLabel: 'レイヤー数',
    hiddenLabel: '隠れ層次元 (Hidden)',
    qHeadsLabel: 'Query ヘッド数',
    kvHeadsLabel: 'KV ヘッド数 (GQA)',
    copyReport: 'Markdown レポートをコピー',
    colDevice: 'ハードウェア',
    colUsable: '利用可能メモリ',
    colFit: '動作可否',
    colSpeed: '推定生成速度',
    fitsSingle: (m) => `単体動作可 (+${m} GB)`,
    needsMulti: (n) => `${n}基の GPU が必要`,
    colQuant: '量子化',
    colBpw: '実効 bpw',
    colWeights: '重みサイズ',
    colTotal: '合計 VRAM',
    colNotes: '品質バランス',
    gqaRatio: (q, kv) => `${q}:${kv} GQA`,
  },
}

export function LlmVramQuantCalcTool() {
  const copy = useLocalizedCopy(COPY)
  const [selectedPreset, setSelectedPreset] = useState<string>('qwen25-14b')
  const [paramsB, setParamsB] = useState<number>(14.77)
  const [activeParamsB, setActiveParamsB] = useState<number>(14.77)
  const [layers, setLayers] = useState<number>(48)
  const [hiddenSize, setHiddenSize] = useState<number>(5120)
  const [qHeads, setQHeads] = useState<number>(40)
  const [kvHeads, setKvHeads] = useState<number>(8)
  const [contextLen, setContextLen] = useState<number>(8192)
  const [batchSize, setBatchSize] = useState<number>(1)
  const [quantId, setQuantId] = useState<string>('q4_k_m')
  const [kvQuantId, setKvQuantId] = useState<'fp16' | 'q8_0' | 'q4_0'>('fp16')

  const quant = useMemo(
    () => QUANT_OPTIONS.find((q) => q.id === quantId) ?? QUANT_OPTIONS[6],
    [quantId],
  )
  const kvQuant = useMemo(
    () => KV_QUANT_OPTIONS.find((k) => k.id === kvQuantId) ?? KV_QUANT_OPTIONS[0],
    [kvQuantId],
  )

  const applyPreset = (p: ModelPreset) => {
    setSelectedPreset(p.id)
    setParamsB(p.paramsB)
    setActiveParamsB(p.activeParamsB)
    setLayers(p.layers)
    setHiddenSize(p.hiddenSize)
    setQHeads(p.qHeads)
    setKvHeads(p.kvHeads)
    setContextLen(p.defaultCtx)
  }

  const estimate = useMemo(
    () =>
      estimateMemory({
        paramsB,
        activeParamsB,
        bpw: quant.bpw,
        layers,
        hiddenSize,
        qHeads,
        kvHeads,
        contextLen,
        batchSize,
        kvBytesPerElem: kvQuant.bytesPerElem,
      }),
    [
      paramsB,
      activeParamsB,
      quant.bpw,
      layers,
      hiddenSize,
      qHeads,
      kvHeads,
      contextLen,
      batchSize,
      kvQuant.bytesPerElem,
    ],
  )

  const quantComparison = useMemo(
    () =>
      QUANT_OPTIONS.map((q) => ({
        quant: q,
        est: estimateMemory({
          paramsB,
          activeParamsB,
          bpw: q.bpw,
          layers,
          hiddenSize,
          qHeads,
          kvHeads,
          contextLen,
          batchSize,
          kvBytesPerElem: kvQuant.bytesPerElem,
        }),
      })),
    [paramsB, activeParamsB, layers, hiddenSize, qHeads, kvHeads, contextLen, batchSize, kvQuant.bytesPerElem],
  )

  const markdownReport = useMemo(() => {
    const presetName = MODEL_PRESETS.find((p) => p.id === selectedPreset)?.name ?? `Custom ${paramsB}B`
    return [
      `### LLM VRAM Estimate — ${presetName} (${quant.label})`,
      `- **Parameters**: ${paramsB}B (Active: ${activeParamsB}B) | ${layers}L, d=${hiddenSize}, GQA ${qHeads}:${kvHeads}`,
      `- **Context / Batch**: ${contextLen.toLocaleString()} tokens × ${batchSize} | KV Cache: ${kvQuant.label}`,
      `- **Model Weights**: ${estimate.weightsGb.toFixed(2)} GB`,
      `- **KV Cache**: ${estimate.kvCacheGb.toFixed(2)} GB`,
      `- **Runtime / Activations**: ${estimate.overheadGb.toFixed(2)} GB`,
      `- **Total Estimated VRAM**: **${estimate.totalGb.toFixed(2)} GB**`,
    ].join('\n')
  }, [
    selectedPreset,
    paramsB,
    activeParamsB,
    layers,
    hiddenSize,
    qHeads,
    kvHeads,
    contextLen,
    batchSize,
    quant.label,
    kvQuant.label,
    estimate,
  ])

  const wPct = Math.min(100, (estimate.weightsGb / Math.max(0.01, estimate.totalGb)) * 100)
  const kvPct = Math.min(100 - wPct, (estimate.kvCacheGb / Math.max(0.01, estimate.totalGb)) * 100)
  const ohPct = Math.max(0, 100 - wPct - kvPct)

  return (
    <div className="space-y-4">
      {/* Top KPI Stats */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label={copy.statTotal} value={`${estimate.totalGb.toFixed(2)} GB`} />
        <StatTile
          label={copy.statWeights}
          value={`${estimate.weightsGb.toFixed(2)} GB`}
          sub={`${wPct.toFixed(0)}%`}
        />
        <StatTile
          label={copy.statKv}
          value={`${estimate.kvCacheGb.toFixed(2)} GB`}
          sub={`${kvPct.toFixed(0)}%`}
        />
        <StatTile
          label={copy.statOverhead}
          value={`${estimate.overheadGb.toFixed(2)} GB`}
          sub={`${ohPct.toFixed(0)}%`}
        />
      </div>

      {/* Model Presets */}
      <ToolPanel
        eyebrow={copy.presetsEyebrow}
        title={copy.presetsTitle}
        actions={<CopyButton value={markdownReport} label={copy.copyReport} />}
      >
        <div className="flex flex-wrap gap-1.5">
          {MODEL_PRESETS.map((p) => (
            <ToolButton
              key={p.id}
              size="sm"
              variant={selectedPreset === p.id ? 'primary' : 'secondary'}
              onClick={() => applyPreset(p)}
            >
              <Sparkles className="h-3 w-3" />
              <span>{p.name}</span>
              <span className="opacity-70">({p.tag})</span>
            </ToolButton>
          ))}
        </div>
      </ToolPanel>

      {/* Main Config & Breakdown */}
      <div className="grid gap-4 lg:grid-cols-12">
        <ToolPanel
          className="lg:col-span-5"
          eyebrow={copy.configEyebrow}
          title={copy.configTitle}
        >
          <div className="space-y-3.5">
            <div className="grid grid-cols-2 gap-3">
              <ToolField label={copy.quantLabel}>
                <ToolSelect value={quantId} onChange={(e) => setQuantId(e.target.value)}>
                  {QUANT_OPTIONS.map((q) => (
                    <option key={q.id} value={q.id}>
                      {q.label} ({q.bpw} bpw)
                    </option>
                  ))}
                </ToolSelect>
              </ToolField>

              <ToolField label={copy.kvQuantLabel}>
                <ToolSelect
                  value={kvQuantId}
                  onChange={(e) => setKvQuantId(e.target.value as 'fp16' | 'q8_0' | 'q4_0')}
                >
                  {KV_QUANT_OPTIONS.map((k) => (
                    <option key={k.id} value={k.id}>
                      {k.label}
                    </option>
                  ))}
                </ToolSelect>
              </ToolField>
            </div>

            <ToolField
              label={copy.contextLabel}
              hint={`${contextLen.toLocaleString()} tokens`}
            >
              <div className="flex flex-wrap gap-1">
                {CONTEXT_PRESETS.map((ctx) => (
                  <button
                    key={ctx}
                    type="button"
                    onClick={() => setContextLen(ctx)}
                    className={`cursor-pointer rounded border px-2 py-1 pt-mono text-xs font-semibold transition-colors ${
                      contextLen === ctx
                        ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                        : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-accent)]'
                    }`}
                  >
                    {ctx >= 1024 ? `${ctx / 1024}K` : ctx}
                  </button>
                ))}
              </div>
            </ToolField>

            <div className="grid grid-cols-2 gap-3">
              <ToolField label={copy.paramsLabel}>
                <ToolInput
                  type="number"
                  step="0.1"
                  min={0.1}
                  max={2000}
                  value={paramsB}
                  onChange={(e) => {
                    const v = Math.max(0.1, Number(e.target.value) || 0.1)
                    setSelectedPreset('custom')
                    setParamsB(v)
                    setActiveParamsB((prev) => (prev > v ? v : prev))
                  }}
                  className="w-full pt-mono text-xs"
                />
              </ToolField>

              <ToolField label={copy.activeParamsLabel}>
                <ToolInput
                  type="number"
                  step="0.1"
                  min={0.1}
                  max={paramsB}
                  value={activeParamsB}
                  onChange={(e) => {
                    setSelectedPreset('custom')
                    setActiveParamsB(Math.max(0.1, Math.min(paramsB, Number(e.target.value) || 0.1)))
                  }}
                  className="w-full pt-mono text-xs"
                />
              </ToolField>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <ToolField label={copy.batchLabel}>
                <ToolInput
                  type="number"
                  min={1}
                  max={64}
                  value={batchSize}
                  onChange={(e) => setBatchSize(Math.max(1, Number(e.target.value) || 1))}
                  className="w-full pt-mono text-xs"
                />
              </ToolField>
              <ToolField label={copy.layersLabel}>
                <ToolInput
                  type="number"
                  min={1}
                  max={256}
                  value={layers}
                  onChange={(e) => {
                    setSelectedPreset('custom')
                    setLayers(Math.max(1, Number(e.target.value) || 1))
                  }}
                  className="w-full pt-mono text-xs"
                />
              </ToolField>
              <ToolField label={copy.hiddenLabel}>
                <ToolInput
                  type="number"
                  step={256}
                  min={256}
                  max={32768}
                  value={hiddenSize}
                  onChange={(e) => {
                    setSelectedPreset('custom')
                    setHiddenSize(Math.max(256, Number(e.target.value) || 256))
                  }}
                  className="w-full pt-mono text-xs"
                />
              </ToolField>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <ToolField label={copy.qHeadsLabel}>
                <ToolInput
                  type="number"
                  min={1}
                  max={256}
                  value={qHeads}
                  onChange={(e) => {
                    const v = Math.max(1, Number(e.target.value) || 1)
                    setSelectedPreset('custom')
                    setQHeads(v)
                    setKvHeads((prev) => Math.min(prev, v))
                  }}
                  className="w-full pt-mono text-xs"
                />
              </ToolField>
              <ToolField label={copy.kvHeadsLabel} hint={copy.gqaRatio(qHeads, kvHeads)}>
                <ToolInput
                  type="number"
                  min={1}
                  max={qHeads}
                  value={kvHeads}
                  onChange={(e) => {
                    setSelectedPreset('custom')
                    setKvHeads(Math.max(1, Math.min(qHeads, Number(e.target.value) || 1)))
                  }}
                  className="w-full pt-mono text-xs"
                />
              </ToolField>
            </div>
          </div>
        </ToolPanel>

        {/* Visual Breakdown + Hardware Fit */}
        <div className="space-y-4 lg:col-span-7">
          <ToolPanel eyebrow={copy.breakdownEyebrow} title={copy.breakdownTitle}>
            <div className="space-y-3">
              <div className="flex h-7 w-full overflow-hidden rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface-alt)]">
                <div
                  className="flex items-center justify-center bg-[var(--pt-accent)] pt-mono text-[0.75rem] font-bold text-white transition-all"
                  style={{ width: `${Math.max(wPct, 3)}%` }}
                  title={`${copy.statWeights}: ${estimate.weightsGb.toFixed(2)} GB`}
                >
                  {wPct >= 14 ? `${estimate.weightsGb.toFixed(1)}G` : ''}
                </div>
                <div
                  className="flex items-center justify-center bg-[var(--pt-accent-2)] pt-mono text-[0.75rem] font-bold text-white transition-all"
                  style={{ width: `${Math.max(kvPct, 2)}%` }}
                  title={`${copy.statKv}: ${estimate.kvCacheGb.toFixed(2)} GB`}
                >
                  {kvPct >= 12 ? `${estimate.kvCacheGb.toFixed(1)}G` : ''}
                </div>
                <div
                  className="flex items-center justify-center bg-amber-500 pt-mono text-[0.75rem] font-bold text-black transition-all"
                  style={{ width: `${Math.max(ohPct, 2)}%` }}
                  title={`${copy.statOverhead}: ${estimate.overheadGb.toFixed(2)} GB`}
                >
                  {ohPct >= 12 ? `${estimate.overheadGb.toFixed(1)}G` : ''}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-[var(--pt-accent)]" />
                  <span className="text-[var(--pt-ink-soft)]">{copy.statWeights}:</span>
                  <strong className="pt-mono text-[var(--pt-ink)]">
                    {estimate.weightsGb.toFixed(2)} GB
                  </strong>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-[var(--pt-accent-2)]" />
                  <span className="text-[var(--pt-ink-soft)]">{copy.statKv}:</span>
                  <strong className="pt-mono text-[var(--pt-ink)]">
                    {estimate.kvCacheGb.toFixed(2)} GB
                  </strong>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
                  <span className="text-[var(--pt-ink-soft)]">{copy.statOverhead}:</span>
                  <strong className="pt-mono text-[var(--pt-ink)]">
                    {estimate.overheadGb.toFixed(2)} GB
                  </strong>
                </span>
              </div>
            </div>
          </ToolPanel>

          <ToolPanel eyebrow={copy.hardwareEyebrow} title={copy.hardwareTitle}>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--pt-border)] text-[0.75rem] uppercase text-[var(--pt-ink-muted)]">
                    <th className="py-2 pr-2">{copy.colDevice}</th>
                    <th className="py-2 pr-2">{copy.colUsable}</th>
                    <th className="py-2 pr-2">{copy.colFit}</th>
                    <th className="py-2 text-right">{copy.colSpeed}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--pt-border-subtle)]">
                  {HARDWARE_LIST.map((hw) => {
                    const usable = hw.vramGb * hw.usableRatio
                    const fitsOne = estimate.totalGb <= usable
                    const count = Math.max(1, Math.ceil(estimate.totalGb / usable))
                    const margin = usable - estimate.totalGb
                    const effectiveReadGb = Math.max(0.2, estimate.activeWeightsGb + estimate.kvCacheGb * 0.15)
                    const estTokS = Math.min(
                      320,
                      (hw.bandwidthGbs * (fitsOne ? 1 : Math.min(count, 8) * 0.85) * 0.72) /
                        effectiveReadGb,
                    )
                    return (
                      <tr key={hw.name} className="hover:bg-[var(--pt-surface-alt)]">
                        <td className="py-2 pr-2 font-medium text-[var(--pt-ink)]">
                          <span className="inline-flex items-center gap-1.5">
                            {hw.kind === 'gpu' ? (
                              <Cpu className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                            ) : (
                              <Layers className="h-3.5 w-3.5 text-[var(--pt-accent-2)]" />
                            )}
                            {hw.name}
                          </span>
                        </td>
                        <td className="py-2 pr-2 pt-mono text-[var(--pt-ink-muted)]">
                          {usable.toFixed(1)} GB
                        </td>
                        <td className="py-2 pr-2">
                          {fitsOne ? (
                            <ToolBadge tone="success">
                              {copy.fitsSingle(margin.toFixed(1))}
                            </ToolBadge>
                          ) : (
                            <ToolBadge tone={count <= 2 ? 'accent2' : 'danger'}>
                              {copy.needsMulti(count)}
                            </ToolBadge>
                          )}
                        </td>
                        <td className="py-2 text-right pt-mono font-semibold text-[var(--pt-ink)]">
                          ~{estTokS >= 10 ? estTokS.toFixed(0) : estTokS.toFixed(1)} tok/s
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </ToolPanel>
        </div>
      </div>

      {/* Quantization Comparison Table */}
      <ToolPanel eyebrow={copy.quantTableEyebrow} title={copy.quantTableTitle}>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--pt-border)] text-[0.75rem] uppercase text-[var(--pt-ink-muted)]">
                <th className="py-2 pr-3">{copy.colQuant}</th>
                <th className="py-2 pr-3">{copy.colBpw}</th>
                <th className="py-2 pr-3">{copy.colWeights}</th>
                <th className="py-2 pr-3">{copy.colTotal}</th>
                <th className="py-2">{copy.colNotes}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--pt-border-subtle)]">
              {quantComparison.map(({ quant: q, est }) => {
                const active = q.id === quantId
                return (
                  <tr
                    key={q.id}
                    onClick={() => setQuantId(q.id)}
                    className={`cursor-pointer transition-colors hover:bg-[var(--pt-surface-alt)] ${
                      active ? 'bg-[var(--pt-accent-soft)] font-semibold' : ''
                    }`}
                  >
                    <td className="py-2 pr-3 pt-mono text-[var(--pt-ink)]">{q.label}</td>
                    <td className="py-2 pr-3 pt-mono text-[var(--pt-ink-muted)]">{q.bpw}</td>
                    <td className="py-2 pr-3 pt-mono text-[var(--pt-ink-soft)]">
                      {est.weightsGb.toFixed(2)} GB
                    </td>
                    <td className="py-2 pr-3 pt-mono font-bold text-[var(--pt-accent)]">
                      {est.totalGb.toFixed(2)} GB
                    </td>
                    <td className="py-2 text-[var(--pt-ink-muted)]">{q.qualityNote}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </ToolPanel>
    </div>
  )
}
