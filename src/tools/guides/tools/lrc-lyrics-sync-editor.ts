import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Tap-sync song lyrics to audio completely offline in your browser with an interactive Canvas waveform, real-time Karaoke stage preview, and multi-format export. Drop any local MP3/WAV/M4A/OGG/FLAC/WebM file—or synthesize the built-in 24-second 100 BPM chord progression demo track—stamp `[mm:ss.xx]` timestamps on the beat with Space/Enter, fine-tune cues down to ±50 ms, and export standard `.lrc`, SubRip `.srt`, WebVTT `.vtt`, or plain text.',
    specs: [
      {
        label: 'Interactive Waveform & Built-in Synth Demo',
        value:
          'Decode local audio via Web Audio API into a scrubbable Canvas waveform with lyric cue markers, playhead cursor, ±3s skip, 0.5×–1.5× playback speed, loop, and volume—or generate a 24s 100 BPM stereo WAV backing track on the spot',
      },
      {
        label: 'Live Tap-to-Sync & Per-Line Micro-Nudge',
        value:
          'Press Space or Enter to stamp exact `[mm:ss.xx]` timestamps onto the active line and auto-advance, step back with Backspace, nudge individual cues by ±50 ms / ±200 ms, apply global batch offset shifts, sort by time, or import existing `.lrc`/`.srt`/`.vtt` files',
      },
      {
        label: 'Real-Time Karaoke Stage Preview',
        value:
          'Follow live playback with accented active-line highlighting, smooth progress bar to the next cue, auto-scrolling stage list, and click-to-seek on any synced lyric line while respecting `[offset:]` timing',
      },
      {
        label: 'ID3 Header Tags & Multi-Format Export',
        value:
          'Edit `[ti:]`, `[ar:]`, `[al:]`, and `[offset:]` metadata headers and copy or download clean `.lrc`, auto-timed `.srt`, `.vtt`, and plain `.txt` files with zero server uploads',
      },
    ],
  },
  'zh-CN': {
    summary:
      '纯浏览器本地运行的 LRC 歌词打轴与同步编辑器，集成可拖动交互式波形轨道、实时卡拉OK高亮舞台与多格式导出。支持上传本地 MP3/WAV/M4A/OGG/FLAC/WebM 音频，或一键合成内置 24 秒 100 BPM 和弦伴奏直接练习；跟着节拍按 Space/Enter 实时敲击打上 `[mm:ss.xx]` 时间戳，支持单行 ±50ms 微调与全局平移，并一键导出标准 `.lrc`、`.srt`、`.vtt` 与纯文本。',
    specs: [
      {
        label: '交互式音频波形与内置合成演示伴奏',
        value:
          '通过 Web Audio API 本地解码渲染可点击拖动的 Canvas 波形并叠加歌词时间标记，支持 0.5×–1.5× 倍速、±3 秒快退快进、循环与音量控制，并可零上传即时合成 24 秒 100 BPM 立体声 WAV 练习伴奏',
      },
      {
        label: '实时敲击打轴与单行毫秒微调',
        value:
          '播放时按 Space / Enter 自动为当前行打上精确 `[mm:ss.xx]` 时间戳并跳至下一行，Backspace 回退重打；支持 ±50ms / ±200ms 快捷微调、全局批量偏移、按时间排序及导入现有 `.lrc`/`.srt`/`.vtt` 文件',
      },
      {
        label: '卡拉OK 实时同步预览舞台',
        value:
          '实时跟随音频播放高亮当前句并显示距下一句的进度条，自动居中滚动歌词列表，点击舞台中任意已打轴歌词行即可瞬间跳转定位播放',
      },
      {
        label: 'ID3 元信息标签与多格式实时导出',
        value:
          '内置曲名 `[ti:]`、歌手 `[ar:]`、专辑 `[al:]` 与全局偏移 `[offset:]` 编辑，实时生成并支持一键复制或下载标准 `.lrc`、自动计算结束时间的 `.srt`、WebVTT `.vtt` 及纯文本 `.txt`',
      },
    ],
  },
  ja: {
    summary:
      'ブラウザ内だけで完結する LRC 歌詞タイムスタンプ同期エディターです。インタラクティブな波形キャンバス、リアルタイム・カラオケステージ、多形式書き出しを一体化。ローカルの MP3/WAV/M4A/OGG/FLAC/WebM 音声はもちろん、内蔵の24秒 100 BPM シンセ伴奏をその場で生成して Space/Enter でタップ同期でき、±50 ms 微調整から `.lrc`・`.srt`・`.vtt`・テキスト書き出しまでオフラインで完了します。',
    specs: [
      {
        label: 'インタラクティブ波形＆内蔵シンセデモ伴奏',
        value:
          'Web Audio API でローカル音声をデコードしてシーク可能な波形と歌詞マーカーを描画。0.5×〜1.5× 再生速度・±3秒スキップ・ループ・音量調整に加え、24秒 100 BPM ステレオ WAV 伴奏をワンクリック生成可能',
      },
      {
        label: 'ライブタップ同期＆行ごとのミリ秒微調整',
        value:
          'Space / Enter で現在行に `[mm:ss.xx]` を刻印して自動送り、Backspace で前の行へ戻って打ち直し可能。±50 ms / ±200 ms ナッジ、全体一括オフセット、時間順ソート、既存 `.lrc`/`.srt`/`.vtt` 読込に対応',
      },
      {
        label: 'リアルタイム・カラオケステージプレビュー',
        value:
          '再生位置に合わせて現在行をハイライトし、次のフレーズまでの進捗バーと自動スクロールを表示。任意の同期済み行をクリックして即座にシーク再生でき、`[offset:]` 補正もリアルタイム反映',
      },
      {
        label: 'ID3 メタデータ＆マルチフォーマット書き出し',
        value:
          '`[ti:]`・`[ar:]`・`[al:]`・`[offset:]` ヘッダー編集に対応し、標準 `.lrc`・終了時刻自動算出の `.srt`・WebVTT `.vtt`・プレーン `.txt` を完全ローカルでコピー＆ダウンロード可能',
      },
    ],
  },
}

export default guide
