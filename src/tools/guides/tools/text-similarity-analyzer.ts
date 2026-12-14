import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Measure quantitative similarity between two texts locally with Cosine Similarity, Jaccard Index, Sørensen–Dice, N-Gram shingle overlap, Levenshtein edit similarity, and side-by-side matched phrase highlighting.',
    specs: [
      {
        label: '5 Quantitative Similarity Metrics',
        value: 'Computes TF Cosine Similarity, Jaccard Index, Sørensen–Dice, 2/3/4-Gram Overlap, and normalized token Levenshtein similarity simultaneously',
      },
      {
        label: 'CJK & Latin Hybrid Tokenizer',
        value: 'Handles English words alongside Chinese, Japanese, and Korean characters cleanly with optional case, punctuation, and stopword filtering',
      },
      {
        label: 'Side-by-Side Overlap Highlighter',
        value: 'Highlights exact shared N-gram passages directly inside both documents to pinpoint paraphrasing or duplication',
      },
      {
        label: 'Vocabulary Breakdown & Markdown Report',
        value: 'Lists top shared terms plus words exclusive to each draft and generates a copy-ready Markdown audit summary',
      },
    ],
  },
  'zh-CN': {
    summary:
      '纯本地文本相似度与查重分析工具：同步计算余弦相似度、Jaccard、Sørensen–Dice、N-Gram 重合率与编辑距离相似度，支持中英日韩混合分词、重合短语双栏高亮及 Markdown 报告导出。',
    specs: [
      {
        label: '五大定量相似度指标同屏评估',
        value: '实时计算 TF 余弦相似度、杰卡德系数、Dice 系数、2/3/4-Gram 切片重合率与词元 Levenshtein 编辑相似度',
      },
      {
        label: '中英日韩智能混合分词',
        value: '英文按词切分、中日韩按字切分，支持忽略大小写、忽略标点与中英文停用词过滤开关',
      },
      {
        label: '重合片段双栏可视化高亮',
        value: '在两段文本中直接标出共同出现的连续 N-Gram 短语，快速定位洗稿、复用或大模型输出漂移区域',
      },
      {
        label: '高频共有词 / 独有词与报告导出',
        value: '对比双方高频共享词与各自独有词汇，并一键复制结构化 Markdown 查重报告',
      },
    ],
  },
  ja: {
    summary:
      '2 つの文章の類似度を完全ローカルで定量分析。コサイン類似度・Jaccard・Dice・N-Gram 重複率・編集距離類似度を同時算出し、一致フレーズの並列ハイライトと Markdown レポートを生成します。',
    specs: [
      {
        label: '5 種類の定量類似度スコア',
        value: 'TF コサイン類似度、Jaccard 係数、Sørensen–Dice、2/3/4-Gram 重複率、トークン編集距離類似度を即座に表示',
      },
      {
        label: '欧文＋CJK ハイブリッド分割',
        value: '英語の単語単位と日本語・中国語の文字単位を適切に扱い、大文字小文字・句読点・ストップワード除外に対応',
      },
      {
        label: '一致 N-Gram フレーズの並列ハイライト',
        value: '両文書に共通する連続フレーズを色付けし、リライト箇所や重複部分をひと目で確認',
      },
      {
        label: '共通語彙・固有語彙＆レポート出力',
        value: '頻出共通語と片方のみに出現する語彙を一覧化し、共有用 Markdown レポートをワンクリックコピー',
      },
    ],
  },
}

export default guide
