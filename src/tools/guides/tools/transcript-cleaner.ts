import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Clean raw SRT/VTT subtitles, YouTube transcripts, and Zoom/Teams/Feishu meeting logs into readable notes by stripping timestamps, sequence numbers, formatting tags, duplicate lines, and optional spoken fillers.',
    specs: [
      {
        label: 'Auto-Detects Subtitle & Meeting Formats',
        value: 'Parses WebVTT, SubRip (.srt), bracketed timestamps, and speaker-prefixed transcripts from pasted text or local files',
      },
      {
        label: 'Smart Noise & Filler Stripping',
        value: 'Removes cue indices, timecodes, HTML/ASS tags, adjacent duplicate cues, and optional English/Chinese verbal fillers',
      },
      {
        label: 'Flexible Paragraph Merging',
        value: 'Merge fragments by speaker turn, pause gap threshold (1–15s), single flowing article, or keep clean one-cue-per-line output',
      },
      {
        label: 'Speaker Filter & Bulk Rename',
        value: 'Filter to a single speaker or rename generic labels (e.g. Speaker 1 → Host) and export to plain text or Markdown',
      },
    ],
  },
  'zh-CN': {
    summary:
      '会议纪要与视频字幕纯文本清洗器。自动识别 SRT、WebVTT、YouTube 时间轴与飞书/Zoom 会议转写，一键剔除时间戳、序号、样式标签、连续重复句及中英文口癖词，按说话人或停顿合并成流畅阅读稿。',
    specs: [
      {
        label: '多格式自动识别解析',
        value: '兼容 WebVTT、SRT、方括号时间轴日志与“说话人:”前缀格式，支持直接粘贴或上传字幕文件',
      },
      {
        label: '智能去噪与口癖过滤',
        value: '自动剥离编号、时间码、HTML/ASS 标签、重复字幕行，并可一键过滤“嗯/呃/那个/就是说/um/uh”等口癖词',
      },
      {
        label: '四种段落重组模式',
        value: '支持按说话人轮次合并、按停顿秒数分段、整篇连贯成文或保留逐条纯文本行',
      },
      {
        label: '说话人筛选与批量改名',
        value: '可只导出某位发言人的内容，或将 Speaker 1/2 批量替换为真实姓名并导出 TXT / Markdown',
      },
    ],
  },
  ja: {
    summary:
      'SRT・WebVTT 字幕や Zoom・Teams・YouTube の文字起こしログから、タイムスタンプ・連番・装飾タグ・重複行・フィラー語を取り除き、読みやすい議事録や記事下書きへ整形するローカルツールです。',
    specs: [
      {
        label: '主要字幕・議事録形式を自動判別',
        value: 'WebVTT・SRT・時刻付きログ・話者ラベル付きテキストを貼り付けまたはファイル読込で解析',
      },
      {
        label: 'ノイズ・フィラー自動除去',
        value: 'タイムコード、連番、HTML/ASS タグ、連続重複行、さらに英語・中国語のフィラー語をまとめて削除可能',
      },
      {
        label: '柔軟な段落マージ機能',
        value: '話者交代ごと・無音間隔（1〜15秒）ごと・連続本文・1行維持の4モードを自在に切替',
      },
      {
        label: '話者フィルタ＆一括リネーム',
        value: '特定話者の抽出や「Speaker 1 → 司会」の一括置換に対応し、TXT / Markdown で保存可能',
      },
    ],
  },
}

export default guide
