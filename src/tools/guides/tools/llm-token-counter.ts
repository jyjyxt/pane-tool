import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Local LLM token counter and API cost estimator for prompts, CJK/English text, JSON, and source code. Compare context window utilization and batch input/output pricing across GPT-4o, Claude, Gemini 2.5, DeepSeek, or custom $/1M rates.',
    specs: [
      {
        label: 'BPE-Calibrated Local Estimation',
        value: 'Separates Latin words, CJK runs, numbers, and code punctuation to approximate modern o200k/cl100k token counts offline',
      },
      {
        label: 'Multi-Model Cost Matrix',
        value: 'Compares context window usage bars, per-call input cost, and batch input+output spend across 8 popular LLMs',
      },
      {
        label: 'Custom Rate Calculator',
        value: 'Enter any custom input/output $/1M pricing, expected output length, and request count for instant budgeting',
      },
      {
        label: 'Color-Coded Segment Preview',
        value: 'Inspect how prompts break down into Latin, CJK, numeric, and code segments without uploading sensitive prompts',
      },
    ],
  },
  'zh-CN': {
    summary:
      '纯本地运行的大模型 Token 用量估算与 API 成本计算器。区分中英文、数字与代码符号进行 BPE 校准估算，一屏对比 GPT-4o、Claude、Gemini 2.5、DeepSeek 等主流模型的上下文窗口占比与批量调用费用。',
    specs: [
      {
        label: '中英混合与代码 BPE 校准估算',
        value: '分别建模英文词、中日韩汉字、数字与代码符号，离线近似现代 o200k/cl100k 分词器 Token 数量',
      },
      {
        label: '主流大模型上下文与费用对照表',
        value: '实时展示 8 款常用模型的上下文占比进度条、单次输入费用与按请求次数放大的批量总成本',
      },
      {
        label: '自定义单价与输出长度试算',
        value: '支持自由设置预期输出 Token 数、批量请求数及自定义输入/输出 $/1M 费率',
      },
      {
        label: '敏感 Prompt 零外泄',
        value: '全程浏览器本地计算并可视化分词切块，无需向任何第三方 API 上传企业提示词或代码',
      },
    ],
  },
  ja: {
    summary:
      'プロンプト・日本語/英語テキスト・JSON・ソースコードの推定トークン数と API 料金をブラウザ内で即座に試算するツール。GPT-4o・Claude・Gemini 2.5・DeepSeek のコンテキスト使用率とバッチ費用を一括比較できます。',
    specs: [
      {
        label: '日本語・英語・コード対応のローカル推定',
        value: '英単語・CJK 文字・数値・記号を区別して o200k / cl100k 相当のトークン数をオフライン近似',
      },
      {
        label: '主要 LLM コスト比較マトリクス',
        value: '8 つの代表的モデルについてコンテキスト窓使用率・単発入力コスト・バッチ合計費用を一覧表示',
      },
      {
        label: 'カスタム単価シミュレーション',
        value: '想定出力トークン数・リクエスト回数・任意の $/1M 単価を入力して柔軟に予算試算',
      },
      {
        label: '機密プロンプトも安心のローカル処理',
        value: '社外秘のドキュメントやコード片を外部送信せず安全にトークン数を見積もれます',
      },
    ],
  },
}

export default guide
