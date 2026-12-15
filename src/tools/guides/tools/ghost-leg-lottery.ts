import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Run fair 1-to-1 Ghost Leg (Amidakuji) ladder lotteries for 2–12 participants locally in your browser with CSPRNG rung generation, manual rung editing, curtain suspense mode, animated multi-path tracing, Web Audio feedback, and Markdown/CSV export.',
    specs: [
      {
        label: 'Mathematically Bijective Matching',
        value: 'Every vertical lane maps cleanly to a unique bottom outcome with zero collisions, powered by Web Crypto CSPRNG rung placement',
      },
      {
        label: 'Animated Single or Simultaneous Trace',
        value: 'Click any participant pill to trace their glowing ladder path at 0.6×–3× speed, or reveal all pairings at once',
      },
      {
        label: 'Manual Rung Editor & Curtain Mode',
        value: 'Click directly between vertical rails to add or remove horizontal rungs, and toggle Curtain or Hidden Outcomes for live-stream suspense',
      },
      {
        label: 'Quick Presets & Export',
        value: 'Includes Coffee Run, Party Prizes, Chore Rotation, and Presentation Order templates plus one-click Markdown and CSV result export',
      },
    ],
  },
  'zh-CN': {
    summary:
      '支持 2–12 人的在线画鬼脚 / 爬梯子抽签工具：基于 Web Crypto CSPRNG 随机生成横杠，支持手动点击增删横杠、遮幕悬念模式、单人或全员动画路径追踪、实时音效反馈与 Markdown / CSV 导出。',
    specs: [
      {
        label: '严格 1 对 1 双射公平机制',
        value: '画鬼脚天然保证每个参与者映射到唯一不重复的结果，并采用浏览器加密随机数均匀生成横杠',
      },
      {
        label: '单人追踪与全员同步揭晓',
        value: '点击任意顶部参与者即可按 0.6×–3× 速度高亮追踪下落轨迹，或一键「全部揭晓」查看所有配对',
      },
      {
        label: '手动增删横杠与遮幕悬念模式',
        value: '开启编辑模式后可直接点击画布自由增减横杠，亦可隐藏中间横杠或底部结果提升派对直播仪式感',
      },
      {
        label: '场景模板与结果导出',
        value: '内置请喝奶茶、派对奖品、家务值日与分享顺序模板，支持一键复制 Markdown 表格或导出 CSV',
      },
    ],
  },
  ja: {
    summary:
      '2〜12 人対応のブラウザ完結あみだくじツール。Web Crypto CSPRNG による公平な横線生成、盤面クリックでの手動横線編集、目隠しモード、アニメーショントレース、効果音、Markdown / CSV 書き出しに対応します。',
    specs: [
      {
        label: '厳密な 1 対 1 対応（全単射）',
        value: '重複や漏れが絶対に起きないあみだくじ構造を暗号論的乱数で自動生成し、横線密度も 3 段階で調整可能',
      },
      {
        label: '個別トレース＆全員一斉発表',
        value: '上部の参加者をクリックして 0.6×〜3× 速度で軌跡をアニメーション表示、全員まとめて発表にも対応',
      },
      {
        label: '手動横線編集＆目隠しサスペンス',
        value: '縦線の間をクリックして横線を自由に追加・削除でき、途中の横線や下部の景品を隠す演出モードも搭載',
      },
      {
        label: '定番プリセット＆結果出力',
        value: 'コーヒー奢り・パーティー景品・当番決め・発表順テンプレートを備え、結果を Markdown / CSV で保存可能',
      },
    ],
  },
}

export default guide
