import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Estimate GPU VRAM and Apple Silicon Unified Memory requirements for running local LLMs (Llama 3, Qwen 2.5, DeepSeek-R1/V3 MoE, Gemma 3, Mistral, Phi-4) across FP16 to Q2_K quantizations, GQA KV cache sizes, and context windows.',
    specs: [
      {
        label: '10 Real Open-Weight Model Presets',
        value: 'Preloaded with exact layer counts, hidden dimensions, GQA head ratios, and active MoE parameter counts plus full custom mode',
      },
      {
        label: 'Weights + GQA KV Cache + Runtime Split',
        value: 'Visualizes memory share across quantized weights (FP32 to Q2_K), FP16/Q8/Q4 KV cache, and CUDA/Metal activation buffers',
      },
      {
        label: 'GPU & Apple Silicon Fit Matrix',
        value: 'Checks single-card fit, multi-GPU count, free headroom, and memory-bandwidth roofline decode speed (tok/s) across 12 devices',
      },
      {
        label: 'Interactive Quantization Comparison',
        value: 'Compare every quantization tier side by side, click any row to apply, and copy a formatted Markdown sizing report',
      },
    ],
  },
  'zh-CN': {
    summary:
      '本地大模型显存（VRAM）与量化部署估算器：内置 Llama 3、Qwen 2.5、DeepSeek-R1/V3 MoE、Gemma 3、Mistral、Phi-4 等 10 款真实架构预设，精准拆解模型权重、GQA KV Cache 与激活开销，并评估消费级显卡与 Apple Silicon 兼容性与理论生成速度。',
    specs: [
      {
        label: '10 款主流开源模型架构预设',
        value: '内置真实层数、隐藏维度、GQA 注意力头比例及 MoE 激活参数，也支持完全自定义微调参数',
      },
      {
        label: '权重 + KV Cache + 运行时可视化拆解',
        value: '支持 FP32 到 Q2_K 全量化档位与 FP16/Q8/Q4 KV Cache 量化，直观展示各项显存占比',
      },
      {
        label: '显卡与 Apple 统一内存适配矩阵',
        value: '自动评估 RTX 4060/4090/5090、A100/H100 与 M4/M3 Ultra 是否单机可跑、所需卡数及带宽理论 tok/s',
      },
      {
        label: '全量化档位对比与 Markdown 报告',
        value: '一表对比 10 种量化精度与总显存需求，点击即可切换，支持一键复制 Markdown 评估摘要',
      },
    ],
  },
  ja: {
    summary:
      'Llama 3・Qwen 2.5・DeepSeek-R1/V3 MoE・Gemma 3・Mistral・Phi-4 などのローカル LLM 推論に必要な GPU VRAM・Apple Silicon ユニファイドメモリ容量を、量子化（FP16〜Q2_K）・GQA KV キャッシュ・コンテキスト長から高精度に試算します。',
    specs: [
      {
        label: '主要オープン LLM 10種のプリセット',
        value: '実レイヤー数・隠れ層次元・GQA 比率・MoE アクティブパラメータを内蔵し、カスタム構成にも対応',
      },
      {
        label: '重み・KV キャッシュ・実行時メモリの可視化',
        value: 'FP32〜Q2_K 量子化と FP16/Q8/Q4 KV キャッシュ精度ごとの消費内訳をバーと数値で表示',
      },
      {
        label: 'GPU / Apple Silicon 互換性＆速度試算',
        value: 'RTX 4060〜5090、A100/H100、M4/M3 Ultra での単体可否・必要枚数・帯域幅ベース推定 tok/s を算出',
      },
      {
        label: '量子化レベル比較＆Markdown レポート',
        value: '全量子化レベルを一覧比較しクリックで即切替、構成メモを Markdown でコピー可能',
      },
    ],
  },
}

export default guide
