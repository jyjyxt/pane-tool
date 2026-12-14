import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Generate fair randomized seating charts for classrooms, workshops, weddings, and team dinners — with keep-apart and keep-together constraint solving, VIP seat pinning, click-to-swap editing, and CSV/Markdown export.',
    specs: [
      {
        label: 'Classroom Grid & Round Tables',
        value: 'Switch effortlessly between Rows × Columns grids with a front podium marker or grouped round banquet tables',
      },
      {
        label: 'Keep-Apart & Keep-Together Constraint Solver',
        value: 'Specify pairs who should not sit adjacent/at the same table or pairs who should stay together; the solver searches up to 450 shuffles for zero conflicts',
      },
      {
        label: 'Pin Seats & Click-to-Swap',
        value: 'Lock VIP or front-row seats before re-shuffling, and click any two seats to swap them manually anytime',
      },
      {
        label: 'CSV & Markdown Table Export',
        value: 'Download UTF-8 BOM CSV spreadsheets for Excel or copy formatted Markdown tables straight into docs and chat',
      },
    ],
  },
  'zh-CN': {
    summary:
      '面向教室排座、工作坊分组、婚礼圆桌与团建聚餐的随机座位表规划器：内置「避开相邻」与「安排同组」约束求解器，支持固定指定座位、点击两座互换及一键导出 CSV / Markdown 表格。',
    specs: [
      {
        label: '教室行列与圆桌分组双布局',
        value: '自由配置讲台行列网格（行 × 列）或圆桌/小组桌模式（桌数 × 每桌人数）',
      },
      {
        label: '避开相邻与安排同组约束求解',
        value: '支持批量填写「不要相邻/同桌」与「尽量相邻/同桌」人员对，本地多轮智能求解并实时报告冲突数',
      },
      {
        label: '座位锁定与手动点击互换',
        value: '锁定特定嘉宾或前排座位使其在重新随机时保持不动，任意点击两个座位即可快速微调互换',
      },
      {
        label: '一键导出 CSV 与 Markdown',
        value: '导出带 UTF-8 BOM 的 Excel 兼容 CSV 文件，或复制排版整齐的 Markdown 座位表直接分享',
      },
    ],
  },
  ja: {
    summary:
      '教室の席替え、ワークショップ、懇親会・披露宴の円卓配置に最適なランダム座席表ジェネレーター。「離す」「隣にする」制約ソルバー、指定席ロック、2席クリック交換、CSV / Markdown 出力に対応します。',
    specs: [
      {
        label: '教室グリッド＆円卓テーブル切替',
        value: '黒板・ステージ付きの行×列グリッドと、グループ別の円卓テーブル配置をワンクリック切替',
      },
      {
        label: '離す・同卓にする制約ソルバー',
        value: '避けたいペアや近くにしたいペアを指定すると、ローカルで最大450回探索し競合ゼロ配置を提案',
      },
      {
        label: '指定席固定＆クリック入れ替え',
        value: '鍵アイコンで固定した席を保ったまま再シャッフルでき、任意の2席クリックで手動微調整も可能',
      },
      {
        label: 'CSV・Markdown 書き出し対応',
        value: 'Excel 対応 UTF-8 BOM CSV のダウンロードや、ドキュメント貼り付け用 Markdown 表コピーに対応',
      },
    ],
  },
}

export default guide
