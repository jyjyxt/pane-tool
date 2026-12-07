import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Dual-engine ASCII text art and CLI banner studio supporting both crisp Latin pixel/FIGlet fonts and CJK/Emoji rasterization across 10 styles, with borders, mascots, 24-bit ANSI terminal scripts, SVG, PNG, and animated GIF export.',
    specs: [
      {
        label: '10 Art Engines',
        value:
          'ANSI Shadow 3D, Classic Slant, 3D Voxel, Half-Block HD, Neon Blueprint, Braille 2×4, Shaded ASCII, Matrix Cipher, Custom Stamp/Emoji Sculptor & Mini',
      },
      {
        label: 'Full Unicode & CJK',
        value:
          'Automatically switches between lossless pixel/FIGlet fonts and high-density local Canvas rasterization for Chinese, Japanese, and Emoji text',
      },
      {
        label: 'Developer Outputs',
        value:
          'One-click Plain Text, multi-language code comments (/* */, //, #, <!-- -->, --), runnable 24-bit ANSI TrueColor CLI scripts (Bash/Node/Python), and README SVG',
      },
      {
        label: 'Poster & Motion GIF',
        value:
          'Live Typewriter, Neon Wave, Matrix Decode, and Glitch animations with Retina PNG poster and local animated GIF download',
      },
    ],
  },
  'zh-CN': {
    summary:
      '双引擎 ASCII 艺术字与终端横幅工坊：英文支持无损像素与经典 FIGlet 斜体，中/日/Emoji 自动走高清点阵渲染；内置 10 种造型玩法、装饰边框与小彩蛋，一键交付纯文本、代码注释、24 位终端彩字脚本、SVG、PNG 及动态 GIF。',
    specs: [
      {
        label: '10 种艺术风格',
        value:
          'ANSI 3D 阴影、经典斜体、体素立体、半块高清、双线镂空、高密盲文、灰度字符、矩阵代码、自定义字符/Emoji 万物拼大字与迷你三行',
      },
      {
        label: '中英日全语言',
        value:
          '英文零模糊走内置像素/斜体字库，中文与日文自动切换本地高清点阵引擎，连中文也能生成 3D ANSI 阴影与盲文大字',
      },
      {
        label: '开发者多格式交付',
        value:
          '一键输出纯文本、多语言代码注释包裹、可直接在终端运行出渐变色的 24-bit ANSI 脚本（Bash / Node.js / Python）与 README 矢量 SVG',
      },
      {
        label: '动效与海报导出',
        value:
          '支持打字机、霓虹流光、黑客乱码解密与故障风实时预览，纯本地导出高清终端 PNG 海报与循环动态 GIF',
      },
    ],
  },
  ja: {
    summary:
      '英数字のピクセル／FIGlet 書体と日本語・絵文字の高精細ラスタライズを両立した ASCII テキストアート＆バナー工房。10 種のスタイル、飾り枠、24bit ANSI スクリプト、SVG／PNG／アニメ GIF 書き出しにローカル対応します。',
    specs: [
      {
        label: '10 種のスタイル',
        value:
          'ANSI 3D 影・スラント・3D ボクセル・ハーフブロック・中抜き枠線・高精細点字・濃淡 ASCII・コード充填・絵文字カスタム文字・ミニ3行',
      },
      {
        label: '日本語・Unicode 対応',
        value:
          '英数字はシャープな内蔵グリフ、日本語や絵文字はローカル Canvas 高精細エンジンへ自動切替し 3D 影や点字アートを生成',
      },
      {
        label: '開発者向け出力',
        value:
          'プレーンテキスト、各種コメント構文、端末でそのまま動く 24bit TrueColor ANSI スクリプト（Bash / Node / Python）、README 用 SVG をワンクリック生成',
      },
      {
        label: 'ポスター & GIF',
        value:
          'タイプライター・ネオンウェーブ・コード解読・グリッチのリアルタイム再生と、高解像度 PNG／ループ GIF 書き出しに対応',
      },
    ],
  },
}

export default guide
