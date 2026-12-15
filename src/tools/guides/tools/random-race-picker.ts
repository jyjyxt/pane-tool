import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Animated multi-lane random race picker powered by Web Crypto CSPRNG physics. Race 2–16 custom participants as ducks, marbles, rockets, or sprinters with live finish timing, podium rankings, elimination mode, sound effects, and Markdown/CSV export.',
    specs: [
      {
        label: 'Fair CSPRNG Multi-Lane Physics',
        value: 'Each lane receives cryptographically fair velocity bursts so every finish stays suspenseful up to the checkered line',
      },
      {
        label: '4 Visual Racer Themes & Pace Control',
        value: 'Switch between Rubber Ducks, Glass Marbles, Boost Rockets, and Track Sprinters with 4s sprint, 8s standard, or 14s suspense pacing',
      },
      {
        label: 'Winner Podium & Elimination Mode',
        value: 'Run single-heat winner draws or last-place elimination rounds with one-click removal of the final finisher',
      },
      {
        label: 'Photo-Finish Rankings & Export',
        value: 'Records exact millisecond finish times for every lane and exports full leaderboards as Markdown tables or CSV files',
      },
    ],
  },
  'zh-CN': {
    summary:
      '基于 Web Crypto 加密随机数的多赛道动态竞速抽签工具：支持 2–16 位参赛者化身小黄鸭、彩色弹珠、火箭或短跑健将同场冲线，附终点榜单、末位淘汰模式、Web Audio 音效及 Markdown/CSV 成绩导出。',
    specs: [
      {
        label: '加密真随机多赛道物理竞速',
        value: '每条赛道以 Web Crypto 真随机脉冲交替加速，全程充满反转悬念，确保完全公平公正',
      },
      {
        label: '4 种赛道主题与节奏时长',
        value: '支持经典小黄鸭、玻璃弹珠、推进火箭与短跑健将，可选 4 秒冲刺、8 秒标准与 14 秒悬念赛程',
      },
      {
        label: '冠军领奖台与末位淘汰赛制',
        value: '既可单局决出完整 1–N 名次，也支持末位淘汰模式一键移出最后一名并开启下一轮',
      },
      {
        label: '精确冲线计时与结果导出',
        value: '自动记录每位选手的精确冲线用时，支持一键复制 Markdown 名次表或导出 CSV 文件',
      },
    ],
  },
  ja: {
    summary:
      'Web Crypto 暗号乱数で動くマルチレーン競走抽選ツール。2〜16 名の参加者がアヒル・ビー玉・ロケット・スプリンターとして同時スタートし、写真判定タイム・表彰台・最下位脱落モード・Markdown/CSV 書き出しに対応します。',
    specs: [
      {
        label: '公正な CSPRNG マルチレーン物理',
        value: 'Web Crypto 乱数による加速ブーストで最後まで接戦を演出し、公平なランダム抽選を実現',
      },
      {
        label: '4種のレーサーテーマ＆時間設定',
        value: 'アヒル・ビー玉・ロケット・短距離走を切替可能。4秒スプリント／8秒標準／14秒サスペンスに対応',
      },
      {
        label: '優勝決定戦＆最下位脱落モード',
        value: '全順位を記録する通常モードに加え、最下位をワンクリック除外して次ラウンドへ進める脱落戦を搭載',
      },
      {
        label: '精密フィニッシュタイム＆エクスポート',
        value: '全レーンのゴールタイムを計測し、順位表を Markdown テーブルや CSV ファイルとして書き出し可能',
      },
    ],
  },
}

export default guide
