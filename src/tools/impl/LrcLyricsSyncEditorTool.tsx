import {
  ArrowDownUp,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Download,
  Eraser,
  FileAudio,
  FileText,
  FileUp,
  Keyboard,
  ListMusic,
  Loader2,
  Mic2,
  Music,
  Pause,
  Play,
  Plus,
  Redo2,
  Repeat,
  RotateCcw,
  RotateCw,
  SlidersHorizontal,
  Sparkles,
  StepBack,
  Trash2,
  Undo2,
  Upload,
  Volume2,
  VolumeX,
  Wand2,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  CodeOutput,
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
  ToolTextarea,
  ToolToggle,
  cn,
} from '#/components/ui/Primitives'
import { useI18n, useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { trackToolOutput } from '#/lib/analytics'
import {
  WAVEFORM_BUCKETS,
  extractPeaksFromAudioBuffer,
  synthesizeDemoBackingTrack,
} from '#/tools/lrc/demoBackingSynth'
import {
  applyRawTextPreservingTimestamps,
  clampOffsetMs,
  clampTimestampMs,
  clearAllLineTimestamps,
  findActiveKaraokeState,
  formatLrcTimestamp,
  getSortedTimedLines,
  isLyricsFilename,
  pad2,
  parseLyricsImport,
  parseTimestampInput,
  removeEmptyLyricLines,
  sanitizeExportBasename,
  serializeLrc,
  serializePlainText,
  serializeSrt,
  serializeVtt,
  shiftLineTimes,
  sortLinesChronologically,
  stripFileExtension,
  stripLrcTags,
} from '#/tools/lrc/lrcEngine'
import type { ExportFormat, LrcMetadata, LyricLine, SamplePreset } from '#/tools/lrc/lrcEngine'
import {
  SAMPLE_SONGS,
  buildInitialLines,
  getInitialSamplePreset,
} from '#/tools/lrc/lrcPresets'

/* ============================================================================
   LOCAL TYPES & CONSTANTS
   ============================================================================ */

type EditorTab = 'timeline' | 'raw'

interface AudioTrackInfo {
  name: string
  url: string
  durationSec: number
  sampleRate: number
  channels: number
  isDemo: boolean
  peaks: Float32Array
}

interface EditorSnapshot {
  lines: LyricLine[]
  meta: LrcMetadata
  activePointer: number
}

const PLAYBACK_RATES = [0.5, 0.75, 1, 1.25, 1.5] as const
const MAX_UNDO_HISTORY = 40
const TEXT_COALESCE_WINDOW_MS = 900

/* ============================================================================
   LOCALIZED COPY (en / zh-CN / ja)
   ============================================================================ */

interface CopyBundle {
  audioEyebrow: string
  audioTitle: string
  uploadAudio: string
  generateDemo: string
  generatingDemo: string
  decodingAudio: string
  clearAudio: string
  audioCleared: string
  demoTrackName: string
  dropHint: string
  supportedFormats: string
  play: string
  pause: string
  rewind2s: string
  forward2s: string
  speedLabel: string
  loopLabel: string
  volumeLabel: string
  waveformHint: string
  noAudioBanner: string
  decodeError: string
  importSuccess: (count: number, fmt: string) => string
  importSuccessStrippedWordTags: (count: number, fmt: string) => string
  importEmptyError: string
  importReadError: string
  wordTagsStrippedNotice: string
  demoReady: string
  statTotalLines: string
  statSynced: string
  statDuration: string
  statSpanOffset: string
  statNoAudio: string
  statSyncedPct: (pct: number) => string
  statAvgSpan: (sec: string) => string
  statOffsetSub: (ms: number) => string
  karaokeEyebrow: string
  karaokeTitle: string
  karaokeHint: string
  karaokeWaiting: string
  karaokeNoSynced: string
  karaokeLineCounter: (curr: number, total: number) => string
  untitledTrack: string
  prevCueAria: string
  nextCueAria: string
  editorEyebrow: string
  editorTitle: string
  tabTimeline: string
  tabRaw: string
  importFile: string
  sampleLabel: string
  tapBarTitle: string
  stampBtn: string
  stampKeyBadge: string
  stepBackBtn: string
  stepBackTitle: string
  emptyInstrumentalLine: string
  shortcutsToggle: string
  shortcutsHint: string
  activeLineLabel: (idx: number, total: number) => string
  allLinesDone: string
  restartCursor: string
  undoBtn: string
  redoBtn: string
  undoTitle: string
  redoTitle: string
  batchShiftLabel: string
  applyShiftAll: string
  applyShiftFromLine: (lineNum: number) => string
  shiftAppliedNotice: (count: number, deltaMs: number) => string
  sortByTime: string
  removeEmpty: string
  stripTimestamps: string
  addLine: string
  rawLyricsLabel: string
  rawLyricsHint: string
  rawPlaceholder: string
  applyRawReplace: string
  applyRawPreserve: string
  stripTagsInRaw: string
  removeEmptyInRaw: string
  colIndex: string
  colTime: string
  colLyric: string
  colActions: string
  seekToLineTitle: string
  nudgeTitle: (ms: number) => string
  nudgeDisabledTitle: string
  insertBelowTitle: string
  duplicateTitle: string
  clearTimeTitle: string
  deleteLineTitle: string
  lyricPlaceholder: string
  metaEyebrow: string
  metaTitle: string
  metaSongTitle: string
  metaArtist: string
  metaAlbum: string
  metaTitlePlaceholder: string
  metaArtistPlaceholder: string
  metaAlbumPlaceholder: string
  metaOffset: string
  metaOffsetHint: string
  offsetPresetLabel: string
  offsetResetZero: string
  exportEyebrow: string
  exportTitle: string
  downloadBtn: (ext: string) => string
  exportEmptyHint: string
  formatLabels: Record<ExportFormat, string>
}

const COPY: Record<LocaleId, CopyBundle> = {
  en: {
    audioEyebrow: 'Audio Deck & Waveform',
    audioTitle: 'Track Transport & Interactive Waveform',
    uploadAudio: 'Upload Audio',
    generateDemo: 'Generate Demo Track (~24s)',
    generatingDemo: 'Synthesizing...',
    decodingAudio: 'Decoding audio waveform...',
    clearAudio: 'Eject Audio',
    audioCleared: 'Audio track ejected.',
    demoTrackName: 'Demo Backing Track · 100 BPM (Synth WAV)',
    dropHint: 'Drop audio or .lrc / .srt / .vtt / .txt here — 100% browser-local',
    supportedFormats: 'MP3 · WAV · M4A · OGG · FLAC · WebM',
    play: 'Play',
    pause: 'Pause',
    rewind2s: '-2s',
    forward2s: '+2s',
    speedLabel: 'Speed',
    loopLabel: 'Loop',
    volumeLabel: 'Volume',
    waveformHint:
      'Click or drag anywhere on the waveform to scrub · Vertical ticks mark synced lyric cues',
    noAudioBanner:
      'Load a local audio file or generate the built-in 24s 100 BPM synth backing track to start tap-syncing.',
    decodeError:
      'Could not decode waveform peaks for this audio format, but playback is still available.',
    importSuccess: (count, fmt) => `Imported ${count} lines from ${fmt.toUpperCase()}.`,
    importSuccessStrippedWordTags: (count, fmt) =>
      `Imported ${count} lines from ${fmt.toUpperCase()} · Inline word-level <mm:ss.xx> tags were stripped to line-level timestamps.`,
    importEmptyError: 'No lyrics or valid timestamps were found in this file.',
    importReadError: 'Failed to read the selected lyrics file.',
    wordTagsStrippedNotice:
      'Inline word-level <mm:ss.xx> tags were stripped to line-level timestamps.',
    demoReady: 'Generated 24.0s 100 BPM stereo WAV demo track locally.',
    statTotalLines: 'Total Lines',
    statSynced: 'Synced Progress',
    statDuration: 'Audio Duration',
    statSpanOffset: 'Avg Interval / Offset',
    statNoAudio: 'No track',
    statSyncedPct: (pct) => `${pct}% timestamped`,
    statAvgSpan: (sec) => `${sec}s avg cue span`,
    statOffsetSub: (ms) => `Header offset ${ms >= 0 ? `+${ms}` : ms} ms`,
    karaokeEyebrow: 'Real-Time Stage',
    karaokeTitle: 'Live Karaoke Preview',
    karaokeHint:
      'Click any synced line to jump playback directly to that cue · Simultaneous bilingual lines highlight together',
    karaokeWaiting: '♪ Instrumental / Waiting for next cue...',
    karaokeNoSynced: 'Stamp at least one lyric line to preview live Karaoke highlighting.',
    karaokeLineCounter: (curr, total) => `Cue ${curr} / ${total}`,
    untitledTrack: 'Untitled Track',
    prevCueAria: 'Previous cue',
    nextCueAria: 'Next cue',
    editorEyebrow: 'Tap-to-Sync Studio',
    editorTitle: 'Lyrics Timeline & Batch Tools',
    tabTimeline: 'Sync Timeline',
    tabRaw: 'Raw Lyrics & Import',
    importFile: 'Import .lrc / .srt / .vtt',
    sampleLabel: 'Sample Songs',
    tapBarTitle: 'Live Tap-Sync Control',
    stampBtn: 'Stamp Current Line',
    stampKeyBadge: 'Enter / S',
    stepBackBtn: 'Undo Stamp (-2s)',
    stepBackTitle: 'Step back one line, clear its timestamp, and rewind audio 2s (Backspace)',
    emptyInstrumentalLine: '♪ (Empty / Instrumental Line)',
    shortcutsToggle:
      'Tap-Sync Keys (Enter / S = Stamp · Space = Play/Pause · Backspace = Undo & -2s · ←/→ = ±2s)',
    shortcutsHint: 'Shortcuts pause while typing in inputs · Ctrl/Cmd+Z = Undo.',
    activeLineLabel: (idx, total) => `Active Pointer · Line ${idx} of ${total}`,
    allLinesDone: 'End of lyrics reached — click any row or restart pointer to re-sync.',
    restartCursor: 'Restart Pointer',
    undoBtn: 'Undo',
    redoBtn: 'Redo',
    undoTitle: 'Undo (Ctrl/Cmd+Z)',
    redoTitle: 'Redo (Ctrl/Cmd+Shift+Z)',
    batchShiftLabel: 'Batch Offset (ms)',
    applyShiftAll: 'Shift All',
    applyShiftFromLine: (n) => `From #${n}`,
    shiftAppliedNotice: (count, deltaMs) =>
      `Shifted ${count} timed lines by ${deltaMs > 0 ? `+${deltaMs}` : deltaMs} ms.`,
    sortByTime: 'Sort by Time',
    removeEmpty: 'Remove Empty',
    stripTimestamps: 'Clear All Times',
    addLine: 'Add Line',
    rawLyricsLabel: 'Paste Raw Lyrics or LRC / SRT / VTT Content',
    rawLyricsHint: 'Supports plain text, [mm:ss.xx] LRC tags, SRT, and WebVTT cues',
    rawPlaceholder:
      'Paste song lyrics here (one line per cue) or paste an existing .lrc / .srt / .vtt file...',
    applyRawReplace: 'Parse & Replace Timeline',
    applyRawPreserve: 'Update Text (Keep Timestamps)',
    stripTagsInRaw: 'Strip [mm:ss.xx] Tags',
    removeEmptyInRaw: 'Remove Empty Lines',
    colIndex: '#',
    colTime: 'Timestamp [mm:ss.xx]',
    colLyric: 'Lyric Line',
    colActions: 'Nudge & Edit',
    seekToLineTitle: 'Jump audio to this timestamp',
    nudgeTitle: (ms) => `Nudge timestamp by ${ms > 0 ? `+${ms}` : ms} ms`,
    nudgeDisabledTitle: 'Stamp this line first to nudge its timestamp',
    insertBelowTitle: 'Insert empty line below',
    duplicateTitle: 'Duplicate line',
    clearTimeTitle: 'Clear timestamp',
    deleteLineTitle: 'Delete line',
    lyricPlaceholder: 'Type lyric text or leave blank for instrumental break...',
    metaEyebrow: 'ID3 Header Tags',
    metaTitle: 'LRC Metadata & Global Offset',
    metaSongTitle: 'Title [ti:]',
    metaArtist: 'Artist [ar:]',
    metaAlbum: 'Album [al:]',
    metaTitlePlaceholder: 'Song Title',
    metaArtistPlaceholder: 'Artist Name',
    metaAlbumPlaceholder: 'Album Name',
    metaOffset: 'Header Offset [offset:] (ms)',
    metaOffsetHint: '+ shifts display earlier, - delays',
    offsetPresetLabel: 'Preset',
    offsetResetZero: 'Reset 0',
    exportEyebrow: 'Multi-Format Output',
    exportTitle: 'Live Export (.lrc · .srt · .vtt · .txt)',
    downloadBtn: (ext) => `Download .${ext}`,
    exportEmptyHint: 'Stamp lyric lines or add text to generate export output.',
    formatLabels: {
      lrc: 'LRC (.lrc)',
      srt: 'SubRip (.srt)',
      vtt: 'WebVTT (.vtt)',
      txt: 'Plain Text (.txt)',
    },
  },
  'zh-CN': {
    audioEyebrow: '音频播放与波形',
    audioTitle: '播放控制与交互式波形轨道',
    uploadAudio: '上传本地音频',
    generateDemo: '生成演示伴奏 (~24秒)',
    generatingDemo: '正在合成伴奏...',
    decodingAudio: '正在解析音频波形...',
    clearAudio: '卸载音频',
    audioCleared: '已卸载当前音频。',
    demoTrackName: '内置合成伴奏 · 100 BPM (立体声 WAV)',
    dropHint: '拖拽音频或 .lrc / .srt / .vtt / .txt 歌词至此 — 100% 浏览器本地处理',
    supportedFormats: 'MP3 · WAV · M4A · OGG · FLAC · WebM',
    play: '播放',
    pause: '暂停',
    rewind2s: '后退 2s',
    forward2s: '快进 2s',
    speedLabel: '倍速',
    loopLabel: '单曲循环',
    volumeLabel: '音量',
    waveformHint: '点击或拖动波形任意位置即可精准定位 · 竖线标记已同步歌词的时间点',
    noAudioBanner:
      '上传本地音乐文件，或一键生成内置 24 秒 100 BPM 和弦伴奏，立即体验敲击打轴。',
    decodeError: '当前音频格式无法提取波形峰值，但仍可正常播放与打轴。',
    importSuccess: (count, fmt) => `已从 ${fmt.toUpperCase()} 成功导入 ${count} 行歌词。`,
    importSuccessStrippedWordTags: (count, fmt) =>
      `已从 ${fmt.toUpperCase()} 导入 ${count} 行 · 逐字 <mm:ss.xx> 标签已精简为行级时间戳。`,
    importEmptyError: '该文件中未识别到有效歌词或时间戳。',
    importReadError: '读取歌词文件失败，请检查文件后重试。',
    wordTagsStrippedNotice: '逐字 <mm:ss.xx> 时间标签已自动精简为行级时间戳。',
    demoReady: '已在本地生成 24.0 秒 100 BPM 立体声 WAV 演示伴奏。',
    statTotalLines: '歌词总行数',
    statSynced: '打轴进度',
    statDuration: '音频时长',
    statSpanOffset: '平均句距 / 偏移',
    statNoAudio: '未加载音频',
    statSyncedPct: (pct) => `已打轴 ${pct}%`,
    statAvgSpan: (sec) => `平均每句 ${sec} 秒`,
    statOffsetSub: (ms) => `标签偏移 ${ms >= 0 ? `+${ms}` : ms} ms`,
    karaokeEyebrow: '实时舞台预览',
    karaokeTitle: '卡拉OK 歌词同步舞台',
    karaokeHint: '点击任意已打轴歌词行即可跳转播放 · 同一时间点的双语歌词将同时高亮',
    karaokeWaiting: '♪ 间奏中 / 等待下一句歌词...',
    karaokeNoSynced: '至少为一行歌词打上时间戳后，即可在此实时预览卡拉OK高亮效果。',
    karaokeLineCounter: (curr, total) => `第 ${curr} / ${total} 句`,
    untitledTrack: '未命名曲目',
    prevCueAria: '上一句歌词',
    nextCueAria: '下一句歌词',
    editorEyebrow: '敲击打轴工作台',
    editorTitle: '歌词时间轴与批量微调',
    tabTimeline: '时间轴打轴',
    tabRaw: '纯文本与导入',
    importFile: '导入 .lrc / .srt / .vtt',
    sampleLabel: '示例歌曲',
    tapBarTitle: '实时打轴指针',
    stampBtn: '打标当前行',
    stampKeyBadge: 'Enter / S',
    stepBackBtn: '撤回并退 2s',
    stepBackTitle: '退回上一行、清除误打时间戳并倒带 2 秒 (Backspace)',
    emptyInstrumentalLine: '♪（空行 / 间奏停顿行）',
    shortcutsToggle:
      '快捷键打轴（Enter / S 打标 · Space 播放/暂停 · Backspace 撤回并退 2s · ←/→ ±2s）',
    shortcutsHint: '在输入框打字时自动暂停快捷键 · Ctrl/Cmd+Z 撤销。',
    activeLineLabel: (idx, total) => `当前指针 · 第 ${idx} / ${total} 行`,
    allLinesDone: '已打轴至最后一行 — 点击任意行号或重置指针即可重新打轴。',
    restartCursor: '指针归零',
    undoBtn: '撤销',
    redoBtn: '重做',
    undoTitle: '撤销 (Ctrl/Cmd+Z)',
    redoTitle: '重做 (Ctrl/Cmd+Shift+Z)',
    batchShiftLabel: '批量平移 (ms)',
    applyShiftAll: '全部平移',
    applyShiftFromLine: (n) => `从第 #${n} 行起`,
    shiftAppliedNotice: (count, deltaMs) =>
      `已将 ${count} 行已打轴歌词平移 ${deltaMs > 0 ? `+${deltaMs}` : deltaMs} ms。`,
    sortByTime: '按时间排序',
    removeEmpty: '清除空行',
    stripTimestamps: '清空全部时间',
    addLine: '新增一行',
    rawLyricsLabel: '粘贴纯文本歌词或 .lrc / .srt / .vtt 内容',
    rawLyricsHint: '自动识别纯文本、[mm:ss.xx] LRC 标签、SubRip SRT 与 WebVTT 字幕',
    rawPlaceholder: '在此粘贴歌词（每行一句），或直接粘贴已有 .lrc / .srt / .vtt 内容...',
    applyRawReplace: '解析并替换时间轴',
    applyRawPreserve: '仅更新歌词（保留时间戳）',
    stripTagsInRaw: '去除时间标签',
    removeEmptyInRaw: '去除空行',
    colIndex: '#',
    colTime: '时间戳 [mm:ss.xx]',
    colLyric: '歌词文本',
    colActions: '微调与操作',
    seekToLineTitle: '跳转到此行时间播放',
    nudgeTitle: (ms) => `时间戳微调 ${ms > 0 ? `+${ms}` : ms} ms`,
    nudgeDisabledTitle: '请先为此行打上时间戳再微调',
    insertBelowTitle: '在下方插入空行',
    duplicateTitle: '复制此行',
    clearTimeTitle: '清除此行时间戳',
    deleteLineTitle: '删除此行',
    lyricPlaceholder: '输入歌词内容，留空可作间奏停顿行...',
    metaEyebrow: 'ID3 头部标签',
    metaTitle: 'LRC 歌曲元信息与全局偏移',
    metaSongTitle: '曲名 [ti:]',
    metaArtist: '歌手 [ar:]',
    metaAlbum: '专辑 [al:]',
    metaTitlePlaceholder: '歌曲名称',
    metaArtistPlaceholder: '歌手 / 演唱者',
    metaAlbumPlaceholder: '所属专辑',
    metaOffset: '头部偏移 [offset:] (ms)',
    metaOffsetHint: '正值提前显示，负值延迟显示',
    offsetPresetLabel: '快速预设',
    offsetResetZero: '归零 0',
    exportEyebrow: '多格式实时导出',
    exportTitle: '实时输出 (.lrc · .srt · .vtt · .txt)',
    downloadBtn: (ext) => `下载 .${ext}`,
    exportEmptyHint: '输入歌词或打上时间戳后将在此生成对应格式。',
    formatLabels: {
      lrc: 'LRC (.lrc)',
      srt: 'SRT 字幕 (.srt)',
      vtt: 'WebVTT (.vtt)',
      txt: '纯文本 (.txt)',
    },
  },
  ja: {
    audioEyebrow: 'オーディオデッキ＆波形',
    audioTitle: 'トランスポート＆インタラクティブ波形',
    uploadAudio: '音声を読み込む',
    generateDemo: 'デモ伴奏を生成 (~24秒)',
    generatingDemo: '伴奏を合成中...',
    decodingAudio: '音声波形をデコード中...',
    clearAudio: '音声を解除',
    audioCleared: '音声トラックを解除しました。',
    demoTrackName: '内蔵シンセ伴奏 · 100 BPM (ステレオ WAV)',
    dropHint: '音声や .lrc / .srt / .vtt / .txt をドロップ — 100% ブラウザ内処理',
    supportedFormats: 'MP3 · WAV · M4A · OGG · FLAC · WebM',
    play: '再生',
    pause: '一時停止',
    rewind2s: '-2秒',
    forward2s: '+2秒',
    speedLabel: '再生速度',
    loopLabel: 'ループ',
    volumeLabel: '音量',
    waveformHint: '波形をクリックまたはドラッグしてシーク · 縦線は同期済み歌詞マーカーを表示',
    noAudioBanner:
      'ローカル音声を読み込むか、内蔵の24秒 100 BPM シンセ伴奏を生成してタップ同期を始めましょう。',
    decodeError:
      'この形式の波形ピーク抽出に失敗しましたが、音声再生と同期編集はそのまま利用できます。',
    importSuccess: (count, fmt) => `${fmt.toUpperCase()} から ${count} 行を読み込みました。`,
    importSuccessStrippedWordTags: (count, fmt) =>
      `${fmt.toUpperCase()} から ${count} 行を読込 · 単語単位の <mm:ss.xx> タグは行単位に変換しました。`,
    importEmptyError: 'このファイルから有効な歌詞またはタイムスタンプが見つかりませんでした。',
    importReadError: '歌詞ファイルの読み込みに失敗しました。',
    wordTagsStrippedNotice:
      '単語単位の <mm:ss.xx> タグを行単位のタイムスタンプに変換しました。',
    demoReady: '24.0秒・100 BPM のステレオ WAV デモ伴奏をローカル生成しました。',
    statTotalLines: '総行数',
    statSynced: '同期進捗',
    statDuration: '再生時間',
    statSpanOffset: '平均間隔 / オフセット',
    statNoAudio: '未読込',
    statSyncedPct: (pct) => `${pct}% タイムスタンプ済`,
    statAvgSpan: (sec) => `平均 ${sec}秒 / 行`,
    statOffsetSub: (ms) => `ヘッダー補正 ${ms >= 0 ? `+${ms}` : ms} ms`,
    karaokeEyebrow: 'リアルタイムステージ',
    karaokeTitle: 'ライブ・カラオケプレビュー',
    karaokeHint:
      '同期済みの行をクリックすると即座にシーク · 同時刻の対訳・バイリンガル行も同時にハイライト',
    karaokeWaiting: '♪ 間奏 / 次のフレーズを待機中...',
    karaokeNoSynced: '1行以上にタイムスタンプを打つとカラオケハイライトが表示されます。',
    karaokeLineCounter: (curr, total) => `${curr} / ${total} 行目`,
    untitledTrack: '無題トラック',
    prevCueAria: '前のフレーズ',
    nextCueAria: '次のフレーズ',
    editorEyebrow: 'タップ同期スタジオ',
    editorTitle: '歌詞タイムライン＆一括調整',
    tabTimeline: 'タイムライン同期',
    tabRaw: 'テキスト編集・読込',
    importFile: '.lrc / .srt / .vtt 読込',
    sampleLabel: 'サンプル曲',
    tapBarTitle: 'ライブ・タップ同期',
    stampBtn: '現在行をスタンプ',
    stampKeyBadge: 'Enter / S',
    stepBackBtn: '戻って消去 (-2秒)',
    stepBackTitle: '1行戻ってタイムスタンプを消去し2秒巻き戻す (Backspace)',
    emptyInstrumentalLine: '♪（空行 / 間奏ライン）',
    shortcutsToggle:
      'ショートカット同期 (Enter / S = 打刻 · Space = 再生/停止 · Backspace = 取消＆-2秒 · ←/→ = ±2秒)',
    shortcutsHint: '入力欄にフォーカス中は自動停止 · Ctrl/Cmd+Z で元に戻す。',
    activeLineLabel: (idx, total) => `アクティブ行 · ${idx} / ${total}`,
    allLinesDone: '最終行まで完了しました — 行をクリックするかポインタを先頭に戻してください。',
    restartCursor: '先頭へ戻す',
    undoBtn: '元に戻す',
    redoBtn: 'やり直す',
    undoTitle: '元に戻す (Ctrl/Cmd+Z)',
    redoTitle: 'やり直す (Ctrl/Cmd+Shift+Z)',
    batchShiftLabel: '一括シフト (ms)',
    applyShiftAll: '全行シフト',
    applyShiftFromLine: (n) => `#${n}行以降`,
    shiftAppliedNotice: (count, deltaMs) =>
      `${count} 行のタイムスタンプを ${deltaMs > 0 ? `+${deltaMs}` : deltaMs} ms シフトしました。`,
    sortByTime: '時間順に並替',
    removeEmpty: '空行を削除',
    stripTimestamps: '全タイムクリア',
    addLine: '行を追加',
    rawLyricsLabel: '歌詞テキストまたは LRC / SRT / VTT を貼り付け',
    rawLyricsHint: 'プレーンテキスト、[mm:ss.xx] LRC タグ、SRT、WebVTT に対応',
    rawPlaceholder:
      '1行1フレーズで歌詞を貼り付けるか、既存の .lrc / .srt / .vtt を貼り付けてください...',
    applyRawReplace: '解析してタイムラインに反映',
    applyRawPreserve: '歌詞のみ更新（時刻を維持）',
    stripTagsInRaw: '時間タグを除去',
    removeEmptyInRaw: '空行を削除',
    colIndex: '#',
    colTime: 'タイムスタンプ [mm:ss.xx]',
    colLyric: '歌詞テキスト',
    colActions: '微調整・編集',
    seekToLineTitle: 'このタイムスタンプへシーク',
    nudgeTitle: (ms) => `タイムスタンプを ${ms > 0 ? `+${ms}` : ms} ms 調整`,
    nudgeDisabledTitle: '先にこの行へタイムスタンプを打刻してください',
    insertBelowTitle: '下に空行を挿入',
    duplicateTitle: '行を複製',
    clearTimeTitle: 'タイムスタンプを消去',
    deleteLineTitle: '行を削除',
    lyricPlaceholder: '歌詞を入力（空欄で間奏行になります）...',
    metaEyebrow: 'ID3 ヘッダータグ',
    metaTitle: 'LRC メタデータ＆オフセット',
    metaSongTitle: '曲名 [ti:]',
    metaArtist: 'アーティスト [ar:]',
    metaAlbum: 'アルバム [al:]',
    metaTitlePlaceholder: '曲名',
    metaArtistPlaceholder: 'アーティスト名',
    metaAlbumPlaceholder: 'アルバム名',
    metaOffset: 'ヘッダーオフセット [offset:] (ms)',
    metaOffsetHint: '正の値で早く表示、負の値で遅く表示',
    offsetPresetLabel: 'プリセット',
    offsetResetZero: '0にリセット',
    exportEyebrow: 'マルチフォーマット書き出し',
    exportTitle: 'ライブ出力 (.lrc · .srt · .vtt · .txt)',
    downloadBtn: (ext) => `.${ext} をダウンロード`,
    exportEmptyHint: '歌詞を入力またはタイムスタンプを打つと出力が生成されます。',
    formatLabels: {
      lrc: 'LRC (.lrc)',
      srt: 'SubRip (.srt)',
      vtt: 'WebVTT (.vtt)',
      txt: 'テキスト (.txt)',
    },
  },
}

/* ============================================================================
   SUB-COMPONENT: INLINE TIMESTAMP INPUT
   ============================================================================ */

function TimestampInput({
  valueMs,
  onCommit,
  ariaLabel,
}: {
  valueMs: number | null
  onCommit: (nextMs: number | null) => void
  ariaLabel: string
}) {
  const formatted = valueMs !== null ? formatLrcTimestamp(valueMs) : ''
  const [draft, setDraft] = useState(formatted)
  const [focused, setFocused] = useState(false)
  const skipBlurCommitRef = useRef(false)

  useEffect(() => {
    if (!focused) {
      setDraft(formatted)
    }
  }, [formatted, focused])

  const commit = () => {
    const trimmed = draft.trim()
    if (!trimmed) {
      if (valueMs !== null) onCommit(null)
      return
    }
    const parsed = parseTimestampInput(trimmed)
    if (parsed !== null) {
      if (parsed !== valueMs) onCommit(parsed)
      setDraft(formatLrcTimestamp(parsed))
    } else {
      setDraft(formatted)
    }
  }

  return (
    <input
      type="text"
      value={focused ? draft : formatted}
      onFocus={() => {
        skipBlurCommitRef.current = false
        setFocused(true)
        setDraft(formatted)
      }}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => {
        setFocused(false)
        if (skipBlurCommitRef.current) {
          skipBlurCommitRef.current = false
          return
        }
        commit()
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault()
          skipBlurCommitRef.current = true
          commit()
          e.currentTarget.blur()
        } else if (e.key === 'Escape') {
          e.preventDefault()
          skipBlurCommitRef.current = true
          setDraft(formatted)
          e.currentTarget.blur()
        }
      }}
      placeholder="--:--.--"
      aria-label={ariaLabel}
      className={cn(
        'pt-input pt-mono w-[104px] px-2 py-1 text-center text-base tabular-nums sm:w-[90px] sm:text-xs',
        valueMs !== null ? 'font-semibold text-[var(--pt-ink)]' : 'text-[var(--pt-ink-muted)]',
      )}
    />
  )
}

