import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Generate interactive single-elimination tournament brackets and round-robin league schedules locally. Supports 2–32 teams with standard seeding, automatic BYEs, random draw shuffling, live winner progression, standings tables, SVG diagram download, and Markdown export.',
    specs: [
      {
        label: 'Single Elimination + BYEs',
        value: 'Standard NCAA-style bracket seeding with automatic BYE placement and click-to-advance rounds all the way to the champion',
      },
      {
        label: 'Round-Robin & Standings',
        value: 'Berger circle-method single or double (home & away) schedules with live W/D/L points standings',
      },
      {
        label: 'Fair Random Seeding',
        value: 'Cryptographic Web Crypto Fisher-Yates shuffle to randomize team seeds fairly in one click',
      },
      {
        label: 'SVG & Markdown Export',
        value: 'Download clean vector SVG tournament brackets or copy formatted Markdown schedules and league tables',
      },
    ],
  },
  'zh-CN': {
    summary:
      '纯本地交互式淘汰赛对阵树与循环赛赛程表生成器。支持 2–32 支队伍，提供标准种子排位、自动轮空（BYE）、密码学随机抽签、点击晋级、循环赛实时积分榜，以及高清矢量 SVG 与 Markdown 导出。',
    specs: [
      {
        label: '单淘汰对阵树与自动轮空',
        value: '按标准种子位编排首轮对阵，非 2 的幂次人数自动分配 BYE 轮空，点击选手即可晋级直至产生总冠军',
      },
      {
        label: '单/双循环与实时积分榜',
        value: '采用 Berger 轮转算法生成均衡轮次对阵，记录胜/平/负后自动计算并排序联赛积分榜',
      },
      {
        label: '公平随机抽签洗牌',
        value: '基于浏览器 Web Crypto 随机数执行 Fisher-Yates 洗牌，一键完成抽签分组',
      },
      {
        label: 'SVG 对阵图与文本导出',
        value: '一键下载矢量 SVG 赛事对阵图，或复制 Markdown 格式的完整赛程与积分表',
      },
    ],
  },
  ja: {
    summary:
      'トーナメント表（シングルエリミネーション）と総当たりリーグ戦（ラウンドロビン）をローカルで作成。2〜32チーム対応、シード配置・不戦勝（BYE）自動調整、クリック進出、リアルタイム順位表、SVG/Markdown 出力に対応します。',
    specs: [
      {
        label: 'トーナメント＆自動BYE',
        value: '標準シード配置と不戦勝（BYE）を自動計算し、勝者クリックで決勝・優勝まで即座に進行',
      },
      {
        label: '総当たり戦＆順位表',
        value: 'バーガー方式で1回戦・2回戦総当たり日程を生成し、勝点（勝3・分1・負0）をリアルタイム集計',
      },
      {
        label: '公平なランダム抽選',
        value: 'Web Crypto 乱数による Fisher-Yates シャッフルでシード順をワンクリック抽選',
      },
      {
        label: 'SVG＆Markdown 出力',
        value: 'ベクター SVG トーナメント図の保存や、Markdown 形式の日程表・順位表コピーが可能',
      },
    ],
  },
}

export default guide
