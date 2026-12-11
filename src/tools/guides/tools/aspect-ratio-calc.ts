import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Compute simplified aspect ratios and decimal ratios for any width and height, scale dimensions with ratio lock across 12 standard presets (16:9, 9:16, 4:5, 3:4, 21:9, A4, Golden Ratio), verify video codec mod-2/8/16 alignment, and copy CSS aspect-ratio snippets.',
    specs: [
      {
        label: 'Exact Simplified Ratio & Orientation',
        value: 'Calculates greatest-common-divisor ratio, decimal ratio, total megapixels, and landscape/portrait/square orientation',
      },
      {
        label: 'Ratio-Locked Scaling & 12 Presets',
        value: 'Lock any aspect ratio or pick presets for YouTube, Shorts/TikTok, Instagram, RedNote, DSLR, Cinema, OG Card, and A4',
      },
      {
        label: 'Video Codec Mod-2 / 8 / 16 Check',
        value: 'Instantly verifies whether pixel dimensions divide cleanly by 2, 8, or 16 for H.264/HEVC encoding',
      },
      {
        label: 'Responsive Ladder & CSS Output',
        value: 'Generates a clickable 360px–3840px size table with integer-pixel indicators plus modern CSS `aspect-ratio` code',
      },
    ],
  },
  'zh-CN': {
    summary:
      '即时计算任意分辨率的最简宽高比、小数比与总像素，内置 12 种常用社媒/影视/印刷画幅预设并支持锁比联动缩放、视频编码整除校验（mod 2/8/16）、响应式尺寸阶梯表及 CSS `aspect-ratio` 代码生成。',
    specs: [
      {
        label: '最简宽高比与总像素计算',
        value: '自动约分最简比例、小数比、总百万像素与横竖屏方向，支持一键宽高互换',
      },
      {
        label: '12 款画幅预设与锁比联动',
        value: '覆盖 16:9、9:16 竖屏、小红书 3:4、Instagram 4:5、单反 3:2、带鱼屏 21:9、OG 1.91:1、A4 与黄金比例',
      },
      {
        label: '视频编码像素整除校验',
        value: '实时检查当前宽高是否满足 H.264/HEVC 常用的 mod 2、mod 8 与 mod 16 整除规范',
      },
      {
        label: '响应式阶梯表与 CSS 代码',
        value: '自动生成 360px–3840px 常用宽度对应高度表（标注是否整除像素），并附带现代 CSS `aspect-ratio` 与兼容写法',
      },
    ],
  },
  ja: {
    summary:
      '任意の幅×高さから最簡アスペクト比・小数比・画素数を瞬時に算出し、比率ロック連動リサイズ、12種類のSNS/映像/印刷プリセット、動画コーデック向け mod 2/8/16 判定、レスポンシブ早見表と CSS コードを提供します。',
    specs: [
      {
        label: '最簡アスペクト比＆画素数算出',
        value: '最大公約数による最簡比率・小数比・メガピクセル・向きを即時計算し縦横入替にも対応',
      },
      {
        label: '比率ロック＆12種の定番プリセット',
        value: '16:9・9:16・4:5・3:4・3:2・21:9・シネマスコープ・OGP・A4・黄金比をワンクリック適用',
      },
      {
        label: '動画コーデック割り切り判定',
        value: 'H.264/HEVC エンコードで重要な mod 2 / mod 8 / mod 16 の整合性を即座にチェック',
      },
      {
        label: '解像度ラダー＆CSS aspect-ratio',
        value: '360px〜3840px の対応高さ一覧（整数ピクセル判定付き）とコピー用 CSS スニペットを出力',
      },
    ],
  },
}

export default guide