/* ============================================================================
   DOWNLOAD HELPER
   ============================================================================ */

function downloadTextFile(content: string, filename: string, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1600)
}

/* ============================================================================
   MAIN COMPONENT
   ============================================================================ */

export function LrcLyricsSyncEditorTool() {
  const { locale } = useI18n()
  const copy = useLocalizedCopy(COPY)
  const samplePresets = useLocalizedCopy(SAMPLE_SONGS)

  // Deterministic ID generator (never uses Math.random during render)
  const idCounterRef = useRef(100)
  const nextId = useCallback(() => {
    idCounterRef.current += 1
    return `line-${idCounterRef.current}`
  }, [])

  // Initial sample preset respects active locale on mount
  const initialPreset = useMemo(() => getInitialSamplePreset(locale), []) // eslint-disable-line react-hooks/exhaustive-deps
  const hasUserModifiedRef = useRef(false)
  const syncedInitialLocaleRef = useRef(locale !== 'en')

  // Lyrics, Metadata & Undo/Redo State
  const [lines, setLines] = useState<LyricLine[]>(() => buildInitialLines(initialPreset))
  const [meta, setMeta] = useState<LrcMetadata>(() => ({ ...initialPreset.meta }))
  const [offsetDraft, setOffsetDraft] = useState<string>(() => String(initialPreset.meta.offsetMs))
  const [activePointer, setActivePointer] = useState<number>(0)
  const [pastStack, setPastStack] = useState<EditorSnapshot[]>([])
  const [futureStack, setFutureStack] = useState<EditorSnapshot[]>([])
  const lastTextEditRef = useRef<{ lineId: string; at: number } | null>(null)

  const [editorTab, setEditorTab] = useState<EditorTab>('timeline')
  const [rawDraft, setRawDraft] = useState<string>(() =>
    serializeLrc(buildInitialLines(initialPreset), initialPreset.meta),
  )
  const [exportFormat, setExportFormat] = useState<ExportFormat>('lrc')
  const [batchShiftInput, setBatchShiftInput] = useState<string>('0')
  const [tapShortcutsEnabled, setTapShortcutsEnabled] = useState<boolean>(true)
  const [statusNotice, setStatusNotice] = useState<string | null>(null)
  const [statusTone, setStatusTone] = useState<'neutral' | 'success' | 'danger'>('neutral')

  // Hydrate initial sample once if I18nProvider resolves stored non-EN locale right after mount
  // (never overwrites user edits or subsequent manual locale switches per Guardrail #4)
  useEffect(() => {
    if (hasUserModifiedRef.current || syncedInitialLocaleRef.current) return
    if (locale !== 'en') {
      syncedInitialLocaleRef.current = true
      const preset = getInitialSamplePreset(locale)
      const nextLines = buildInitialLines(preset)
      setLines(nextLines)
      setMeta({ ...preset.meta })
      setOffsetDraft(String(preset.meta.offsetMs))
      setRawDraft(serializeLrc(nextLines, preset.meta))
    }
  }, [locale])

  // Audio Transport State
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const [track, setTrack] = useState<AudioTrackInfo | null>(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentTimeSec, setCurrentTimeSec] = useState(0)
  const [durationSec, setDurationSec] = useState(0)
  const [playbackRate, setPlaybackRate] = useState<number>(1)
  const [loopEnabled, setLoopEnabled] = useState<boolean>(false)
  const [volume, setVolume] = useState<number>(0.85)
  const [muted, setMuted] = useState<boolean>(false)
  const [isDraggingAudio, setIsDraggingAudio] = useState<boolean>(false)
  const [isGeneratingDemo, setIsGeneratingDemo] = useState<boolean>(false)
  const [isDecodingAudio, setIsDecodingAudio] = useState<boolean>(false)

  // Async Lifecycle & DOM Refs
  const isMountedRef = useRef<boolean>(true)
  const audioLoadRunIdRef = useRef<number>(0)
  const lyricsImportRunIdRef = useRef<number>(0)
  const demoTimerRef = useRef<number | null>(null)
  const trackUrlRef = useRef<string | null>(null)
  const dragDepthRef = useRef<number>(0)

  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const waveformWrapRef = useRef<HTMLDivElement | null>(null)
  const [waveformWidth, setWaveformWidth] = useState<number>(720)
  const [hoverSec, setHoverSec] = useState<number | null>(null)
  const isScrubbingRef = useRef<boolean>(false)
  const [themeTick, setThemeTick] = useState<number>(0)

  const timelineListRef = useRef<HTMLDivElement | null>(null)
  const timelineRowRefs = useRef<Map<string, HTMLDivElement>>(new Map())
  const didMountTimelineRef = useRef<boolean>(false)

  const karaokeBoxRef = useRef<HTMLDivElement | null>(null)
  const karaokeItemRefs = useRef<Map<string, HTMLButtonElement>>(new Map())

  const audioFileInputRef = useRef<HTMLInputElement | null>(null)
  const lyricsFileInputRef = useRef<HTMLInputElement | null>(null)

  const showNotice = useCallback(
    (msg: string, tone: 'neutral' | 'success' | 'danger' = 'neutral') => {
      setStatusNotice(msg)
      setStatusTone(tone)
    },
    [],
  )

  // Unmount cleanup (StrictMode-safe: resets mounted flag on mount, cleans up timers/URLs on unmount)
  useEffect(() => {
    isMountedRef.current = true
    return () => {
      isMountedRef.current = false
      audioLoadRunIdRef.current += 1
      lyricsImportRunIdRef.current += 1
      if (demoTimerRef.current !== null) {
        window.clearTimeout(demoTimerRef.current)
        demoTimerRef.current = null
      }
      if (trackUrlRef.current) {
        URL.revokeObjectURL(trackUrlRef.current)
        trackUrlRef.current = null
      }
    }
  }, [])

  // Observe theme/color-mode changes for canvas redraw
  useEffect(() => {
    if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return
    const observer = new MutationObserver(() => {
      setThemeTick((t) => t + 1)
    })
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme', 'data-color-mode'],
    })
    return () => observer.disconnect()
  }, [])

  // Observe waveform container resize
  useEffect(() => {
    const el = waveformWrapRef.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect
      if (rect && rect.width > 120) {
        setWaveformWidth(Math.floor(rect.width))
      }
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // Sync audio element properties
  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return
    audio.playbackRate = playbackRate
  }, [playbackRate, track?.url])

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return
    audio.loop = loopEnabled
  }, [loopEnabled])

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return
    audio.volume = muted ? 0 : volume
  }, [volume, muted])

  // Smooth RAF loop for high-frequency playhead & karaoke progress
  useEffect(() => {
    if (!isPlaying) return
    let rafId = 0
    const tick = () => {
      const audio = audioRef.current
      if (audio) {
        setCurrentTimeSec(audio.currentTime)
      }
      rafId = window.requestAnimationFrame(tick)
    }
    rafId = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(rafId)
  }, [isPlaying])

  /* --------------------------------------------------------------------------
     UNDO / REDO SNAPSHOT ENGINE
     -------------------------------------------------------------------------- */

  const commitEdit = useCallback(
    (nextLines: LyricLine[], nextPointer?: number, nextMeta?: LrcMetadata) => {
      hasUserModifiedRef.current = true
      lastTextEditRef.current = null
      const snapshot: EditorSnapshot = {
        lines,
        meta,
        activePointer,
      }
      setPastStack((prev) => [...prev.slice(-(MAX_UNDO_HISTORY - 1)), snapshot])
      setFutureStack([])
      setLines(nextLines)
      if (nextPointer !== undefined) {
        setActivePointer(nextPointer)
      }
      if (nextMeta !== undefined) {
        setMeta(nextMeta)
        setOffsetDraft(String(nextMeta.offsetMs))
      }
    },
    [activePointer, lines, meta],
  )

  const handleUndo = useCallback(() => {
    if (pastStack.length === 0) return
    const previous = pastStack[pastStack.length - 1]
    lastTextEditRef.current = null
    setPastStack(pastStack.slice(0, -1))
    setFutureStack((prev) => [
      ...prev.slice(-(MAX_UNDO_HISTORY - 1)),
      { lines, meta, activePointer },
    ])
    setLines(previous.lines)
    setMeta(previous.meta)
    setOffsetDraft(String(previous.meta.offsetMs))
    setActivePointer(previous.activePointer)
  }, [activePointer, lines, meta, pastStack])

  const handleRedo = useCallback(() => {
    if (futureStack.length === 0) return
    const nextSnap = futureStack[futureStack.length - 1]
    lastTextEditRef.current = null
    setFutureStack(futureStack.slice(0, -1))
    setPastStack((prev) => [
      ...prev.slice(-(MAX_UNDO_HISTORY - 1)),
      { lines, meta, activePointer },
    ])
    setLines(nextSnap.lines)
    setMeta(nextSnap.meta)
    setOffsetDraft(String(nextSnap.meta.offsetMs))
    setActivePointer(nextSnap.activePointer)
  }, [activePointer, futureStack, lines, meta])

  /* --------------------------------------------------------------------------
     AUDIO LOADING, DEMO SYNTHESIS & EJECT (RACE-SAFE)
     -------------------------------------------------------------------------- */

  const clearAudioTrack = useCallback(() => {
    audioLoadRunIdRef.current += 1
    if (demoTimerRef.current !== null) {
      window.clearTimeout(demoTimerRef.current)
      demoTimerRef.current = null
    }
    setIsGeneratingDemo(false)
    setIsDecodingAudio(false)

    const audio = audioRef.current
    if (audio) {
      audio.pause()
      audio.removeAttribute('src')
      audio.load()
    }

    const prevUrl = trackUrlRef.current
    trackUrlRef.current = null
    if (prevUrl) {
      window.setTimeout(() => URL.revokeObjectURL(prevUrl), 150)
    }

    if (audioFileInputRef.current) {
      audioFileInputRef.current.value = ''
    }

    setTrack(null)
    setIsPlaying(false)
    setCurrentTimeSec(0)
    setDurationSec(0)
    showNotice(copy.audioCleared, 'neutral')
  }, [copy.audioCleared, showNotice])

  const loadAudioFile = useCallback(
    async (file: File) => {
      const runId = ++audioLoadRunIdRef.current
      if (demoTimerRef.current !== null) {
        window.clearTimeout(demoTimerRef.current)
        demoTimerRef.current = null
        setIsGeneratingDemo(false)
      }

      setIsDecodingAudio(true)
      const nextUrl = URL.createObjectURL(file)

      let peaks: Float32Array = new Float32Array(WAVEFORM_BUCKETS)
      let decodedDuration = 0
      let sampleRate = 44100
      let channels = 2
      let decodeFailed = false

      try {
        const arrayBuf = await file.arrayBuffer()
        if (runId !== audioLoadRunIdRef.current || !isMountedRef.current) {
          URL.revokeObjectURL(nextUrl)
          return
        }

        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
        let ctx: AudioContext | null = null
        if (AudioCtx) {
          try {
            ctx = new AudioCtx()
          } catch {
            ctx = null
          }
        }

        if (ctx) {
          try {
            const audioBuf = await ctx.decodeAudioData(arrayBuf)
            decodedDuration = audioBuf.duration
            sampleRate = audioBuf.sampleRate
            channels = audioBuf.numberOfChannels
            peaks = extractPeaksFromAudioBuffer(audioBuf, WAVEFORM_BUCKETS)
          } finally {
            void ctx.close().catch(() => {})
          }
        } else {
          decodeFailed = true
          peaks.fill(0.18)
        }
      } catch {
        decodeFailed = true
        peaks.fill(0.18)
      }

      if (runId !== audioLoadRunIdRef.current || !isMountedRef.current) {
        URL.revokeObjectURL(nextUrl)
        return
      }

      const prevUrl = trackUrlRef.current
      trackUrlRef.current = nextUrl
      if (prevUrl) {
        window.setTimeout(() => URL.revokeObjectURL(prevUrl), 250)
      }

      setIsDecodingAudio(false)
      setIsPlaying(false)
      setCurrentTimeSec(0)
      setDurationSec(decodedDuration)
      setTrack({
        name: file.name,
        url: nextUrl,
        durationSec: decodedDuration,
        sampleRate,
        channels,
        isDemo: false,
        peaks,
      })

      if (decodeFailed) {
        showNotice(copy.decodeError, 'danger')
      } else {
        showNotice(file.name, 'success')
      }
    },
    [copy.decodeError, showNotice],
  )

  const handleGenerateDemoTrack = useCallback(() => {
    const runId = ++audioLoadRunIdRef.current
    if (demoTimerRef.current !== null) {
      window.clearTimeout(demoTimerRef.current)
      demoTimerRef.current = null
    }
    setIsDecodingAudio(false)
    setIsGeneratingDemo(true)

    demoTimerRef.current = window.setTimeout(() => {
      demoTimerRef.current = null
      if (runId !== audioLoadRunIdRef.current || !isMountedRef.current) {
        if (isMountedRef.current) setIsGeneratingDemo(false)
        return
      }
      try {
        const { blob, durationSec: dur, sampleRate, peaks } = synthesizeDemoBackingTrack()
        const nextUrl = URL.createObjectURL(blob)
        if (runId !== audioLoadRunIdRef.current || !isMountedRef.current) {
          URL.revokeObjectURL(nextUrl)
          return
        }
        const prevUrl = trackUrlRef.current
        trackUrlRef.current = nextUrl
        if (prevUrl) {
          window.setTimeout(() => URL.revokeObjectURL(prevUrl), 250)
        }
        setIsPlaying(false)
        setCurrentTimeSec(0)
        setDurationSec(dur)
        setTrack({
          name: copy.demoTrackName,
          url: nextUrl,
          durationSec: dur,
          sampleRate,
          channels: 2,
          isDemo: true,
          peaks,
        })
        showNotice(copy.demoReady, 'success')
      } finally {
        if (isMountedRef.current) {
          setIsGeneratingDemo(false)
        }
      }
    }, 16)
  }, [copy.demoReady, copy.demoTrackName, showNotice])

  /* --------------------------------------------------------------------------
     TRANSPORT CONTROLS
     -------------------------------------------------------------------------- */

  const effectiveDuration = useMemo(() => {
    if (durationSec > 0) return durationSec
    if (track && track.durationSec > 0) return track.durationSec
    const maxLineMs = lines.reduce(
      (acc, l) => (l.timeMs !== null ? Math.max(acc, l.timeMs) : acc),
      0,
    )
    return maxLineMs > 0 ? maxLineMs / 1000 + 4 : 24
  }, [durationSec, track, lines])

  const seekToSec = useCallback(
    (sec: number) => {
      const clamped = Math.max(0, Math.min(effectiveDuration, sec))
      const audio = audioRef.current
      if (audio && track) {
        audio.currentTime = clamped
      }
      setCurrentTimeSec(clamped)
    },
    [effectiveDuration, track],
  )

  const togglePlayPause = useCallback(() => {
    const audio = audioRef.current
    if (!audio || !track) return
    if (audio.paused) {
      void audio.play().catch(() => {
        setIsPlaying(false)
      })
    } else {
      audio.pause()
    }
  }, [track])

  const seekDelta = useCallback(
    (deltaSec: number) => {
      const base = audioRef.current && track ? audioRef.current.currentTime : currentTimeSec
      seekToSec(base + deltaSec)
    },
    [currentTimeSec, seekToSec, track],
  )

  /* --------------------------------------------------------------------------
     LYRIC TIMELINE ACTIONS & TAP-TO-SYNC
     -------------------------------------------------------------------------- */

  const clampPointer = useCallback((idx: number, len: number) => {
    if (len <= 0) return 0
    return Math.max(0, Math.min(len, idx))
  }, [])

  const stampCurrentLine = useCallback(() => {
    if (lines.length === 0) return
    const targetIdx = activePointer >= lines.length ? lines.length - 1 : activePointer
    const nowSec = audioRef.current && track ? audioRef.current.currentTime : currentTimeSec
    // Align with LRC [offset:] convention: effectivePlayMs = playMs + offsetMs
    const stampedMs = clampTimestampMs(Math.round(nowSec * 1000 + meta.offsetMs))

    const nextLines = lines.map((line, i) =>
      i === targetIdx ? { ...line, timeMs: stampedMs } : line,
    )
    const nextPointer = Math.min(lines.length, targetIdx + 1)
    commitEdit(nextLines, nextPointer)
  }, [activePointer, commitEdit, currentTimeSec, lines, meta.offsetMs, track])

  const stepBackAndClear = useCallback(() => {
    if (lines.length === 0) return
    const targetIdx = Math.max(0, activePointer - 1)
    const targetLine = lines[targetIdx]
    if (targetLine && targetLine.timeMs !== null) {
      const nextLines = lines.map((line, i) =>
        i === targetIdx ? { ...line, timeMs: null } : line,
      )
      commitEdit(nextLines, targetIdx)
    } else {
      setActivePointer(targetIdx)
    }
    if (track) {
      seekDelta(-2)
    }
  }, [activePointer, commitEdit, lines, seekDelta, track])

  // Keyboard shortcuts (ALWAYS ignores input/textarea/select/contentEditable)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return
      }

      // Undo / Redo
      if ((e.metaKey || e.ctrlKey) && !e.altKey) {
        const keyLower = e.key.toLowerCase()
        if (keyLower === 'z') {
          e.preventDefault()
          if (e.shiftKey) handleRedo()
          else handleUndo()
          return
        }
        if (keyLower === 'y' && e.ctrlKey && !e.metaKey && !e.shiftKey) {
          e.preventDefault()
          handleRedo()
          return
        }
        return
      }

      if (e.altKey) return

      // Space ALWAYS toggles Play/Pause so users can pause mid-song without accidental stamps
      if (e.code === 'Space') {
        e.preventDefault()
        togglePlayPause()
        return
      }

      if (tapShortcutsEnabled && editorTab === 'timeline') {
        if (e.key === 'Enter' || e.key.toLowerCase() === 's') {
          e.preventDefault()
          stampCurrentLine()
          return
        }
        if (e.key === 'Backspace') {
          e.preventDefault()
          stepBackAndClear()
          return
        }
      }

      if (e.key === 'ArrowLeft') {
        e.preventDefault()
        seekDelta(-2)
      } else if (e.key === 'ArrowRight') {
        e.preventDefault()
        seekDelta(2)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [
    editorTab,
    handleRedo,
    handleUndo,
    seekDelta,
    stampCurrentLine,
    stepBackAndClear,
    tapShortcutsEnabled,
    togglePlayPause,
  ])

  const updateLineTime = useCallback(
    (id: string, nextMs: number | null) => {
      const nextLines = lines.map((l) =>
        l.id === id ? { ...l, timeMs: nextMs === null ? null : clampTimestampMs(nextMs) } : l,
      )
      commitEdit(nextLines)
    },
    [commitEdit, lines],
  )

  const nudgeLineTime = useCallback(
    (id: string, deltaMs: number) => {
      const target = lines.find((l) => l.id === id)
      if (!target || target.timeMs === null) return
      const nextLines = lines.map((l) =>
        l.id === id && l.timeMs !== null
          ? { ...l, timeMs: clampTimestampMs(l.timeMs + deltaMs) }
          : l,
      )
      commitEdit(nextLines)
    },
    [commitEdit, lines],
  )

  const updateLineText = useCallback(
    (id: string, text: string) => {
      hasUserModifiedRef.current = true
      const now = Date.now()
      const last = lastTextEditRef.current
      const shouldPushSnapshot =
        !last || last.lineId !== id || now - last.at > TEXT_COALESCE_WINDOW_MS

      if (shouldPushSnapshot) {
        setPastStack((prev) => [
          ...prev.slice(-(MAX_UNDO_HISTORY - 1)),
          { lines, meta, activePointer },
        ])
        setFutureStack([])
      }
      lastTextEditRef.current = { lineId: id, at: now }
      setLines((prev) => prev.map((l) => (l.id === id ? { ...l, text } : l)))
    },
    [activePointer, lines, meta],
  )

  const insertLineAfter = useCallback(
    (index: number) => {
      const created: LyricLine = { id: nextId(), timeMs: null, text: '' }
      const nextLines = [...lines]
      nextLines.splice(index + 1, 0, created)
      commitEdit(nextLines)
    },
    [commitEdit, lines, nextId],
  )

  const duplicateLine = useCallback(
    (index: number) => {
      const src = lines[index]
      if (!src) return
      const copyLine: LyricLine = {
        id: nextId(),
        timeMs: src.timeMs !== null ? clampTimestampMs(src.timeMs + 500) : null,
        text: src.text,
      }
      const nextLines = [...lines]
      nextLines.splice(index + 1, 0, copyLine)
      commitEdit(nextLines)
    },
    [commitEdit, lines, nextId],
  )

  const deleteLine = useCallback(
    (index: number) => {
      const nextLines = lines.filter((_, i) => i !== index)
      const nextPointer = clampPointer(
        activePointer > index ? activePointer - 1 : activePointer,
        nextLines.length,
      )
      commitEdit(nextLines, nextPointer)
    },
    [activePointer, clampPointer, commitEdit, lines],
  )

  const applyBatchShift = useCallback(
    (deltaMs: number, fromIndex = 0) => {
      if (!Number.isFinite(deltaMs) || deltaMs === 0) return
      const affected = lines.reduce(
        (acc, l, idx) => (idx >= fromIndex && l.timeMs !== null ? acc + 1 : acc),
        0,
      )
      if (affected === 0) return
      const nextLines = shiftLineTimes(lines, deltaMs, fromIndex)
      commitEdit(nextLines)
      showNotice(copy.shiftAppliedNotice(affected, deltaMs), 'success')
    },
    [commitEdit, copy, lines, showNotice],
  )

  const sortLinesByTime = useCallback(() => {
    commitEdit(sortLinesChronologically(lines))
  }, [commitEdit, lines])

  const removeEmptyLines = useCallback(() => {
    const filtered = removeEmptyLyricLines(lines)
    if (filtered.length === lines.length) return
    const nextPointer = clampPointer(activePointer, filtered.length)
    commitEdit(filtered, nextPointer)
  }, [activePointer, clampPointer, commitEdit, lines])

  const clearAllTimestamps = useCallback(() => {
    commitEdit(clearAllLineTimestamps(lines), 0)
  }, [commitEdit, lines])

  const loadSamplePreset = useCallback(
    (preset: SamplePreset) => {
      const nextLines = preset.lines.map((item) => ({
        id: nextId(),
        timeMs: item.timeMs,
        text: item.text,
      }))
      const nextMeta = { ...preset.meta }
      commitEdit(nextLines, 0, nextMeta)
      setRawDraft(serializeLrc(nextLines, nextMeta))
      showNotice(preset.label, 'success')
    },
    [commitEdit, nextId, showNotice],
  )

  const handleImportLyricsFile = useCallback(
    async (file: File) => {
      const runId = ++lyricsImportRunIdRef.current
      try {
        const text = await file.text()
        if (runId !== lyricsImportRunIdRef.current || !isMountedRef.current) return

        const parsed = parseLyricsImport(text, nextId)
        if (parsed.lines.length === 0) {
          showNotice(copy.importEmptyError, 'danger')
          return
        }

        // Reset stale demo/previous metadata when importing a new file
        const nextMeta: LrcMetadata = {
          title: parsed.meta.title ?? stripFileExtension(file.name),
          artist: parsed.meta.artist ?? '',
          album: parsed.meta.album ?? '',
          offsetMs: parsed.meta.offsetMs ?? 0,
        }

        commitEdit(parsed.lines, 0, nextMeta)
        setRawDraft(text)
        setEditorTab('timeline')
        showNotice(
          parsed.strippedWordTags
            ? copy.importSuccessStrippedWordTags(parsed.lines.length, parsed.format)
            : copy.importSuccess(parsed.lines.length, parsed.format),
          'success',
        )
      } catch {
        if (runId !== lyricsImportRunIdRef.current || !isMountedRef.current) return
        showNotice(copy.importReadError, 'danger')
      }
    },
    [commitEdit, copy, nextId, showNotice],
  )

  const switchToRawTab = useCallback(() => {
    setRawDraft(serializeLrc(lines, meta))
    setEditorTab('raw')
  }, [lines, meta])

  const applyRawLyricsReplace = useCallback(() => {
    const parsed = parseLyricsImport(rawDraft, nextId)
    const hasMetaUpdates =
      parsed.meta.title !== undefined ||
      parsed.meta.artist !== undefined ||
      parsed.meta.album !== undefined ||
      parsed.meta.offsetMs !== undefined

    const nextMeta: LrcMetadata | undefined = hasMetaUpdates
      ? {
          title: parsed.meta.title ?? meta.title,
          artist: parsed.meta.artist ?? meta.artist,
          album: parsed.meta.album ?? meta.album,
          offsetMs: parsed.meta.offsetMs ?? meta.offsetMs,
        }
      : undefined

    commitEdit(parsed.lines, 0, nextMeta)
    setEditorTab('timeline')
    if (parsed.strippedWordTags) {
      showNotice(copy.wordTagsStrippedNotice, 'neutral')
    }
  }, [commitEdit, copy.wordTagsStrippedNotice, meta, nextId, rawDraft, showNotice])

  const applyRawLyricsPreserve = useCallback(() => {
    const { lines: nextLines, strippedWordTags } = applyRawTextPreservingTimestamps(
      rawDraft,
      lines,
      nextId,
    )
    const nextPointer = clampPointer(activePointer, nextLines.length)
    commitEdit(nextLines, nextPointer)
    setEditorTab('timeline')
    if (strippedWordTags) {
      showNotice(copy.wordTagsStrippedNotice, 'neutral')
    }
  }, [
    activePointer,
    clampPointer,
    commitEdit,
    copy.wordTagsStrippedNotice,
    lines,
    nextId,
    rawDraft,
    showNotice,
  ])

  /* --------------------------------------------------------------------------
     AUTO-SCROLL TIMELINE LIST TO KEEP ACTIVE POINTER VISIBLE
     -------------------------------------------------------------------------- */

  useEffect(() => {
    if (!didMountTimelineRef.current) {
      didMountTimelineRef.current = true
      return
    }
    if (editorTab !== 'timeline') return
    const activeLine = lines[activePointer]
    if (!activeLine) return
    const container = timelineListRef.current
    const el = timelineRowRefs.current.get(activeLine.id)
    if (!container || !el) return

    const targetTop = el.offsetTop - container.clientHeight / 2 + el.clientHeight / 2
    container.scrollTo({
      top: Math.max(0, targetTop),
      behavior: 'smooth',
    })
  }, [activePointer, editorTab]) // eslint-disable-line react-hooks/exhaustive-deps

  /* --------------------------------------------------------------------------
     SORTED TIMED LINES & BILINGUAL KARAOKE COMPUTATIONS
     -------------------------------------------------------------------------- */

  const sortedTimedLines = useMemo(() => getSortedTimedLines(lines), [lines])

  // Effective playback position taking LRC [offset:] into account
  const effectivePlayMs = Math.max(0, Math.round(currentTimeSec * 1000) + meta.offsetMs)

  const karaokeState = useMemo(
    () => findActiveKaraokeState(sortedTimedLines, effectivePlayMs, effectiveDuration),
    [effectiveDuration, effectivePlayMs, sortedTimedLines],
  )

  const activeKaraokeLines = useMemo(
    () => karaokeState.activeIndices.map((idx) => sortedTimedLines[idx]).filter(Boolean),
    [karaokeState.activeIndices, sortedTimedLines],
  )

  // Auto-scroll Karaoke stage container smoothly without scrolling the outer page
  useEffect(() => {
    if (karaokeState.firstActiveIndex < 0) return
    const activeLine = sortedTimedLines[karaokeState.firstActiveIndex]
    if (!activeLine) return
    const container = karaokeBoxRef.current
    const el = karaokeItemRefs.current.get(activeLine.id)
    if (!container || !el) return
    const targetTop = el.offsetTop - container.clientHeight / 2 + el.clientHeight / 2
    container.scrollTo({
      top: Math.max(0, targetTop),
      behavior: 'smooth',
    })
  }, [karaokeState.firstActiveIndex, sortedTimedLines])

  /* --------------------------------------------------------------------------
     STATS & EXPORT OUTPUTS
     -------------------------------------------------------------------------- */

  const stats = useMemo(() => {
    const total = lines.length
    const synced = sortedTimedLines.length
    const pct = total > 0 ? Math.round((synced / total) * 100) : 0
    let avgSpanSec = '—'
    if (sortedTimedLines.length >= 2) {
      const spanMs =
        sortedTimedLines[sortedTimedLines.length - 1].timeMs - sortedTimedLines[0].timeMs
      avgSpanSec = (spanMs / (sortedTimedLines.length - 1) / 1000).toFixed(2)
    }
    return { total, synced, pct, avgSpanSec }
  }, [lines.length, sortedTimedLines])

  const exportOutput = useMemo(() => {
    if (exportFormat === 'lrc') return serializeLrc(lines, meta)
    if (exportFormat === 'srt') return serializeSrt(lines, effectiveDuration, meta.offsetMs)
    if (exportFormat === 'vtt') return serializeVtt(lines, effectiveDuration, meta.offsetMs)
    return serializePlainText(lines)
  }, [effectiveDuration, exportFormat, lines, meta])

  /* --------------------------------------------------------------------------
     INTERACTIVE WAVEFORM CANVAS RENDERING
     -------------------------------------------------------------------------- */

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const height = 120
    const width = Math.max(240, waveformWidth)
    canvas.width = Math.floor(width * dpr)
    canvas.height = Math.floor(height * dpr)
    canvas.style.width = `${width}px`
    canvas.style.height = `${height}px`
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

    const style = getComputedStyle(document.documentElement)
    const surfaceAlt = style.getPropertyValue('--pt-surface-alt').trim() || '#e4e0d5'
    const borderSubtle = style.getPropertyValue('--pt-border-subtle').trim() || 'rgba(0,0,0,0.2)'
    const inkMuted = style.getPropertyValue('--pt-ink-muted').trim() || '#666'
    const ink = style.getPropertyValue('--pt-ink').trim() || '#111'
    const accent = style.getPropertyValue('--pt-accent').trim() || '#a83a26'
    const accent2 = style.getPropertyValue('--pt-accent-2').trim() || '#1d354f'

    // Background
    ctx.fillStyle = surfaceAlt
    ctx.fillRect(0, 0, width, height)

    const topPad = 18
    const bottomPad = 16
    const waveHeight = height - topPad - bottomPad
    const midY = topPad + waveHeight / 2

    // Subtle center baseline
    ctx.strokeStyle = borderSubtle
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(0, midY)
    ctx.lineTo(width, midY)
    ctx.stroke()

    const dur = Math.max(0.1, effectiveDuration)
    const gridStep = dur <= 30 ? 2 : dur <= 90 ? 5 : dur <= 240 ? 15 : 30
    ctx.fillStyle = inkMuted
    ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace'
    ctx.textAlign = 'left'
    for (let s = 0; s <= dur; s += gridStep) {
      const x = (s / dur) * width
      ctx.strokeStyle = borderSubtle
      ctx.beginPath()
      ctx.moveTo(x, height - bottomPad)
      ctx.lineTo(x, height - bottomPad + 4)
      ctx.stroke()
      if (x < width - 34) {
        ctx.fillText(`${pad2(Math.floor(s / 60))}:${pad2(s % 60)}`, x + 3, height - 4)
      }
    }

    // Waveform bars
    const playProgress = Math.max(0, Math.min(1, currentTimeSec / dur))
    const playX = playProgress * width
    const peaks = track?.peaks
    const barCount = Math.max(60, Math.min(260, Math.floor(width / 3.5)))
    const barStep = width / barCount
    const barW = Math.max(1.5, barStep * 0.62)

    for (let i = 0; i < barCount; i++) {
      const x = i * barStep
      let amp = 0.08
      if (peaks && peaks.length > 0) {
        const startBucket = Math.floor((i / barCount) * peaks.length)
        const endBucket = Math.max(
          startBucket + 1,
          Math.floor(((i + 1) / barCount) * peaks.length),
        )
        let maxP = 0
        for (let b = startBucket; b < endBucket && b < peaks.length; b++) {
          if (peaks[b] > maxP) maxP = peaks[b]
        }
        amp = Math.max(0.05, Math.min(1, maxP))
      } else {
        amp = 0.08 + 0.05 * Math.abs(Math.sin(i * 0.25))
      }

      const h = Math.max(3, amp * (waveHeight - 6))
      ctx.fillStyle = x <= playX ? accent : inkMuted
      ctx.globalAlpha = x <= playX ? 0.9 : track ? 0.42 : 0.22
      ctx.fillRect(x, midY - h / 2, barW, h)
    }
    ctx.globalAlpha = 1

    // Synced lyric cue markers (offset-adjusted to match playback coordinates)
    for (let i = 0; i < sortedTimedLines.length; i++) {
      const cue = sortedTimedLines[i]
      const cueAudioSec = (cue.timeMs - meta.offsetMs) / 1000
      if (cueAudioSec < -0.05 || cueAudioSec > dur + 0.05) continue
      const x = Math.max(1, Math.min(width - 1, (cueAudioSec / dur) * width))
      const isActiveCue = karaokeState.activeIds.has(cue.id)

      ctx.strokeStyle = isActiveCue ? accent : accent2
      ctx.lineWidth = isActiveCue ? 2 : 1
      ctx.globalAlpha = isActiveCue ? 0.95 : 0.65
      ctx.beginPath()
      ctx.moveTo(x, topPad - 4)
      ctx.lineTo(x, height - bottomPad)
      ctx.stroke()

      ctx.fillStyle = isActiveCue ? accent : accent2
      ctx.beginPath()
      ctx.arc(x, topPad - 7, isActiveCue ? 3.5 : 2.5, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1

    // Hover crosshair
    if (hoverSec !== null) {
      const hx = Math.max(0, Math.min(width, (hoverSec / dur) * width))
      ctx.strokeStyle = ink
      ctx.globalAlpha = 0.45
      ctx.setLineDash([3, 3])
      ctx.beginPath()
      ctx.moveTo(hx, 0)
      ctx.lineTo(hx, height - bottomPad)
      ctx.stroke()
      ctx.setLineDash([])
      ctx.globalAlpha = 1
    }

    // Playhead cursor
    ctx.strokeStyle = accent
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(playX, 0)
    ctx.lineTo(playX, height - bottomPad)
    ctx.stroke()

    ctx.fillStyle = accent
    ctx.beginPath()
    ctx.moveTo(playX - 5, 0)
    ctx.lineTo(playX + 5, 0)
    ctx.lineTo(playX, 7)
    ctx.closePath()
    ctx.fill()
  }, [
    currentTimeSec,
    effectiveDuration,
    hoverSec,
    karaokeState.activeIds,
    meta.offsetMs,
    sortedTimedLines,
    themeTick,
    track,
    waveformWidth,
  ])

  const secFromPointerEvent = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>): number => {
      const rect = e.currentTarget.getBoundingClientRect()
      const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)))
      return ratio * effectiveDuration
    },
    [effectiveDuration],
  )

  const handleWaveformPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    isScrubbingRef.current = true
    e.currentTarget.setPointerCapture(e.pointerId)
    seekToSec(secFromPointerEvent(e))
  }

  const handleWaveformPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const sec = secFromPointerEvent(e)
    setHoverSec(sec)
    if (isScrubbingRef.current) {
      seekToSec(sec)
    }
  }

  const handleWaveformPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (isScrubbingRef.current) {
      isScrubbingRef.current = false
      try {
        e.currentTarget.releasePointerCapture(e.pointerId)
      } catch {
        // ignore if not captured
      }
    }
  }

  /* --------------------------------------------------------------------------
     SMART DRAG & DROP (AUDIO + LYRICS ROUTING, FLICKER-FREE COUNTER)
     -------------------------------------------------------------------------- */

  const handleDropZoneDragEnter = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    dragDepthRef.current += 1
    setIsDraggingAudio(true)
  }

  const handleDropZoneDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
  }

  const handleDropZoneDragLeave = () => {
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1)
    if (dragDepthRef.current === 0) {
      setIsDraggingAudio(false)
    }
  }

  const handleDropZoneDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    dragDepthRef.current = 0
    setIsDraggingAudio(false)
    const droppedFiles = Array.from(e.dataTransfer.files ?? [])
    if (droppedFiles.length === 0) return

    let handledAudio = false
    let handledLyrics = false
    for (const file of droppedFiles) {
      if (isLyricsFilename(file.name)) {
        if (!handledLyrics) {
          handledLyrics = true
          void handleImportLyricsFile(file)
        }
      } else if (!handledAudio) {
        handledAudio = true
        void loadAudioFile(file)
      }
    }
  }

  /* --------------------------------------------------------------------------
     RENDER
     -------------------------------------------------------------------------- */

  const activePointerLine = lines[activePointer] ?? null
  const shiftTargetLineNum =
    lines.length > 0 ? Math.min(activePointer + 1, lines.length) : 1

  return (
    <div className="space-y-4">
      {/* Hidden native audio player & file inputs */}
      <audio
        ref={audioRef}
        src={track?.url}
        preload="metadata"
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onEnded={() => setIsPlaying(false)}
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration
          if (Number.isFinite(d) && d > 0) {
            setDurationSec(d)
          }
        }}
        onTimeUpdate={(e) => {
          if (!isPlaying) {
            setCurrentTimeSec(e.currentTarget.currentTime)
          }
        }}
      />
      <input
        ref={audioFileInputRef}
        type="file"
        accept="audio/*,.mp3,.wav,.m4a,.ogg,.flac,.webm"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) void loadAudioFile(f)
          e.currentTarget.value = ''
        }}
      />
      <input
        ref={lyricsFileInputRef}
        type="file"
        accept=".lrc,.srt,.vtt,.txt,text/plain"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) void handleImportLyricsFile(f)
          e.currentTarget.value = ''
        }}
      />

      {/* Top Stats Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label={copy.statTotalLines} value={stats.total} sub={meta.title || '—'} />
        <StatTile
          label={copy.statSynced}
          value={`${stats.synced} / ${stats.total}`}
          sub={copy.statSyncedPct(stats.pct)}
        />
        <StatTile
          label={copy.statDuration}
          value={track ? formatLrcTimestamp(effectiveDuration * 1000) : copy.statNoAudio}
          sub={
            track
              ? `${(track.sampleRate / 1000).toFixed(1)} kHz · ${track.channels}ch`
              : copy.supportedFormats
          }
        />
        <StatTile
          label={copy.statSpanOffset}
          value={stats.avgSpanSec === '—' ? '—' : `${stats.avgSpanSec}s`}
          sub={copy.statOffsetSub(meta.offsetMs)}
        />
      </div>

      {/* Audio Deck & Interactive Waveform */}
      <ToolPanel
        eyebrow={copy.audioEyebrow}
        title={copy.audioTitle}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {track && (
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={clearAudioTrack}
                title={copy.clearAudio}
              >
                <X className="h-3.5 w-3.5" />
                <span>{copy.clearAudio}</span>
              </ToolButton>
            )}
            <ToolButton
              variant="secondary"
              size="sm"
              onClick={handleGenerateDemoTrack}
              disabled={isGeneratingDemo || isDecodingAudio}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>{isGeneratingDemo ? copy.generatingDemo : copy.generateDemo}</span>
            </ToolButton>
            <ToolButton
              variant="primary"
              size="sm"
              onClick={() => audioFileInputRef.current?.click()}
              disabled={isDecodingAudio}
            >
              {isDecodingAudio ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Upload className="h-3.5 w-3.5" />
              )}
              <span>{isDecodingAudio ? copy.decodingAudio : copy.uploadAudio}</span>
            </ToolButton>
          </div>
        }
      >
        {/* Drag-drop zone & track status */}
        <div
          onDragEnter={handleDropZoneDragEnter}
          onDragOver={handleDropZoneDragOver}
          onDragLeave={handleDropZoneDragLeave}
          onDrop={handleDropZoneDrop}
          className={cn(
            'mb-3 flex flex-wrap items-center justify-between gap-2 border px-3 py-2 text-xs transition-colors',
            isDraggingAudio
              ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)]'
              : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)]',
          )}
        >
          <div className="flex min-w-0 items-center gap-2">
            {isDecodingAudio ? (
              <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[var(--pt-accent)]" />
            ) : (
              <FileAudio className="h-4 w-4 shrink-0 text-[var(--pt-accent)]" />
            )}
            {isDecodingAudio ? (
              <span className="font-medium text-[var(--pt-ink)]">{copy.decodingAudio}</span>
            ) : track ? (
              <span className="truncate font-medium text-[var(--pt-ink)]">{track.name}</span>
            ) : (
              <span className="text-[var(--pt-ink-muted)]">{copy.noAudioBanner}</span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {statusNotice && <ToolBadge tone={statusTone}>{statusNotice}</ToolBadge>}
            {!track && !isDecodingAudio && (
              <span className="hidden text-xs text-[var(--pt-ink-muted)] sm:inline">
                {copy.dropHint}
              </span>
            )}
          </div>
        </div>

        {/* Interactive Canvas Waveform */}
        <div
          ref={waveformWrapRef}
          className="relative overflow-hidden border border-[var(--pt-border)]"
        >
          <canvas
            ref={canvasRef}
            onPointerDown={handleWaveformPointerDown}
            onPointerMove={handleWaveformPointerMove}
            onPointerUp={handleWaveformPointerUp}
            onPointerLeave={() => setHoverSec(null)}
            className="block w-full cursor-ew-resize touch-none"
          />
          {hoverSec !== null && (
            <div className="pointer-events-none absolute top-1.5 right-2 border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-1.5 py-0.5 pt-mono text-xs text-[var(--pt-ink)]">
              [{formatLrcTimestamp(hoverSec * 1000)}]
            </div>
          )}
        </div>
        <p className="mt-1.5 text-xs text-[var(--pt-ink-muted)]">{copy.waveformHint}</p>

        {/* Transport Controls Row */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--pt-border-subtle)] pt-3">
          <div className="flex flex-wrap items-center gap-2">
            <ToolButton
              variant="primary"
              size="md"
              onClick={togglePlayPause}
              disabled={!track}
              className="min-w-[92px]"
            >
              {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              <span>{isPlaying ? copy.pause : copy.play}</span>
            </ToolButton>
            <ToolButton variant="ghost" size="sm" onClick={() => seekDelta(-2)} disabled={!track}>
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{copy.rewind2s}</span>
            </ToolButton>
            <ToolButton variant="ghost" size="sm" onClick={() => seekDelta(2)} disabled={!track}>
              <RotateCw className="h-3.5 w-3.5" />
              <span>{copy.forward2s}</span>
            </ToolButton>

            {/* Live [mm:ss.xx] Readout */}
            <div className="border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-2.5 py-1.5 pt-mono text-xs font-bold tabular-nums text-[var(--pt-ink)]">
              <span className="text-[var(--pt-accent)]">
                [{formatLrcTimestamp(currentTimeSec * 1000)}]
              </span>
              <span className="mx-1 text-[var(--pt-ink-muted)]">/</span>
              <span className="text-[var(--pt-ink-muted)]">
                [{formatLrcTimestamp(effectiveDuration * 1000)}]
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Speed Selector */}
            <div className="flex items-center gap-1.5">
              <span className="pt-label">{copy.speedLabel}</span>
              <div className="flex items-center gap-1">
                {PLAYBACK_RATES.map((rate) => (
                  <button
                    key={rate}
                    type="button"
                    onClick={() => setPlaybackRate(rate)}
                    className={cn(
                      'cursor-pointer border px-1.5 py-1 pt-mono text-xs font-semibold transition-colors',
                      playbackRate === rate
                        ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                        : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-border)]',
                    )}
                  >
                    {rate}×
                  </button>
                ))}
              </div>
            </div>

            {/* Loop Toggle */}
            <ToolToggle checked={loopEnabled} onChange={setLoopEnabled} label={copy.loopLabel} />

            {/* Volume Control */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setMuted((m) => !m)}
                aria-label={copy.volumeLabel}
                className="cursor-pointer p-1 text-[var(--pt-ink-soft)] hover:text-[var(--pt-ink)]"
              >
                {muted || volume === 0 ? (
                  <VolumeX className="h-4 w-4" />
                ) : (
                  <Volume2 className="h-4 w-4" />
                )}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={muted ? 0 : volume}
                onChange={(e) => {
                  const next = Number.parseFloat(e.target.value)
                  if (Number.isFinite(next)) {
                    setVolume(next)
                    if (next > 0 && muted) setMuted(false)
                  }
                }}
                aria-label={copy.volumeLabel}
                className="w-20 accent-[var(--pt-accent)]"
              />
            </div>
          </div>
        </div>
      </ToolPanel>

      {/* Main Workspace Grid: Timeline Editor + Live Karaoke Stage */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* LEFT (7 cols): Tap-to-Sync Lyrics Timeline Editor */}
        <ToolPanel
          className="xl:col-span-7"
          eyebrow={copy.editorEyebrow}
          title={copy.editorTitle}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <ToolButton
                variant={editorTab === 'timeline' ? 'primary' : 'ghost'}
                size="sm"
                onClick={() => setEditorTab('timeline')}
              >
                <ListMusic className="h-3.5 w-3.5" />
                <span>{copy.tabTimeline}</span>
              </ToolButton>
              <ToolButton
                variant={editorTab === 'raw' ? 'primary' : 'ghost'}
                size="sm"
                onClick={switchToRawTab}
              >
                <FileText className="h-3.5 w-3.5" />
                <span>{copy.tabRaw}</span>
              </ToolButton>
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => lyricsFileInputRef.current?.click()}
              >
                <FileUp className="h-3.5 w-3.5" />
                <span>{copy.importFile}</span>
              </ToolButton>
            </div>
          }
        >
          {/* Sample Songs Preset Strip */}
          <div className="mb-3 flex flex-wrap items-center gap-1.5 border-b border-[var(--pt-border-subtle)] pb-3">
            <span className="pt-label mr-1 flex items-center gap-1">
              <Music className="h-3 w-3" />
              {copy.sampleLabel}:
            </span>
            {samplePresets.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => loadSamplePreset(preset)}
                className="inline-flex cursor-pointer items-center gap-1.5 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-2.5 py-1 text-xs font-medium text-[var(--pt-ink)] transition-colors hover:border-[var(--pt-accent)] hover:bg-[var(--pt-accent-soft)]"
              >
                <span>{preset.label}</span>
                <span className="pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                  {preset.badge}
                </span>
              </button>
            ))}
          </div>

          {editorTab === 'timeline' ? (
            <div className="space-y-3">
              {/* Tactile Tap-to-Sync Command Deck */}
              <div className="border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="pt-label">{copy.tapBarTitle}</span>
                      <ToolBadge tone="accent">
                        {activePointerLine
                          ? copy.activeLineLabel(activePointer + 1, lines.length)
                          : copy.allLinesDone}
                      </ToolBadge>
                    </div>
                    <div className="mt-1 truncate text-sm font-semibold text-[var(--pt-ink)]">
                      {activePointerLine
                        ? activePointerLine.text || copy.emptyInstrumentalLine
                        : copy.allLinesDone}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <ToolButton
                      variant="ghost"
                      size="sm"
                      onClick={stepBackAndClear}
                      disabled={activePointer <= 0}
                      title={copy.stepBackTitle}
                    >
                      <StepBack className="h-3.5 w-3.5" />
                      <span>{copy.stepBackBtn}</span>
                    </ToolButton>
                    {activePointer >= lines.length && lines.length > 0 ? (
                      <ToolButton
                        variant="secondary"
                        size="md"
                        onClick={() => setActivePointer(0)}
                      >
                        <Repeat className="h-4 w-4" />
                        <span>{copy.restartCursor}</span>
                      </ToolButton>
                    ) : (
                      <ToolButton
                        variant="primary"
                        size="md"
                        onClick={stampCurrentLine}
                        disabled={lines.length === 0}
                        className="px-5 py-2.5 text-sm font-bold"
                      >
                        <Clock className="h-4 w-4" />
                        <span>{copy.stampBtn}</span>
                        <span className="ml-1 border border-current/30 px-1.5 py-0.5 pt-mono text-[0.75rem] opacity-90">
                          {copy.stampKeyBadge}
                        </span>
                      </ToolButton>
                    )}
                  </div>
                </div>
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--pt-border-subtle)] pt-2">
                  <ToolToggle
                    checked={tapShortcutsEnabled}
                    onChange={setTapShortcutsEnabled}
                    label={copy.shortcutsToggle}
                  />
                  <span className="flex items-center gap-1 text-xs text-[var(--pt-ink-muted)]">
                    <Keyboard className="h-3 w-3" />
                    {copy.shortcutsHint}
                  </span>
                </div>
              </div>

              {/* Batch Shift, Undo/Redo & Utility Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-elevated)] px-3 py-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--pt-ink-muted)]" />
                  <span className="pt-label">{copy.batchShiftLabel}</span>
                  <ToolInput
                    size="sm"
                    type="number"
                    step={50}
                    value={batchShiftInput}
                    onChange={(e) => setBatchShiftInput(e.target.value)}
                    className="pt-mono w-20 px-2 py-1"
                  />
                  <ToolButton
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      const val = Number.parseInt(batchShiftInput, 10)
                      if (Number.isFinite(val)) applyBatchShift(val, 0)
                    }}
                  >
                    {copy.applyShiftAll}
                  </ToolButton>
                  <ToolButton
                    variant="ghost"
                    size="sm"
                    disabled={lines.length === 0 || activePointer >= lines.length}
                    onClick={() => {
                      const val = Number.parseInt(batchShiftInput, 10)
                      if (Number.isFinite(val)) applyBatchShift(val, activePointer)
                    }}
                  >
                    {copy.applyShiftFromLine(shiftTargetLineNum)}
                  </ToolButton>
                  <div className="flex items-center gap-1">
                    {[-500, -100, 100, 500].map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => applyBatchShift(d, 0)}
                        className="cursor-pointer border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-1.5 py-0.5 pt-mono text-[0.75rem] font-medium text-[var(--pt-ink-soft)] hover:border-[var(--pt-border)] hover:text-[var(--pt-ink)]"
                      >
                        {d > 0 ? `+${d}` : d}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <ToolButton
                    variant="ghost"
                    size="sm"
                    onClick={handleUndo}
                    disabled={pastStack.length === 0}
                    title={copy.undoTitle}
                  >
                    <Undo2 className="h-3 w-3" />
                    <span>{copy.undoBtn}</span>
                  </ToolButton>
                  <ToolButton
                    variant="ghost"
                    size="sm"
                    onClick={handleRedo}
                    disabled={futureStack.length === 0}
                    title={copy.redoTitle}
                  >
                    <Redo2 className="h-3 w-3" />
                    <span>{copy.redoBtn}</span>
                  </ToolButton>
                  <ToolButton variant="ghost" size="sm" onClick={sortLinesByTime}>
                    <ArrowDownUp className="h-3 w-3" />
                    <span>{copy.sortByTime}</span>
                  </ToolButton>
                  <ToolButton variant="ghost" size="sm" onClick={removeEmptyLines}>
                    <Wand2 className="h-3 w-3" />
                    <span>{copy.removeEmpty}</span>
                  </ToolButton>
                  <ToolButton variant="ghost" size="sm" onClick={clearAllTimestamps}>
                    <Eraser className="h-3 w-3" />
                    <span>{copy.stripTimestamps}</span>
                  </ToolButton>
                </div>
              </div>

              {/* Timeline Rows List (auto-scrolls smoothly with activePointer) */}
              <div
                ref={timelineListRef}
                className="relative max-h-[460px] space-y-1.5 overflow-y-auto pr-1"
              >
                {lines.map((line, idx) => {
                  const isPointer = idx === activePointer
                  const isCurrentlyPlaying = karaokeState.activeIds.has(line.id)

                  return (
                    <div
                      key={line.id}
                      ref={(node) => {
                        if (node) timelineRowRefs.current.set(line.id, node)
                        else timelineRowRefs.current.delete(line.id)
                      }}
                      className={cn(
                        'flex flex-wrap items-center gap-1.5 border px-2 py-1.5 transition-colors sm:flex-nowrap',
                        isPointer
                          ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)]'
                          : isCurrentlyPlaying
                            ? 'border-[var(--pt-accent-2)] bg-[var(--pt-surface-elevated)]'
                            : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] hover:border-[var(--pt-border)]',
                      )}
                    >
                      {/* Line pointer button */}
                      <button
                        type="button"
                        onClick={() => setActivePointer(idx)}
                        title={copy.activeLineLabel(idx + 1, lines.length)}
                        className={cn(
                          'flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center border pt-mono text-xs font-bold transition-colors',
                          isPointer
                            ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                            : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
                        )}
                      >
                        {idx + 1}
                      </button>

                      {/* Seek to line button (offset-adjusted) */}
                      <button
                        type="button"
                        disabled={line.timeMs === null}
                        onClick={() => {
                          if (line.timeMs !== null) {
                            seekToSec(Math.max(0, (line.timeMs - meta.offsetMs) / 1000))
                          }
                        }}
                        title={copy.seekToLineTitle}
                        className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-accent)] hover:text-[var(--pt-accent)] disabled:cursor-not-allowed disabled:opacity-35"
                      >
                        <Play className="h-3 w-3" />
                      </button>

                      {/* Inline Editable Timestamp */}
                      <TimestampInput
                        valueMs={line.timeMs}
                        onCommit={(nextMs) => updateLineTime(line.id, nextMs)}
                        ariaLabel={`${copy.colTime} #${idx + 1}`}
                      />

                      {/* Quick Micro-Nudge Buttons (disabled when untimed) */}
                      <div className="flex shrink-0 items-center gap-0.5">
                        {([-200, -50, 50, 200] as const).map((delta) => (
                          <button
                            key={delta}
                            type="button"
                            disabled={line.timeMs === null}
                            onClick={() => nudgeLineTime(line.id, delta)}
                            title={
                              line.timeMs === null
                                ? copy.nudgeDisabledTitle
                                : copy.nudgeTitle(delta)
                            }
                            className="cursor-pointer border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-1 py-1 pt-mono text-[0.75rem] text-[var(--pt-ink-muted)] hover:border-[var(--pt-border)] hover:text-[var(--pt-ink)] disabled:cursor-not-allowed disabled:opacity-35"
                          >
                            {delta > 0 ? `+${delta}` : delta}
                          </button>
                        ))}
                      </div>

                      {/* Inline Lyric Text Input (16px on mobile to prevent iOS Safari zoom) */}
                      <input
                        type="text"
                        value={line.text}
                        onChange={(e) => updateLineText(line.id, e.target.value)}
                        placeholder={copy.lyricPlaceholder}
                        aria-label={`${copy.colLyric} #${idx + 1}`}
                        className="pt-input min-w-[140px] flex-1 px-2.5 py-1 text-base sm:text-xs"
                      />

                      {/* Row Actions */}
                      <div className="flex shrink-0 items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => insertLineAfter(idx)}
                          title={copy.insertBelowTitle}
                          className="cursor-pointer p-1 text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => duplicateLine(idx)}
                          title={copy.duplicateTitle}
                          className="cursor-pointer p-1 text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => updateLineTime(line.id, null)}
                          disabled={line.timeMs === null}
                          title={copy.clearTimeTitle}
                          className="cursor-pointer p-1 text-[var(--pt-ink-muted)] hover:text-[var(--pt-warning)] disabled:opacity-30"
                        >
                          <Eraser className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteLine(idx)}
                          title={copy.deleteLineTitle}
                          className="cursor-pointer p-1 text-[var(--pt-ink-muted)] hover:text-[var(--pt-danger)]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>

              <div className="flex justify-end pt-1">
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => insertLineAfter(lines.length - 1)}
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{copy.addLine}</span>
                </ToolButton>
              </div>
            </div>
          ) : (
            /* RAW LYRICS & IMPORT TAB */
            <div className="space-y-3">
              <ToolField
                label={copy.rawLyricsLabel}
                hint={copy.rawLyricsHint}
                actions={
                  <div className="flex flex-wrap items-center gap-1.5">
                    <ToolButton
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        setRawDraft((prev) =>
                          prev
                            .split('\n')
                            .map((l) => stripLrcTags(l))
                            .join('\n'),
                        )
                      }
                    >
                      <Eraser className="h-3 w-3" />
                      <span>{copy.stripTagsInRaw}</span>
                    </ToolButton>
                    <ToolButton
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        setRawDraft((prev) =>
                          prev
                            .split('\n')
                            .filter((l) => l.trim().length > 0)
                            .join('\n'),
                        )
                      }
                    >
                      <Wand2 className="h-3 w-3" />
                      <span>{copy.removeEmptyInRaw}</span>
                    </ToolButton>
                  </div>
                }
              >
                <ToolTextarea
                  rows={14}
                  value={rawDraft}
                  onChange={(e) => setRawDraft(e.target.value)}
                  placeholder={copy.rawPlaceholder}
                  className="pt-mono text-xs leading-relaxed"
                />
              </ToolField>

              <div className="flex flex-wrap items-center gap-2">
                <ToolButton variant="primary" size="md" onClick={applyRawLyricsReplace}>
                  <ListMusic className="h-4 w-4" />
                  <span>{copy.applyRawReplace}</span>
                </ToolButton>
                <ToolButton variant="secondary" size="md" onClick={applyRawLyricsPreserve}>
                  <Clock className="h-4 w-4" />
                  <span>{copy.applyRawPreserve}</span>
                </ToolButton>
              </div>
            </div>
          )}
        </ToolPanel>

        {/* RIGHT (5 cols): Live Karaoke Stage Preview */}
        <ToolPanel
          dark
          className="flex flex-col xl:col-span-5"
          eyebrow={copy.karaokeEyebrow}
          title={copy.karaokeTitle}
          actions={
            <div className="flex items-center gap-1.5">
              <ToolBadge tone="accent">
                <Mic2 className="h-3 w-3" />
                <span>
                  {sortedTimedLines.length > 0 && karaokeState.firstActiveIndex >= 0
                    ? copy.karaokeLineCounter(
                        karaokeState.firstActiveIndex + 1,
                        sortedTimedLines.length,
                      )
                    : `0 / ${sortedTimedLines.length}`}
                </span>
              </ToolBadge>
              <button
                type="button"
                disabled={karaokeState.firstActiveIndex <= 0}
                onClick={() => {
                  const prev = sortedTimedLines[Math.max(0, karaokeState.firstActiveIndex - 1)]
                  if (prev) seekToSec(Math.max(0, (prev.timeMs - meta.offsetMs) / 1000))
                }}
                aria-label={copy.prevCueAria}
                className="cursor-pointer border border-white/20 p-1 text-[var(--pt-surface-dark-ink)] hover:border-white/50 disabled:opacity-30"
              >
                <ChevronUp className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                disabled={
                  karaokeState.lastActiveIndex >= sortedTimedLines.length - 1 ||
                  sortedTimedLines.length === 0
                }
                onClick={() => {
                  const nextIdx =
                    karaokeState.lastActiveIndex < 0 ? 0 : karaokeState.lastActiveIndex + 1
                  const next = sortedTimedLines[nextIdx]
                  if (next) seekToSec(Math.max(0, (next.timeMs - meta.offsetMs) / 1000))
                }}
                aria-label={copy.nextCueAria}
                className="cursor-pointer border border-white/20 p-1 text-[var(--pt-surface-dark-ink)] hover:border-white/50 disabled:opacity-30"
              >
                <ChevronDown className="h-3.5 w-3.5" />
              </button>
            </div>
          }
        >
          {/* Active Line Spotlight Banner (supports simultaneous bilingual lines) */}
          <div className="mb-3 border border-white/20 bg-black/20 p-3">
            <div className="flex items-center justify-between gap-2 pt-mono text-xs text-[var(--pt-surface-dark-muted)]">
              <span className="truncate">{meta.title || copy.untitledTrack}</span>
              <span className="shrink-0">[{formatLrcTimestamp(currentTimeSec * 1000)}]</span>
            </div>
            <div className="mt-2 flex min-h-[2.75rem] flex-col items-center justify-center gap-0.5 text-center leading-snug text-[var(--pt-surface-dark-ink)]">
              {activeKaraokeLines.length > 0 ? (
                activeKaraokeLines.map((activeLine, i) => (
                  <div
                    key={activeLine.id}
                    className={
                      i === 0
                        ? 'text-lg font-bold'
                        : 'text-sm font-medium text-[var(--pt-surface-dark-muted)]'
                    }
                  >
                    {activeLine.text || '♪'}
                  </div>
                ))
              ) : (
                <div className="text-lg font-bold">{copy.karaokeWaiting}</div>
              )}
            </div>
            {/* Progress Bar to Next Synced Cue */}
            <div className="mt-2.5 h-1.5 w-full overflow-hidden bg-white/15">
              <div
                className="h-full bg-[var(--pt-accent)] transition-[width] duration-75"
                style={{ width: `${Math.round(karaokeState.progress * 100)}%` }}
              />
            </div>
          </div>

          {/* Scrollable Synchronized Lyrics List */}
          <div
            ref={karaokeBoxRef}
            className="relative flex-1 space-y-1.5 overflow-y-auto border border-white/15 bg-black/15 p-3"
            style={{ maxHeight: 420, minHeight: 300 }}
          >
            {sortedTimedLines.length === 0 ? (
              <div className="flex h-full min-h-[240px] flex-col items-center justify-center gap-2 text-center text-xs text-[var(--pt-surface-dark-muted)]">
                <Mic2 className="h-6 w-6 opacity-50" />
                <p className="max-w-xs">{copy.karaokeNoSynced}</p>
              </div>
            ) : (
              sortedTimedLines.map((cue, idx) => {
                const isActive = karaokeState.activeIds.has(cue.id)
                const isPast =
                  karaokeState.firstActiveIndex >= 0 && idx < karaokeState.firstActiveIndex

                return (
                  <button
                    key={cue.id}
                    ref={(node) => {
                      if (node) karaokeItemRefs.current.set(cue.id, node)
                      else karaokeItemRefs.current.delete(cue.id)
                    }}
                    type="button"
                    onClick={() => {
                      const seekMs = Math.max(0, cue.timeMs - meta.offsetMs)
                      seekToSec(seekMs / 1000)
                    }}
                    className={cn(
                      'group flex w-full cursor-pointer items-baseline gap-3 border px-3 py-2 text-left transition-all',
                      isActive
                        ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                        : isPast
                          ? 'border-transparent bg-transparent text-[var(--pt-surface-dark-muted)] opacity-60 hover:border-white/20 hover:opacity-90'
                          : 'border-transparent bg-white/5 text-[var(--pt-surface-dark-ink)] opacity-85 hover:border-white/25 hover:opacity-100',
                    )}
                  >
                    <span className="shrink-0 pt-mono text-xs opacity-80">
                      [{formatLrcTimestamp(cue.timeMs)}]
                    </span>
                    <span
                      className={cn(
                        'flex-1 transition-all',
                        isActive ? 'text-base font-bold leading-snug' : 'text-sm leading-snug',
                      )}
                    >
                      {cue.text || '♪'}
                    </span>
                  </button>
                )
              })
            )}
          </div>

          <p className="mt-2 text-xs text-[var(--pt-surface-dark-muted)]">{copy.karaokeHint}</p>
        </ToolPanel>
      </div>

      {/* Bottom Grid: ID3 Metadata + Multi-Format Live Export */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Metadata Panel (4 cols) */}
        <ToolPanel className="lg:col-span-4" eyebrow={copy.metaEyebrow} title={copy.metaTitle}>
          <div className="space-y-3">
            <ToolField label={copy.metaSongTitle}>
              <ToolInput
                value={meta.title}
                onChange={(e) => {
                  hasUserModifiedRef.current = true
                  setMeta((m) => ({ ...m, title: e.target.value }))
                }}
                placeholder={copy.metaTitlePlaceholder}
              />
            </ToolField>
            <ToolField label={copy.metaArtist}>
              <ToolInput
                value={meta.artist}
                onChange={(e) => {
                  hasUserModifiedRef.current = true
                  setMeta((m) => ({ ...m, artist: e.target.value }))
                }}
                placeholder={copy.metaArtistPlaceholder}
              />
            </ToolField>
            <ToolField label={copy.metaAlbum}>
              <ToolInput
                value={meta.album}
                onChange={(e) => {
                  hasUserModifiedRef.current = true
                  setMeta((m) => ({ ...m, album: e.target.value }))
                }}
                placeholder={copy.metaAlbumPlaceholder}
              />
            </ToolField>
            <ToolField label={copy.metaOffset} hint={copy.metaOffsetHint}>
              <div className="flex flex-wrap items-center gap-2">
                <ToolInput
                  type="text"
                  inputMode="numeric"
                  value={offsetDraft}
                  onChange={(e) => {
                    hasUserModifiedRef.current = true
                    const nextRaw = e.target.value
                    setOffsetDraft(nextRaw)
                    const trimmed = nextRaw.trim()
                    if (/^-?\d+$/.test(trimmed)) {
                      const parsed = Number.parseInt(trimmed, 10)
                      if (Number.isFinite(parsed)) {
                        setMeta((m) => ({ ...m, offsetMs: clampOffsetMs(parsed) }))
                      }
                    }
                  }}
                  onBlur={() => {
                    const trimmed = offsetDraft.trim()
                    if (!trimmed) {
                      setMeta((m) => ({ ...m, offsetMs: 0 }))
                      setOffsetDraft('0')
                      return
                    }
                    if (/^-?\d+$/.test(trimmed)) {
                      const parsed = clampOffsetMs(Number.parseInt(trimmed, 10))
                      setMeta((m) => ({ ...m, offsetMs: parsed }))
                      setOffsetDraft(String(parsed))
                    } else {
                      setOffsetDraft(String(meta.offsetMs))
                    }
                  }}
                  className="pt-mono min-w-[96px] flex-1"
                />
                <ToolSelect
                  size="sm"
                  aria-label={copy.metaOffset}
                  value=""
                  onChange={(e) => {
                    const delta = Number.parseInt(e.target.value, 10)
                    if (Number.isFinite(delta)) {
                      hasUserModifiedRef.current = true
                      const nextOffset = delta === 0 ? 0 : clampOffsetMs(meta.offsetMs + delta)
                      setMeta((m) => ({ ...m, offsetMs: nextOffset }))
                      setOffsetDraft(String(nextOffset))
                    }
                  }}
                  className="w-auto max-w-full"
                >
                  <option value="" disabled>
                    {copy.offsetPresetLabel}
                  </option>
                  <option value="-250">-250 ms</option>
                  <option value="-100">-100 ms</option>
                  <option value="0">{copy.offsetResetZero}</option>
                  <option value="100">+100 ms</option>
                  <option value="250">+250 ms</option>
                </ToolSelect>
              </div>
            </ToolField>
          </div>
        </ToolPanel>

        {/* Export Panel (8 cols) */}
        <ToolPanel
          className="lg:col-span-8"
          eyebrow={copy.exportEyebrow}
          title={copy.exportTitle}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <CopyButton value={exportOutput} />
              <ToolButton
                variant="primary"
                size="sm"
                disabled={!exportOutput.trim()}
                onClick={() => {
                  const base =
                    track && !track.isDemo
                      ? sanitizeExportBasename(
                          stripFileExtension(track.name),
                          sanitizeExportBasename(meta.title),
                        )
                      : sanitizeExportBasename(meta.title)
                  downloadTextFile(exportOutput, `${base}.${exportFormat}`)
                  trackToolOutput('download')
                }}
              >
                <Download className="h-3.5 w-3.5" />
                <span>{copy.downloadBtn(exportFormat)}</span>
              </ToolButton>
            </div>
          }
        >
          {/* Format Tabs */}
          <div className="mb-3 flex flex-wrap items-center gap-1.5">
            {(['lrc', 'srt', 'vtt', 'txt'] as const).map((fmt) => (
              <ToolButton
                key={fmt}
                variant={exportFormat === fmt ? 'primary' : 'ghost'}
                size="sm"
                onClick={() => setExportFormat(fmt)}
              >
                {copy.formatLabels[fmt]}
              </ToolButton>
            ))}
          </div>

          <CodeOutput
            value={exportOutput}
            placeholder={copy.exportEmptyHint}
            copyable={false}
            className="max-h-[300px] overflow-y-auto"
          />
        </ToolPanel>
      </div>
    </div>
  )
}
