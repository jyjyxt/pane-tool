import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Concatenate multiple local audio files with equal-power crossfades or silence gaps, measure ITU-R BS.1770 LUFS integrated loudness, normalize to YouTube (-14), Podcast (-16), or EBU R128 (-23) targets with true-peak limiting, and export 16/24-bit WAV.',
    specs: [
      {
        label: 'Multi-Clip Merger & Equal-Power Crossfade',
        value: 'Reorder MP3, WAV, M4A, OGG, FLAC, or WebM clips with per-clip trim in/out, ±18 dB gain, silence gap, or smooth cos/sin crossfade',
      },
      {
        label: 'LUFS Loudness Metering & Normalization',
        value: 'Measures K-weighted integrated loudness and normalizes to -14 LUFS, -16 LUFS, -18 LUFS, -23 LUFS, or -1.0 dBFS peak',
      },
      {
        label: 'Soft-Knee True-Peak Limiter',
        value: 'Protects loud transitions against harsh digital clipping at -1.0 dBTP while preserving dynamic punch',
      },
      {
        label: 'Live Waveform Preview & Lossless WAV',
        value: 'Interactive seekable waveform with clip seam markers and instant 16-bit or 24-bit Stereo/Mono PCM WAV download',
      },
    ],
  },
  'zh-CN': {
    summary:
      '100% 本地多段音频合并与响度均衡工具：支持多格式音频排序拼接、单段裁剪与增益、等功率交叉淡化，内置 ITU-R BS.1770 LUFS 响度测量与一键标准化（-14/-16/-18/-23 LUFS）及防削波限幅，导出 16/24-bit 无损 WAV。',
    specs: [
      {
        label: '多段拼接与等功率交叉淡化',
        value: '支持 MP3/WAV/M4A/OGG/FLAC 自由排序、逐段入出点裁剪、±18 dB 增益、段间静音或平滑交叉淡化过渡',
      },
      {
        label: 'LUFS 积分响度测量与标准化',
        value: '一键对齐 B站/YouTube (-14 LUFS)、苹果播客 (-16 LUFS)、口播 (-18 LUFS) 或广电 (-23 LUFS) 响度标准',
      },
      {
        label: '防削波软限幅保护 (-1.0 dBTP)',
        value: '自动平滑抑制超阈值瞬态峰值，避免合并提升音量后出现爆音与数字失真',
      },
      {
        label: '可视化波形试听与无损导出',
        value: '带拼接分界线的可点击波形进度条，支持即时导出 16-bit 或 24-bit 立体声 / 单声道 PCM WAV',
      },
    ],
  },
  ja: {
    summary:
      '複数の音声ファイルをブラウザ内で結合し、イコールパワークロスフェードや無音挿入、ITU-R BS.1770 LUFS ラウドネス計測・正規化（-14/-16/-18/-23 LUFS）、トゥルーピーク制限付きで 16/24-bit 無劣化 WAV を書き出します。',
    specs: [
      {
        label: 'マルチクリップ結合＆クロスフェード',
        value: 'MP3 / WAV / M4A / OGG / FLAC を並び替え、クリップ別トリム・±18 dB ゲイン・無音間隔・滑らかなクロスフェードに対応',
      },
      {
        label: 'LUFS ラウドネス計測＆自動正規化',
        value: 'YouTube (-14)・Podcast (-16)・ナレーション (-18)・EBU R128 (-23 LUFS) や -1 dBFS ピークへワンクリック調整',
      },
      {
        label: 'トゥルーピーク保護リミッター',
        value: '-1.0 dBTP 以上の瞬間ピークをソフトに抑え、音量引き上げ時のデジタルクリップを防止',
      },
      {
        label: '波形プレビュー＆無劣化 WAV 出力',
        value: '結合点マーカー付きのクリック再生波形を備え、16-bit / 24-bit ステレオ・モノラル PCM WAV を即保存',
      },
    ],
  },
}

export default guide
