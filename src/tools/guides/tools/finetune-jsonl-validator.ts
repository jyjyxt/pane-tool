import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Validate and convert LLM fine-tuning JSONL datasets 100% offline — auto-detect OpenAI Messages, ShareGPT, and Alpaca formats, audit JSON syntax, role alternation, empty replies, duplicates, and token limits, then export clean JSONL.',
    specs: [
      {
        label: 'Auto-Detects OpenAI, ShareGPT & Alpaca',
        value: 'Inspects mixed or single-format JSONL files supporting messages[], conversations[], and instruction/input/output schemas',
      },
      {
        label: 'Deep Training Quality Audit',
        value: 'Catches syntax errors, missing or empty assistant replies, broken user/assistant alternation, duplicate samples, and token overflows',
      },
      {
        label: 'Lossless Format Conversion',
        value: 'Convert your entire dataset cleanly between OpenAI Messages, ShareGPT, and Alpaca formats in one click',
      },
      {
        label: 'Export Clean Valid Rows Only',
        value: 'Filter out broken lines automatically and download a training-ready .jsonl file without uploading proprietary data',
      },
    ],
  },
  'zh-CN': {
    summary:
      '100% 离线运行的大模型微调数据集（JSONL）校验与格式互转工具：自动识别 OpenAI Messages、ShareGPT 与 Alpaca 格式，逐行审计语法错误、角色交替异常、空回复、重复样本与超长 Token，并支持一键清洗过滤与跨格式转换导出。',
    specs: [
      {
        label: '三大主流微调格式自动识别',
        value: '原生兼容 OpenAI messages[]、ShareGPT conversations[] 与 Alpaca instruction/output 结构',
      },
      {
        label: '多维度训练数据质量审计',
        value: '逐行检测 JSON 语法、空助手回复、连续同角色交替断裂、重复样本与超限 Token 样本',
      },
      {
        label: 'OpenAI ↔ ShareGPT ↔ Alpaca 互转',
        value: '一键把现有数据集无损转换为目标框架（OpenAI / LLaMA-Factory / Axolotl）所需格式',
      },
      {
        label: '纯本地隐私清洗导出',
        value: '支持自动剔除报错行仅导出干净合格样本，企业私有微调语料绝不外泄',
      },
    ],
  },
  ja: {
    summary:
      'LLM ファインチューニング用 JSONL データセットを完全オフラインで検証・相互変換。OpenAI Messages・ShareGPT・Alpaca 形式を自動判定し、構文・ロール交互・空応答・重複・トークン上限を監査してクリーン出力します。',
    specs: [
      {
        label: 'OpenAI / ShareGPT / Alpaca 自動判定',
        value: 'messages[]、conversations[]、instruction/output の3形式を自動認識・正規化',
      },
      {
        label: '行単位のデータ品質チェック',
        value: 'JSON 構文エラー、空のアシスタント応答、ロール交互違反、重複サンプル、トークン超過を検出',
      },
      {
        label: 'ワンクリック形式変換',
        value: 'OpenAI Messages ↔ ShareGPT ↔ Alpaca 間でデータセット全体を一括変換',
      },
      {
        label: '正常行のみ抽出して安全に保存',
        value: '機密データを外部送信せず、エラー行を除いた学習用 .jsonl をそのままダウンロード',
      },
    ],
  },
}

export default guide
