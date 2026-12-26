import type { LocaleId } from '#/i18n/types'
import type { LyricLine, SamplePreset } from './lrcEngine'

export const SAMPLE_SONGS: Record<LocaleId, SamplePreset[]> = {
  en: [
    {
      id: 'synthwave',
      label: 'Midnight Tape (Synced)',
      badge: '100 BPM · Synced',
      meta: {
        title: 'Midnight Cassette Loop',
        artist: 'PaneTool Studio',
        album: 'Hall V Sessions',
        offsetMs: 0,
      },
      lines: [
        { timeMs: 0, text: '(Warm synth intro — 1 bar)' },
        { timeMs: 2400, text: 'City lights flicker on the midnight glass' },
        { timeMs: 4800, text: 'Tracing quiet echoes as the night trains pass' },
        { timeMs: 7200, text: 'Hold the tape steady while the chords unwind' },
        { timeMs: 9600, text: 'Every little timestamp leaves the noise behind' },
        { timeMs: 12000, text: 'Tap on the downbeat, catch the glowing line' },
        { timeMs: 14400, text: 'Syncing every syllable in golden time' },
        { timeMs: 16800, text: 'Soft electric piano fading in the rain' },
        { timeMs: 19200, text: 'Spin it back to zero, play the loop again' },
        { timeMs: 21600, text: '(Outro fade — Cmaj7)' },
      ],
    },
    {
      id: 'lantern',
      label: 'Paper Lantern (Tap Practice)',
      badge: 'Unsynced · Practice',
      meta: {
        title: 'Paper Lantern Rain',
        artist: 'Night Desk Quartet',
        album: 'Local Audio Demos',
        offsetMs: 0,
      },
      lines: [
        { timeMs: null, text: 'Raindrops drumming on the cedar eaves' },
        { timeMs: null, text: 'Amber lanterns swaying in the evening breeze' },
        { timeMs: null, text: 'Ink upon the margin, melody in mind' },
        { timeMs: null, text: 'Counting every measure we can leave behind' },
        { timeMs: null, text: 'Step into the chorus as the bass drops low' },
        { timeMs: null, text: 'Watch the quiet skyline catch a warmer glow' },
        { timeMs: null, text: 'Keep the rhythm breathing till the final bar' },
        { timeMs: null, text: 'Every synced horizon feels just where we are' },
      ],
    },
    {
      id: 'espresso',
      label: 'Espresso & Code (Synced)',
      badge: 'Upbeat · Synced',
      meta: {
        title: 'Espresso & Clean Commits',
        artist: 'Zero-Upload Trio',
        album: 'Browser Local Vol. 1',
        offsetMs: 0,
      },
      lines: [
        { timeMs: 2400, text: 'Double shot steaming on a Tuesday dawn' },
        { timeMs: 4800, text: 'Cursor blinking steady while the builds run on' },
        { timeMs: 7200, text: 'No cloud server waiting, everything stays here' },
        { timeMs: 9600, text: 'Waveform painted crisp and every vocal clear' },
        { timeMs: 12000, text: 'Nudge fifty milliseconds, lock it to the snare' },
        { timeMs: 14400, text: 'Karaoke spotlight shining everywhere' },
        { timeMs: 16800, text: 'Export LRC, WebVTT, and clean SRT' },
        { timeMs: 19200, text: 'Ship it to the player in perfect harmony' },
      ],
    },
  ],
  'zh-CN': [
    {
      id: 'synthwave',
      label: '午夜磁带（已打轴）',
      badge: '100 BPM · 已同步',
      meta: {
        title: '午夜磁带回响',
        artist: 'PaneTool 声音工坊',
        album: 'V 馆录音室',
        offsetMs: 0,
      },
      lines: [
        { timeMs: 0, text: '（电钢前奏 — 1 小节）' },
        { timeMs: 2400, text: '城市霓虹落在午夜的玻璃窗' },
        { timeMs: 4800, text: '末班列车穿过安静的旧街巷' },
        { timeMs: 7200, text: '按住磁带节拍让和弦慢慢淌' },
        { timeMs: 9600, text: '每一格时间戳把喧嚣轻轻藏' },
        { timeMs: 12000, text: '跟着重拍敲下此刻高亮的诗行' },
        { timeMs: 14400, text: '每个音节都与鼓点严丝合缝相撞' },
        { timeMs: 16800, text: '温柔电钢声在雨夜缓缓收场' },
        { timeMs: 19200, text: '倒带回到零点再把副歌轻唱' },
        { timeMs: 21600, text: '（尾奏渐弱 — Cmaj7）' },
      ],
    },
    {
      id: 'lantern',
      label: '纸灯细雨（待打轴练习）',
      badge: '未同步 · 练习稿',
      meta: {
        title: '纸灯细雨夜',
        artist: '书桌四重奏',
        album: '本地打轴练习集',
        offsetMs: 0,
      },
      lines: [
        { timeMs: null, text: '细雨轻轻敲打檐下的木栏' },
        { timeMs: null, text: '纸灯摇曳照亮微凉的傍晚' },
        { timeMs: null, text: '随手记下几句未完的旋律' },
        { timeMs: null, text: '一拍一拍校准流逝的思绪' },
        { timeMs: null, text: '低音落下时刻正好进副歌' },
        { timeMs: null, text: '窗外整片夜色染上了暖色' },
        { timeMs: null, text: '守住这段呼吸直到尾奏响' },
        { timeMs: null, text: '字字合拍便是此刻的微光' },
      ],
    },
    {
      id: 'espresso',
      label: '浓缩咖啡与代码（已打轴）',
      badge: '轻快 · 已同步',
      meta: {
        title: '浓缩咖啡与洁净提交',
        artist: '零上传三重奏',
        album: '纯本地专辑 Vol.1',
        offsetMs: 0,
      },
      lines: [
        { timeMs: 2400, text: '周二清晨刚萃好的双份浓缩香' },
        { timeMs: 4800, text: '光标稳稳闪烁在终端屏幕中央' },
        { timeMs: 7200, text: '无需上传云端一切留在本机舱' },
        { timeMs: 9600, text: '波形清晰铺开人声鼓点全在场' },
        { timeMs: 12000, text: '微调五十毫秒刚好踩在军鼓上' },
        { timeMs: 14400, text: '卡拉OK舞台瞬间点亮这一行' },
        { timeMs: 16800, text: '一键导出 LRC、SRT 与 VTT 档' },
        { timeMs: 19200, text: '放进播放器里句句精准不走样' },
      ],
    },
  ],
  ja: [
    {
      id: 'synthwave',
      label: 'ミッドナイト・テープ（同期済）',
      badge: '100 BPM · 同期済',
      meta: {
        title: 'ミッドナイト・カセット',
        artist: 'PaneTool スタジオ',
        album: 'Hall V セッション',
        offsetMs: 0,
      },
      lines: [
        { timeMs: 0, text: '（エレクトリックピアノ・イントロ）' },
        { timeMs: 2400, text: '真夜中の窓辺にネオンが揺れてる' },
        { timeMs: 4800, text: '終電の余韻が静かに消えてく' },
        { timeMs: 7200, text: 'テープの回転にコードを預けて' },
        { timeMs: 9600, text: 'タイムスタンプ一つで雑音を忘れて' },
        { timeMs: 12000, text: '頭拍に合わせて光る行を刻もう' },
        { timeMs: 14400, text: 'すべての言葉がリズムに溶け合う' },
        { timeMs: 16800, text: '雨音に溶けるピアノのやさしい響き' },
        { timeMs: 19200, text: 'ゼロに巻き戻して何度でも再生しよう' },
        { timeMs: 21600, text: '（アウトロ・フェード — Cmaj7）' },
      ],
    },
    {
      id: 'lantern',
      label: '紙提灯の雨（タップ練習用）',
      badge: '未同期 · 練習用',
      meta: {
        title: '紙提灯と夜の雨',
        artist: 'ナイトデスク四重奏',
        album: 'ローカル同期練習集',
        offsetMs: 0,
      },
      lines: [
        { timeMs: null, text: '軒先をたたく細かな雨の粒' },
        { timeMs: null, text: '淡い提灯が夜風に揺れている' },
        { timeMs: null, text: 'ノートの余白に書き留めたメロディ' },
        { timeMs: null, text: '小節を数えて時間を整える' },
        { timeMs: null, text: 'ベースが響く瞬間にサビへ入る' },
        { timeMs: null, text: '遠くの街並みが温かく灯る' },
        { timeMs: null, text: '最後の小節まで呼吸を合わせて' },
        { timeMs: null, text: 'ぴたりと揃う歌詞が胸に届く' },
      ],
    },
    {
      id: 'espresso',
      label: 'エスプレッソとコード（同期済）',
      badge: '軽快 · 同期済',
      meta: {
        title: 'エスプレッソとクリーンコミット',
        artist: 'ゼロアップロード三重奏',
        album: 'ブラウザローカル Vol.1',
        offsetMs: 0,
      },
      lines: [
        { timeMs: 2400, text: '火曜の朝に淹れたダブルエスプレッソ' },
        { timeMs: 4800, text: 'ビルドが通るあいだカーソルが点滅' },
        { timeMs: 7200, text: 'クラウド送信ゼロですべて手元で完結' },
        { timeMs: 9600, text: '波形もマーカーもくっきり見渡せる' },
        { timeMs: 12000, text: '50ミリ秒ずらしてスネアにジャストイン' },
        { timeMs: 14400, text: 'カラオケステージがリアルタイムに光る' },
        { timeMs: 16800, text: 'LRC も SRT も WebVTT も即書き出し' },
        { timeMs: 19200, text: '完璧なタイミングでプレイヤーへ届けよう' },
      ],
    },
  ],
}

export function buildInitialLines(preset: SamplePreset): LyricLine[] {
  return preset.lines.map((item, idx) => ({
    id: `init-${preset.id}-${idx + 1}`,
    timeMs: item.timeMs,
    text: item.text,
  }))
}

export function getInitialSamplePreset(locale: LocaleId): SamplePreset {
  return SAMPLE_SONGS[locale]?.[0] ?? SAMPLE_SONGS.en[0]
}
