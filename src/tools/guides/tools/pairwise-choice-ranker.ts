import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Turn indecisive lists into clear, ordered priorities through fast 1v1 pairwise duels completely locally in your browser. Choose between Exact Merge-Sort for a mathematically guaranteed total order in O(n log n) picks, Adaptive Elo Arena with Swiss closest-rating pairing and live ratings, or CSPRNG Random Knockout for an instant single-elimination bracket—complete with keyboard shortcuts, coin-flip tie-breakers, full undo history, and vector SVG / 2× PNG podium card exports.',
    specs: [
      {
        label: '3 True Ranking Algorithms',
        value:
          'Exact interactive Merge-Sort (guaranteed total order in minimal O(n log n) comparisons with live min/max remaining bounds), Adaptive Elo Arena (base 1500, K=32, Swiss closest-rating pairing, tie support & endless mode), and CSPRNG Single-Elimination Knockout with automatic bye handling in n − 1 duels',
      },
      {
        label: 'Tactile 1v1 Duel Arena & Keyboard Flow',
        value:
          'High-contrast side-by-side Choice Cards supporting ←/A/1 (Left), →/D/2 (Right), ↓/T (Tie in Elo), Space/R (animated CSPRNG coin-flip tie-breaker), and Z/Ctrl+Z lossless multi-step Undo across all three modes',
      },
      {
        label: 'Flexible List Setup & Presets',
        value:
          'One-per-line input with live item count and comparison estimates, case-insensitive deduplication, unbiased CSPRNG Fisher-Yates shuffle, local TXT/CSV import, and four ready-to-play trilingual presets',
      },
      {
        label: 'Podium Visuals & Offline Exports',
        value:
          'Interactive Top-3 Podium and ranked leaderboard with win-rate bars, plus one-click exports for crisp vector SVG Podium Cards, 2× high-DPI Canvas PNG images, Markdown tables, plain ranked lists, and CSV files',
      },
    ],
  },
  'zh-CN': {
    summary:
      '纯浏览器本地运行的两两对决排序工坊，用直觉化的 1v1 二选一快速消除选择困难。支持精确归并排序（以最少 O(n log n) 次比较得出严格全序）、自适应 Elo 积分竞技场（瑞士轮相近分匹配、实时榜单与平局支持）以及 CSPRNG 随机单败淘汰赛（自动轮空，n − 1 局决出冠军），并配备键盘快捷键、真随机抛硬币破局、无损多步撤销与矢量 SVG / 2× 高清 PNG 领奖台卡片导出。',
    specs: [
      {
        label: '三种真实排序与淘汰算法',
        value:
          '精确归并排序（严格全序、动态计算剩余最少/最多比较次数）、自适应 Elo 竞技场（初始 1500 分、K=32、瑞士轮相近积分匹配与无限加赛），以及 CSPRNG 单败淘汰赛（标准轮空分配，恰好 n − 1 场决出冠军）',
      },
      {
        label: '高响应 1v1 对决台与全键盘操控',
        value:
          '左右高对比选择卡片，支持 ←/A/1（选左）、→/D/2（选右）、↓/T（Elo 平局）、Space/R（CSPRNG 动画抛硬币裁决）与 Z/Ctrl+Z 全模式无损多步撤销及完整对局日志',
      },
      {
        label: '便捷清单整理与多语言预设',
        value:
          '逐行输入并实时估算比较次数，支持一键去重、密码学真随机洗牌（crypto.getRandomValues）、本地 TXT/CSV 导入，内置晚餐、周末活动、产品功能优先级与电影之夜四组预设',
      },
      {
        label: '前三领奖台与多格式本地导出',
        value:
          '自动生成 Top-3 领奖台与完整胜率排行榜，支持纯离线一键导出矢量 SVG 领奖台卡片、Canvas 2× 高清 PNG 图片，以及复制或下载 Markdown 表格、纯文本榜单与 CSV 数据',
      },
    ],
  },
  ja: {
    summary:
      '迷いやすい候補リストを直感的な 1 対 1 の二択バトルで明確に順位付けする完全ローカル型ペアワイズ比較ツールです。最小限の O(n log n) 回で厳密な全順序を求める「厳密マージソート」、スイス式近接レート対戦でリアルタイム更新する「適応型 Elo アリーナ」、自動シード・不戦勝対応の「CSPRNG ランダムノックアウト」の 3 方式を搭載し、キーボード操作・コイントス・無制限アンドゥ・SVG / 2× PNG 表彰台カード書き出しに対応します。',
    specs: [
      {
        label: '3 種の本格ランキングアルゴリズム',
        value:
          '厳密マージソート（O(n log n) 最小比較で完全順位を保証、残り回数の下限/上限をリアルタイム算出）、適応型 Elo アリーナ（初期 1500・K=32・引き分け対応・エンドレス継続可）、CSPRNG 単一敗退トーナメント（自動不戦勝処理、n − 1 戦で優勝決定）',
      },
      {
        label: '快適な 1v1 アリーナ＆キーボード操作',
        value:
          '視認性の高い左右選択カードに加え、←/A/1（左）、→/D/2（右）、↓/T（Elo 引き分け）、Space/R（CSPRNG コイントス自動裁定）、Z/Ctrl+Z（全モード完全アンドゥ）および対戦履歴ログを完備',
      },
      {
        label: 'リスト編集ツール＆4 種のプリセット',
        value:
          '1 行 1 項目の入力で件数と推定対戦数を即座に計算。重複除去、crypto.getRandomValues による偏りのないシャッフル、TXT/CSV 読み込み、今夜の夕食・週末プラン・機能優先度・映画ジャンルの 4 プリセットを収録',
      },
      {
        label: '表彰台ビジュアル＆オフライン書き出し',
        value:
          'トップ 3 表彰台と勝率バー付きフル順位表を表示し、鮮明なベクター SVG 表彰台カード、2× 高解像度 Canvas PNG 画像、Markdown 表、プレーン順位リスト、CSV を完全ローカルで保存・コピー可能',
      },
    ],
  },
}

export default guide
