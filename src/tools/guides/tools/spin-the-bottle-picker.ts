import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Spin an interactive SVG glass bottle, brass compass, studio arrow, or fountain pen around a customizable 2–16 seat circle powered by CSPRNG. Supports weighted seats, no-repeat elimination, opposite-seat pairing, editable prompt decks, Web Audio ticks, and CSV export.',
    specs: [
      {
        label: 'CSPRNG-Backed Inertia Physics',
        value: 'Every outcome is chosen with crypto.getRandomValues() before animating smooth quintic deceleration and Web Audio pass-through ticks',
      },
      {
        label: '4 Pointer Skins & Weighted Radial Sectors',
        value: 'Switch between Emerald Bottle, Brass Compass, Studio Arrow, and Fountain Pen, with optional Name * weight proportional sectors',
      },
      {
        label: 'Opposite-Seat Pairing & Prompt Cards',
        value: 'Simultaneously highlight tip-selected speaker and 180°-opposite partner while drawing from customizable standup, retro, or party decks',
      },
      {
        label: 'No-Repeat Elimination & Fairness Log',
        value: 'Toggle elimination mode to cycle through every participant once, inspect hit-rate bars, and export round-by-round CSV logs',
      },
    ],
  },
  'zh-CN': {
    summary:
      '基于 CSPRNG 真随机与平滑惯性动画的互动圆桌转瓶子抽签台。支持 2–16 个自定义/加权席位、4 款拟物指针外观、对向双人配对（瓶口→瓶底）、不重复淘汰模式、联动题卡抽取、Web Audio 音效以及完整 CSV 日志导出。',
    specs: [
      {
        label: 'CSPRNG 公平随机与物理惯性减速',
        value: '底层采用 crypto.getRandomValues() 决定落点，叠加五次方缓动旋转动画与 Web Audio 扫过节拍音效',
      },
      {
        label: '4 种指针皮肤与加权扇区圆桌',
        value: '支持复古绿玻璃瓶、黄铜罗盘、霓虹箭头与钢笔指针，并可用“名称 * 权重”语法按比例分配席位弧度',
      },
      {
        label: '对向双人配对 + 场景题卡联动',
        value: '一次旋转同时选出瓶口主发言人与 180° 瓶底搭档，内置站会、复盘、聚会真心话与午餐决策预设题库',
      },
      {
        label: '不重复淘汰与命中分布统计',
        value: '支持轮流不重复淘汰抽签、实时查看各席位命中占比条，并支持一键复制或导出 CSV 抽签日志',
      },
    ],
  },
  ja: {
    summary:
      'CSPRNG 乱数と滑らかな慣性減速アニメーションで回すインタラクティブ円卓ボトルスピン。2〜16席の重み付け対応、4種のポインター外観、対角ペアリング、重複なし除外モード、お題カード同時抽選、CSV 出力を備えています。',
    specs: [
      {
        label: 'CSPRNG 公平抽選＆慣性スピン演出',
        value: 'crypto.getRandomValues() で unbiased に当選を決定し、滑らかな減速回転と Web Audio ティック音を再生',
      },
      {
        label: '4種類のポインター＆重み付き円卓',
        value: 'ガラス瓶・真鍮コンパス・アロー・万年筆の切り替えと「名前 * 重み」形式による面積比カスタムに対応',
      },
      {
        label: '対角ペアリング＆お題デッキ連動',
        value: '先端と180°反対側のペアを同時抽出し、朝会・振り返り・パーティー用お題カードをそのまま表示',
      },
      {
        label: '重複除外モード＆履歴 CSV エクスポート',
        value: '全員が一巡するまで重複しない除外モードと当選比率グラフ、ラウンド別 CSV 出力に対応',
      },
    ],
  },
}

export default guide
