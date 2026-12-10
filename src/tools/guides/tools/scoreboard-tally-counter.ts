import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Track scores for board games, trivia nights, classroom quizzes, or sports matches with a fast multi-team scoreboard and tally counter. Supports instant +1/+2/+5/-1 buttons, keyboard shortcuts (1–9), target score progress bars, undo history, Web Audio chimes, and CSV export.',
    specs: [
      {
        label: 'Multi-Team & Editable Cards',
        value: 'Add, rename, or remove unlimited teams/players with color-coded cards, leader crown badge, and optional live rank sorting',
      },
      {
        label: 'Keyboard & Audio Feedback',
        value: 'Press 1–9 to add a point or Shift+1–9 to subtract, paired with toggleable offline Web Audio click and win fanfare chimes',
      },
      {
        label: 'Target Score & Undo Log',
        value: 'Set an optional winning target with visual progress bars, full round history log, and multi-step undo',
      },
      {
        label: 'Auto-Saved & CSV Export',
        value: 'Persists your current match in browser localStorage and exports final standings to CSV in one click',
      },
    ],
  },
  'zh-CN': {
    summary:
      '桌游、团建问答、课堂分组与球赛通用的多队伍实时计分板与极简计数器。支持 +1/+2/+5/-1 快速计分、键盘数字键 1–9 快捷键加减分、目标分进度条与获胜提示、多步撤销、离线 Web Audio 音效与 CSV 战绩导出。',
    specs: [
      {
        label: '多队伍自由管理与实时排行',
        value: '随时增删改名任意数量队伍/选手，彩色色条区分，支持一键按当前得分实时排序与领先皇冠高亮',
      },
      {
        label: '键盘快捷键与合成音效',
        value: '按数字键 1–9 即可秒速加分（Shift+1–9 扣分），内置可开关的离线 Web Audio 清脆点击音与达标欢呼音',
      },
      {
        label: '目标分进度与撤销流水',
        value: '可设置获胜目标分并实时展示进度条，记录每笔加减分时间流水，支持连续撤销误操作',
      },
      {
        label: '自动本地保存与 CSV 导出',
        value: '当前比赛比分自动保存在浏览器 localStorage，刷新页面不丢失，赛后一键导出 CSV 排名表',
      },
    ],
  },
  ja: {
    summary:
      'ボードゲーム・クイズ大会・授業・スポーツに使えるマルチチーム得点板＆カウンター。+1/+2/+5/-1 ボタンと 1〜9 キー操作、目標スコア進捗バー、取り消し履歴、オフライン効果音、CSV 書き出しをすべてブラウザ内で完結します。',
    specs: [
      {
        label: '柔軟なチーム管理＆順位表示',
        value: 'チーム／プレイヤーの追加・名前編集・削除に対応し、リアルタイム順位ソートとトップ強調表示が可能',
      },
      {
        label: 'キーボード操作＆合成サウンド',
        value: '1〜9 キーで +1、Shift+1〜9 で -1 を素早く操作でき、オン／オフ可能な Web Audio 効果音を搭載',
      },
      {
        label: '目標スコア＆履歴・取り消し',
        value: '任意の目標スコアと達成バナー、直近のスコア履歴ログ、直前の操作取り消しに対応',
      },
      {
        label: 'ローカル自動保存＆CSV 出力',
        value: '進行中のスコアはブラウザの localStorage に自動保存され、最終順位をワンクリックで CSV 出力可能',
      },
    ],
  },
}

export default guide
