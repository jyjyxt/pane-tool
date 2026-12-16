import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Interactive arcade claw machine and gashapon capsule raffle powered by CSPRNG. Aim manually with keyboard arrows or trigger weighted auto-aim grabs with pendulum claw physics, rarity-coded capsules, elimination mode, sound effects, and CSV/Markdown winner logs.',
    specs: [
      {
        label: 'CSPRNG Weighted Capsule Draw',
        value: 'Uses crypto.getRandomValues() with optional per-item weights (Name * 3) and automatic gold/violet rarity capsule tiers',
      },
      {
        label: 'Manual & Auto-Aim Arcade Controls',
        value: 'Move the gantry via Left/Right keys and drop with Spacebar, or run one-click weighted auto-aim grabs on a 60fps canvas',
      },
      {
        label: 'Elimination & Refill Workflow',
        value: 'Toggle non-repeating removal after each catch and refill the entire capsule bin in one click for multi-round events',
      },
      {
        label: 'Web Audio FX & Exportable Log',
        value: 'Synthesizes retro arcade tones locally with instant mute toggle, plus timestamped CSV and Markdown winner exports',
      },
    ],
  },
  'zh-CN': {
    summary:
      '基于浏览器加密随机数的街机抓娃娃机与扭蛋抽奖工具：支持键盘方向键手动瞄准或权重自动抓蛋、摆锤抓爪物理动画、稀有度分层扭蛋、不重复淘汰模式、复古音效以及 CSV/Markdown 获奖记录导出。',
    specs: [
      {
        label: 'CSPRNG 加密加权抽选',
        value: '基于 crypto.getRandomValues() 支持按项设置权重（名称 * 3），低权重稀有奖项自动装入金/紫稀有扭蛋',
      },
      {
        label: '手动操控与自动瞄准双模式',
        value: '支持 ←/→ 方向键移动天车与空格键下爪，或一键触发自动瞄准抓取，60fps Canvas 丝滑呈现摆爪与掉蛋动画',
      },
      {
        label: '不重复淘汰与一键补蛋',
        value: '支持开启抓中后移出奖池（适合年会与课堂点名），并可随时一键补满全部扭蛋开启新一轮',
      },
      {
        label: '本地合成音效与榜单导出',
        value: '内置 Web Audio 街机提示音与静音开关，完整记录每轮出货时间与等级，支持一键复制 Markdown 或导出 CSV',
      },
    ],
  },
  ja: {
    summary:
      '暗号乱数で動く対話型クレーンゲーム＆ガチャ抽選ツール。キーボード操作による手動狙い・重み付きオートキャッチの両対応に加え、振り子物理アーム、レア度別カプセル、重複除外モード、効果音、CSV／Markdown ログ書き出しを備えます。',
    specs: [
      {
        label: 'CSPRNG 重み付きカプセル抽選',
        value: 'crypto.getRandomValues() と項目別重み指定（景品名 * 3）に対応し、希少項目をゴールド／パープルカプセルで可視化',
      },
      {
        label: '手動操作＆オート狙いの2モード',
        value: '矢印キーと Space キーでクレーンを操作して下ろすことも、ワンクリックで重み付き自動キャッチすることも可能',
      },
      {
        label: '重複除外＆ワンクリック補充',
        value: '獲得済みの景品を自動でプールから外す設定や、カプセルの一括補充でイベント・配信の連続抽選に最適',
      },
      {
        label: 'Web Audio 効果音＆履歴出力',
        value: 'ローカル合成のアーケード効果音とミュート切替に加え、時刻付き獲得履歴を Markdown コピー・CSV 出力可能',
      },
    ],
  },
}

export default guide
