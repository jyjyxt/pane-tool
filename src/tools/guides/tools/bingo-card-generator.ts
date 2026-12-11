import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Batch-generate randomized 3×3, 4×4, or 5×5 Bingo cards from custom themes or classic 75-ball numbers, play interactively by stamping cells with live BINGO line detection, and export printable high-resolution PNG cards.',
    specs: [
      {
        label: 'Custom Themes & Classic 75-Ball',
        value: 'Paste your own entries, load built-in icebreaker/remote-meeting presets, or switch to standard B-I-N-G-O 1–75 column ranges',
      },
      {
        label: 'Batch Generation (1–20 Cards)',
        value: 'Generate up to 20 independently shuffled cards in one click with optional FREE center space and four print-ready color themes',
      },
      {
        label: 'Interactive Live Daubing',
        value: 'Click any cell on generated cards to stamp it during a live game — horizontal, vertical, and diagonal BINGO lines are counted automatically',
      },
      {
        label: 'Print & High-Res PNG Export',
        value: 'Download individual cards as sharp 900px Canvas PNGs or print the full batch directly from your browser',
      },
    ],
  },
  'zh-CN': {
    summary:
      '自定义主题与经典 75 球 Bingo 宾果卡批量生成器。支持 3×3/4×4/5×5 网格、自定义词条或内置破冰/远程会议词库、批量洗牌生成最多 20 张不重复卡片，支持在线点击打卡自动判赢与高清 PNG/打印导出。',
    specs: [
      {
        label: '自定义主题与经典 75 球双模式',
        value: '支持粘贴任意自定义词条或载入内置团队破冰/聚会词库，也可一键切换标准 B-I-N-G-O 1–75 数字规则',
      },
      {
        label: '一次批量洗牌 1–20 张卡',
        value: '自动随机打乱生成多张互不相同的宾果卡，支持自定义顶部标题、中心 FREE 格与四套印刷友好配色',
      },
      {
        label: '在线交互式点击打卡判赢',
        value: '可直接点击卡片格子盖章标记，实时自动统计横、竖、对角线完成的 BINGO 连线数',
      },
      {
        label: '高清 PNG 导出与直接打印',
        value: '支持单张卡片导出 900px 高清 PNG 图片，或直接调用浏览器打印整批卡片',
      },
    ],
  },
  ja: {
    summary:
      'カスタム単語リストや定番の75番ルールから 3×3・4×4・5×5 のビンゴカードを最大20枚まとめてランダム生成。画面上でクリックして穴あけ＆ビンゴ自動判定ができ、印刷や高解像度 PNG 保存にも対応します。',
    specs: [
      {
        label: 'カスタム単語＆75番クラシック両対応',
        value: '独自リストや内蔵アイスブレイク／リモート会議プリセットのほか、標準 B-I-N-G-O（1〜75）形式に切替可能',
      },
      {
        label: '最大20枚の一括シャッフル生成',
        value: 'タイトル、中央 FREE マス、4種類のカラーテーマを設定して重複しにくいカードをまとめて生成',
      },
      {
        label: 'クリックでリアルタイム穴あけ',
        value: '各マスをクリックしてスタンプでき、タテ・ヨコ・ナナメのビンゴ成立本数を自動カウント',
      },
      {
        label: 'PNG 書き出し＆ブラウザ印刷',
        value: '各カードを高精細 PNG として個別ダウンロード、または一覧をそのまま印刷可能',
      },
    ],
  },
}

export default guide
