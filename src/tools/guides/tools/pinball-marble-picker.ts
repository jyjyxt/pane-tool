import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Drop up to 36 colorful, numbered participant marbles through a live 2D HTML5 Canvas pinball and marble-run arena powered by CSPRNG. Switch between 3 physics obstacle courses, race in First-Across Podium or Last-Marble-Standing modes, trigger 0.35× slow-mo photo finishes, and export complete CSV race logs.',
    specs: [
      {
        label: '2D Sub-Stepped Physics & CSPRNG Fairness',
        value: 'Fixed sub-step collision solver simulates gravity, staggered pegs, glowing elastic kick-bumpers, rotating windmills, and anti-stuck nudges seeded via crypto.getRandomValues()',
      },
      {
        label: '3 Switchable Obstacle Courses & Slow-Mo Finish',
        value: 'Race across Classic Pinball Funnel, Twin Windmill Arena, or Chaos Bumper Gauntlet with automatic 0.35× slow motion in the bottom 18% finish zone',
      },
      {
        label: 'Podium Race, Survivor Mode & No-Repeat Roster',
        value: 'Choose First Across Finish (live 1st/2nd/3rd podium) or Last Marble Standing, plus optional no-repeat elimination to cycle cleanly through every participant',
      },
      {
        label: 'Weighted Multi-Marble Syntax, Audio & CSV Export',
        value: 'Spawn multiple marbles with "Name * weight" (up to 36 total), load 5 localized presets, hear Web Audio glass clinks & finish chimes, and export hit stats to CSV',
      },
    ],
  },
  'zh-CN': {
    summary:
      '基于 2D HTML5 Canvas 物理引擎与 CSPRNG 真随机的互动弹珠大冒险抽签机。支持最多 36 颗彩色编号弹珠同场竞速，内置 3 张立体障碍赛道、率先冲线领奖台 / 最后存活双赛制、终点 0.35× 慢动作特写、不重复淘汰及完整 CSV 导出。',
    specs: [
      {
        label: '固定子步 2D 物理碰撞与防卡死机制',
        value: '支持重力、交错钢钉、发光高弹缓冲器、旋转风车推力与弹珠互撞；初始排位与微扰均由 crypto.getRandomValues() 驱动，并内置防卡死微推力',
      },
      {
        label: '3 套可切换赛道 + 冲线 0.35× 慢动作特写',
        value: '内置经典弹珠漏斗、双风车竞技场与狂暴弹射阵，领跑或决胜弹珠进入底部 18% 终点区时自动触发慢动作镜头',
      },
      {
        label: '率先夺冠 / 最后存活双模式与不重复淘汰',
        value: '支持率先冲线（实时展示前三名领奖台与毫秒成绩）与最后存活获胜模式，并可开启不重复淘汰让每位参与者依次中签',
      },
      {
        label: '加权多珠语法、Web Audio 音效与 CSV 遥测导出',
        value: '支持「名称 * 权重」生成多颗弹珠（上限 36 颗）、5 套多语言场景预设、玻璃碰撞与冲线和弦音效，以及命中统计与 CSV 日志下载',
      },
    ],
  },
  ja: {
    summary:
      'CSPRNG 乱数と 2D HTML5 Canvas 物理演算で最大 36 個のカラフルな番号付きマーブルを競わせるピンボール型抽選ツール。3 種類の障害物コース、1着表彰台／ラストサバイバルの 2 モード、ゴール直前 0.35× スローモーション演出、CSV 出力に対応しています。',
    specs: [
      {
        label: '固定サブステップ 2D 物理＆CSPRNG 公平抽選',
        value: '重力・千鳥ピン・発光キックバンパー・回転風車・マーブル同士の衝突を高精度に計算し、crypto.getRandomValues() の初期配置と詰まり防止微振動で完走を保証',
      },
      {
        label: '3 コース切替＆ゴール直前 0.35× スロー演出',
        value: 'クラシック漏斗・ツイン風車・カオスバンパーの 3 マップを切り替え可能。下部 18% のフィニッシュゾーン進入時に自動でスローモーション演出が発動',
      },
      {
        label: '1着表彰台・最終サバイバー＆重複除外モード',
        value: 'トップ 3 表彰台を計測する 1着勝利モードと最後の一球が残るサバイバルモードを搭載。重複なし除外トグルで全員一巡まで抽選可能',
      },
      {
        label: '重み付き複数球・Web Audio 効果音・CSV 出力',
        value: '「名前 * 重み」記法で最大 36 球まで投入でき、5 種のプリセット、ガラス衝突＆ゴールチャイム音、当選回数グラフと履歴 CSV 出力に対応',
      },
    ],
  },
}

export default guide
