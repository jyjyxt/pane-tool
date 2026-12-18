import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Perform true 3-way line merges across Base, Ours, and Theirs or paste raw Git conflict files (2-way and diff3 markers) to resolve conflicts interactively hunk by hunk. Auto-merges non-overlapping and identical edits, supports inline manual editing, and exports clean merged files or Git conflict markers 100% locally.',
    specs: [
      {
        label: 'True Diff3 3-Way Merge Engine',
        value: 'Aligns Base → Ours and Base → Theirs edits to automatically merge single-sided and identical changes while isolating genuine conflicts',
      },
      {
        label: 'Git Conflict File Importer (2-Way & diff3)',
        value: 'Paste files containing <<<<<<< / ||||||| / ======= / >>>>>>> markers to reconstruct Base, Ours, Theirs, and branch labels for instant resolution',
      },
      {
        label: 'Interactive Hunk-by-Hunk Workbench',
        value: 'Filter by conflicts or auto-merges, jump between unresolved hunks, apply 1-click choices (Ours, Theirs, Both, Base), or hand-edit inline',
      },
      {
        label: 'Clean & Conflict-Marker Export',
        value: 'Preview live merged output as a clean file or 2-way/diff3 Git markers, ignore trailing whitespace, and copy or download with a custom filename',
      },
    ],
  },
  'zh-CN': {
    summary:
      '基于真正的三方行级合并（Diff3）算法，对比 Base、Ours 与 Theirs 或直接导入原始 Git 冲突文件（兼容标准双段及 diff3 带 ||||||| 标记），按变更块逐个可视化解决冲突。自动合并无冲突及同向修改，支持行内手工编辑与本地一键导出。',
    specs: [
      {
        label: '真三方 Diff3 行级合并引擎',
        value: '分别计算 Base → Ours 与 Base → Theirs 的变更区间，自动合并单侧修改与双方一致改动，精准定位重叠冲突块',
      },
      {
        label: 'Git 冲突文件一键解析导入',
        value: '支持粘贴含 <<<<<<< / ||||||| / ======= / >>>>>>> 标记的冲突源码，自动还原 Base/Ours/Theirs 与分支标签并直达消解面板',
      },
      {
        label: '交互式逐块冲突消解工作台',
        value: '支持按全部/仅冲突/仅自动合并筛选、一键跳转下一处未解冲突、批量或单块采纳 Ours/Theirs/双方/Base，以及块内手工改写',
      },
      {
        label: '实时合并预览与多格式导出',
        value: '可在干净合并结果与 2-way / diff3 Git 冲突标记视图间切换，支持忽略行尾空白、自定义文件名下载或一键复制',
      },
    ],
  },
  ja: {
    summary:
      'Base・Ours・Theirs の本格的な 3-Way マージ（Diff3）を実行し、生の Git コンフリクトファイル（2-way および diff3 マーカー両対応）も取り込んでハンク単位で対話的に解消できるワークベンチです。片側変更や同一変更を自動マージし、インライン手編集とローカル書き出しに対応します。',
    specs: [
      {
        label: '本格 Diff3 3-Way マージエンジン',
        value: 'Base → Ours と Base → Theirs の差分領域を突き合わせ、非重複変更や同一修正を自動統合しつつ真の競合だけを抽出',
      },
      {
        label: 'Git コンフリクトファイル取り込み',
        value: '<<<<<<< / ||||||| / ======= / >>>>>>> を含むファイルを解析し、Base・Ours・Theirs とブランチ名を自動復元して即座に解消画面へ移動',
      },
      {
        label: 'ハンク単位の対話型コンフリクト解消',
        value: '競合のみ・自動マージのみフィルタ、未解消ジャンプ、Ours/Theirs/両方/Base のワンクリック選択、およびインライン手動編集に対応',
      },
      {
        label: 'ライブ出力切替＆ファイルエクスポート',
        value: 'クリーンなマージ結果と 2-way / diff3 マーカー出力を即時切替でき、行末空白の無視・コピー・任意ファイル名ダウンロードが可能',
      },
    ],
  },
}

export default guide
