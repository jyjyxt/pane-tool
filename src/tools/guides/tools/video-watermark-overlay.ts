import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Composite text watermarks, PNG/SVG logos, live SMPTE timecodes, broadcast lower-thirds, and safe-area guides directly onto local videos inside your browser. Preview frame-by-frame, snap clean PNGs, or record burned-in WebM exports with original audio passthrough and zero uploads.',
    specs: [
      {
        label: 'Single or Tiled Diagonal Text Watermarks',
        value: 'Place anti-leak text across a 9-point anchor grid or tile it diagonally with adjustable font size, angle, opacity, and spacing',
      },
      {
        label: 'Logo Overlay & Broadcast Lower-Thirds',
        value: 'Drop any transparent PNG/SVG logo plus customizable speaker name, role subtitle, and colored accent bar for polished review cuts',
      },
      {
        label: 'Live SMPTE Timecode & Safe-Area Guides',
        value: 'Burn 24/25/30/60 fps HH:MM:SS:FF timecodes, millisecond counters, or frame numbers alongside 16:9 broadcast and 9:16 vertical crop guides',
      },
      {
        label: '100% Local Canvas Burn-In & WebM Export',
        value: 'Test immediately with built-in 60fps demo footage or local MP4/WebM/MOV files, exporting PNG snapshots or MediaRecorder WebM clips with audio',
      },
    ],
  },
  'zh-CN': {
    summary:
      '纯本地浏览器视频水印、时间码与底部人名字幕条（Lower-Third）实时烧录工坊。支持单点/满屏斜向防盗文字水印、透明 PNG/SVG Logo、SMPTE 时间码、16:9 广电安全框与 9:16 竖屏参考线，无需上传即可截取 PNG 帧图或透传原音轨录制导出 WebM 视频。',
    specs: [
      {
        label: '单点定位与斜向平铺防盗水印',
        value: '支持九宫格锚点定位或全画布交错斜向平铺，实时调节字号、旋转角度、透明度、颜色与平铺间距',
      },
      {
        label: '透明 Logo 与广电级 Lower-Third 字幕条',
        value: '上传本地 PNG/SVG 标志并叠加带主题色条的主标题/发言人字幕条，适合样片审阅、口播与采访封装',
      },
      {
        label: 'SMPTE 时间码、帧计数与安全参考框',
        value: '实时烧录 24/25/30/60 fps 时分秒帧时间码或帧序号，并可切换 16:9 动作/标题安全框与 9:16 竖屏裁切参考线',
      },
      {
        label: '零上传 Canvas 实时合成与 WebM 烧录',
        value: '内置演示测试素材开箱即用，拖入本地 MP4/WebM/MOV 即可逐帧微调、导出高清 PNG 或保留原音轨录制烧录版 WebM',
      },
    ],
  },
  ja: {
    summary:
      'ローカル動画にテキスト透かし・PNG/SVG ロゴ・SMPTE タイムコード・放送風ローワーサード・セーフエリアガイドをブラウザ内でリアルタイム合成。サーバー送信ゼロのまま PNG スナップショットや元音声付き WebM 焼き出しに対応します。',
    specs: [
      {
        label: '9点アンカー＆斜め全面タイル透かし',
        value: 'レビュー用ドラフト表記や流出防止透かしをフォントサイズ・角度・不透明度・タイル間隔つきで自在に配置',
      },
      {
        label: '透過ロゴ＆放送風ローワーサード',
        value: 'PNG/SVG ロゴと、アクセントバー付きの登壇者名・肩書きテロップをワンクリックで重ね合わせ',
      },
      {
        label: 'SMPTE タイムコード＆セーフガイド',
        value: '24/25/30/60 fps の HH:MM:SS:FF・ミリ秒・フレーム番号と、16:9 セーフ枠／9:16 縦クロップ枠を表示・焼き込み',
      },
      {
        label: '完全ローカル Canvas 合成＆WebM 録画',
        value: '内蔵デモ映像で即試用でき、ローカル MP4/WebM/MOV 再生時は Web Audio 経由で音声ごと WebM へ書き出し可能',
      },
    ],
  },
}

export default guide
