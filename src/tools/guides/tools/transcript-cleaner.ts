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
    steps: [
      'Paste raw YouTube, Zoom, Teams, or podcast transcripts—or drop an .srt / .vtt subtitle file directly onto the input box.',
      'Toggle cleanup rules (strip timestamps, sequence numbers, HTML/ASS tags, duplicate lines, or spoken fillers) and pick a paragraph merge mode.',
      'Filter or rename speakers if needed, then copy clean text or export as TXT / Markdown.',
    ],
    faq: [
      {
        question: 'How do I convert an SRT or VTT subtitle file to clean plain text without timestamps?',
        answer:
          'Drop or paste your .srt or .vtt file into the cleaner—timestamps, cue numbers, and styling tags are stripped automatically and lines are merged into readable paragraphs.',
      },
      {
        question: 'Can it remove duplicate lines from auto-generated YouTube captions?',
        answer:
          'Yes. Enable duplicate-line stripping to collapse rolling overlap cues common in YouTube auto-captions and live meeting transcripts.',
      },
      {
        question: 'Are private Zoom or internal meeting transcripts uploaded anywhere?',
        answer:
          'Never. All parsing, speaker renaming, filler stripping, and TXT/Markdown export run 100% locally in your browser.',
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
    steps: [
      '直接粘贴 YouTube、Zoom、飞书会议记录，或拖入 .srt / .vtt 字幕文件。',
      '按需勾选去除时间戳、序号、样式标签、连续重复句与口癖词，并选择段落合并方式。',
      '如有需要可筛选或批量重命名发言人，最后一键复制或导出 TXT / Markdown。',
    ],
    faq: [
      {
        question: '怎么把 SRT 或 VTT 字幕文件转成不含时间戳的纯文本？',
        answer:
          '直接将 .srt 或 .vtt 文件拖入或粘贴进输入框，工具会自动剔除编号、时间码与样式标签，并按停顿或发言人合并为自然段。',
      },
      {
        question: '能清理 YouTube 自动字幕里经常出现的重复行吗？',
        answer:
          '可以。开启重复行去重即可自动合并滚动字幕造成的相邻重复片段。',
      },
      {
        question: '公司内部会议纪要放进来会被上传吗？',
        answer:
          '完全不会。所有字幕与会议文本清洗均在本地浏览器内存中完成，零网络上传。',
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
    steps: [
      'SRT・WebVTT 字幕ファイルや Zoom・YouTube の文字起こしを貼り付けまたはドロップします。',
      'タイムスタンプ・連番・重複行・フィラー除去と段落マージ方式を選択します。',
      '必要に応じて話者フィルタや一括リネームを行い、TXT / Markdown でコピーまたは保存します。',
    ],
    faq: [
      {
        question: 'SRT / VTT 字幕からタイムスタンプだけを一括削除できますか？',
        answer:
          'はい。ファイルをドロップまたは貼り付けるだけで、時間コード・連番・装飾タグを自動除去して読みやすい文章へ整形します。',
      },
      {
        question: '社内の会議ログを貼り付けても外部送信されませんか？',
        answer:
          'はい。解析・整形・書き出しのすべてがブラウザ内で完結し、サーバーへ送信されることはありません。',
      },
    ],
  },
}

export default guide
