import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Shake an interactive SVG bamboo lot cylinder powered by Web Crypto CSPRNG for fair weighted custom raffles, no-repeat elimination draws, multi-stick picks, or classic Omikuji fortune sticks with synthesized bamboo rattle sound effects and CSV/Markdown history export.',
    specs: [
      {
        label: 'CSPRNG Unbiased Weighted Selection',
        value: 'Uses crypto.getRandomValues rejection sampling for mathematically fair draws across custom *weight entries or equal-odds pools',
      },
      {
        label: 'Custom Raffle & Classic Fortune Modes',
        value: 'Switch seamlessly between custom team/lunch/prize lots (with no-repeat elimination and 1–5 stick batch draws) and 5-tier Omikuji fortunes',
      },
      {
        label: 'Interactive Cylinder Animation & Audio',
        value: 'Click the bamboo cylinder to trigger physics-inspired rattling, rising winning sticks, and locally synthesized Web Audio clacks & reveal chime',
      },
      {
        label: 'Auditable Draw Log & One-Click Export',
        value: 'Tracks stick numbers, timestamps, and outcomes locally with instant Markdown table copy and UTF-8 CSV download',
      },
    ],
  },
  'zh-CN': {
    summary:
      '基于 Web Crypto CSPRNG 加密真随机的交互式摇签筒与自定义抽签工具。支持自定义加权名单抽奖、不重复淘汰、单次多签抽取与传统五档灵签模式，配合竹签摇晃动画、本地合成木质碰撞音效及 Markdown/CSV 历史导出。',
    specs: [
      {
        label: 'CSPRNG 无偏权重随机抽签',
        value: '采用 crypto.getRandomValues 拒绝采样生成公平随机数，支持在任意条目后添加 *权重 灵活控制中签概率',
      },
      {
        label: '自定义抽签筒与经典灵签双模式',
        value: '既可用于站会发言顺序、午饭决策、分级奖品抽奖（支持不重复淘汰与 1–5 支连抽），也可体验 01–100 号传统吉凶灵签',
      },
      {
        label: 'SVG 竹筒摇签动画与 Web Audio 音效',
        value: '点击签筒触发真实摇晃与出签升起动画，并由浏览器实时合成竹签碰撞与揭晓铃声（支持一键静音）',
      },
      {
        label: '完整签号记录与 CSV / Markdown 导出',
        value: '自动留存每轮签号、中签结果与时间戳，支持一键复制 Markdown 表格或导出带 BOM 的 UTF-8 CSV 文件',
      },
    ],
  },
  ja: {
    summary:
      'Web Crypto CSPRNG による公平な乱数で竹くじを振って引くインタラクティブなおみくじ筒＆カスタム抽選ツール。重み付き抽選・重複除外・複数本同時引き・定番5段階おみくじ、Web Audio 効果音、CSV/Markdown 出力に対応します。',
    specs: [
      {
        label: 'CSPRNG による偏りのない重み付き抽選',
        value: 'crypto.getRandomValues の棄却サンプリングで公平性を担保し、項目末尾の *重み 指定で排出確率を自由に調整',
      },
      {
        label: 'カスタム抽選＆定番おみくじの 2 モード',
        value: '朝会順決め・ランチ・景品抽選（重複除外・1〜5本同時引き対応）と、1〜100番の定番おみくじモードを切替可能',
      },
      {
        label: 'SVG おみくじ筒アニメ＆合成効果音',
        value: '筒クリックでシェイク演出と当たり竹くじの上昇アニメを再生し、Web Audio で竹の乾いた音とベル音をローカル合成',
      },
      {
        label: '抽選履歴ログの CSV / Markdown 出力',
        value: 'くじ番号・結果・時刻を自動記録し、Markdown テーブルコピーや Excel 対応 UTF-8 CSV ダウンロードが可能',
      },
    ],
  },
}

export default guide
