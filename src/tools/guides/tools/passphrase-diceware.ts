import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Generate cryptographically random, easy-to-remember Diceware passphrases locally using Web Crypto rejection sampling. Customize word count (3–12), separators, capitalization style, and optional digits or symbols while inspecting exact Shannon entropy bits and offline brute-force crack-time estimates.',
    specs: [
      {
        label: 'Unbiased Web Crypto CSPRNG',
        value: 'Uses window.crypto.getRandomValues() with modulo-bias-free rejection sampling across a 256-word high-clarity dictionary',
      },
      {
        label: 'Flexible Formatting',
        value: 'Choose 3–12 words, custom separators (-, ., _, space, none, random symbol), casing styles, and optional digits/symbols',
      },
      {
        label: 'Entropy & Crack-Time Audit',
        value: 'Computes exact entropy bits and estimates offline crack duration against a 10 billion guesses/second GPU cluster',
      },
      {
        label: 'Batch Generation',
        value: 'Generate up to 30 passphrases at once with simulated Diceware roll badges and one-click copy',
      },
    ],
  },
  'zh-CN': {
    summary:
      '基于浏览器 Web Crypto 密码学真随机的 Diceware 高熵易记短语密码生成器。采用无模偏差拒绝采样算法，可自由设定 3–12 个单词、分隔符、大小写及随机数字/符号注入，实时计算信息熵比特数与百亿次/秒离线破解预估耗时。',
    specs: [
      {
        label: 'Web Crypto 无偏真随机',
        value: '通过 window.crypto.getRandomValues() 配合拒绝采样抽取易拼写高区分度词库，彻底杜绝模偏差',
      },
      {
        label: '高度可定制格式',
        value: '支持 3–12 词长度调节、多种分隔符（连字符/点/下划线/空格/随机符号）、大小写模式与数字/符号附加',
      },
      {
        label: '实时熵值与抗破解评估',
        value: '精准计算当前组合的安全信息熵比特数，并按 100 亿次/秒离线算力估算破解所需年限',
      },
      {
        label: '批量备选一键复制',
        value: '支持单次生成多达 30 条高熵短语密码并附带模拟掷骰编码，全程离线零上传',
      },
    ],
  },
  ja: {
    summary:
      'Web Crypto の棄却サンプリングを用いて、覚えやすく強固な Diceware パスフレーズをローカル生成するツール。単語数（3〜12語）・区切り文字・大文字小文字・数字や記号の挿入を自在に設定し、正確なエントロピーとオフライン解読推定時間を算出します。',
    specs: [
      {
        label: '偏りのない Web Crypto 乱数',
        value: 'window.crypto.getRandomValues() と棄却サンプリングにより、タイプしやすい厳選辞書から均一に抽出',
      },
      {
        label: '柔軟なフォーマット設定',
        value: '単語数・区切り記号・大文字ルール・2桁数字やランダム記号の追加を組み合わせて生成可能',
      },
      {
        label: 'エントロピー＆強度評価',
        value: '構成に応じた正確なエントロピービット数と、毎秒100億回試行想定での解読時間をリアルタイム表示',
      },
      {
        label: '一括生成＆コピー',
        value: '最大30件の候補をまとめてローカル生成でき、サーバーへの送信は一切行いません',
      },
    ],
  },
}

export default guide
