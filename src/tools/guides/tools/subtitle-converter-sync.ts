import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Convert and synchronize subtitles offline across SRT, WebVTT, ASS, YouTube SBV, LRC lyrics, and plain text. Shift timestamps by milliseconds, rescale frame rates (23.976 / 25 / 29.97 fps), strip style tags, fix overlaps, and edit cues inline.',
    specs: [
      {
        label: 'Multi-Format Conversion',
        value: 'Auto-detects SRT, WebVTT, ASS/SSA, SBV, and LRC inputs and exports clean UTF-8 subtitle files or transcripts',
      },
      {
        label: 'Time Shift & FPS Sync',
        value: 'Offset all cues by positive/negative milliseconds and rescale timing ratios between 23.976, 24, 25, and 29.97 fps',
      },
      {
        label: 'Cleanup & Bilingual Split',
        value: 'Remove HTML/ASS tags, extract first or last line from bilingual subtitles, enforce minimum duration, and repair overlapping cues',
      },
      {
        label: 'Inline Cue Editor',
        value: 'Inspect duration per line and tweak individual subtitle lines directly with live export synchronization',
      },
    ],
  },
  'zh-CN': {
    summary:
      '纯本地字幕格式转换与时间轴校准工具。自动识别 SRT、WebVTT、ASS、SBV 与 LRC 字幕，支持毫秒级整体平移、23.976 / 25 / 29.97 帧率同步拉伸、双语行提取、样式标签清理与重叠时间轴自动修复。',
    specs: [
      {
        label: '多格式自动识别互转',
        value: '支持导入 SRT、WebVTT、ASS/SSA、YouTube SBV 与 LRC，并一键转换为任意目标格式或纯文本稿',
      },
      {
        label: '毫秒偏移与帧率校准',
        value: '支持正负毫秒微调与快捷步进，内置 23.976 ↔ 25 / 24 / 29.97 fps 常见片源帧率缩放比例',
      },
      {
        label: '清洗与双语字幕拆分',
        value: '一键剔除 HTML / ASS 特效标签、仅保留第一行或第二行字幕、强制最短时长并自动消除时间重叠',
      },
      {
        label: '逐条时间轴行内编辑',
        value: '表格化展示每条字幕起止时间与持续时长，支持就地微调文案并即时同步下载结果',
      },
    ],
  },
  ja: {
    summary:
      'SRT・WebVTT・ASS・SBV・LRC の字幕フォーマット相互変換と時間軸同期をブラウザ内で完結。ミリ秒シフト、23.976 / 25 / 29.97 fps 伸縮、タグ除去、重複タイムスタンプ修復、インライン編集に対応します。',
    specs: [
      {
        label: '主要字幕形式を自動判定',
        value: 'SRT / WebVTT / ASS / SBV / LRC を読み込み、任意の形式またはプレーンテキストへ書き出し',
      },
      {
        label: '時間オフセット＆FPS同期',
        value: 'ミリ秒単位の全体シフトと 23.976 / 24 / 25 / 29.97 fps 間の再生速度スケーリングを搭載',
      },
      {
        label: 'クリーニングと2言語分離',
        value: 'HTML/ASS タグ除去、1行目/最終行のみの抽出、最小表示時間保証、重複キュー自動修復に対応',
      },
      {
        label: 'インラインキュー編集',
        value: '各字幕の開始・終了・尺を一覧で確認しながらテキストを直接修正し、そのまま保存可能',
      },
    ],
  },
}

export default guide
