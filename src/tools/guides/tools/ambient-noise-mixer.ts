import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Blend custom focus and sleep soundscapes 100% locally using real-time Web Audio API synthesis — mix White, Pink, and Brown noise with Rain, Wind, Ocean Surf, Warm Drone, and stereo Binaural Beats with an auto fade-out timer and live spectrum visualizer.',
    specs: [
      {
        label: 'Zero Audio Downloads, Works Offline',
        value: 'All 8 sound channels are synthesized mathematically in real time via Web Audio buffers, filters, LFOs, and oscillators',
      },
      {
        label: '8-Channel Custom Soundscape Mixer',
        value: 'Independently blend White, Pink, and Brown noise, Rain, Wind, 9-second Ocean Surf, Warm Harmonic Drone, and Binaural Beats',
      },
      {
        label: 'Binaural Focus Modes & 5 Presets',
        value: 'Switch Delta (4Hz), Theta (6Hz), Alpha (10Hz), or Beta (14Hz) binaural beats and load curated Deep Work / Sleep presets',
      },
      {
        label: 'Auto Fade-Out Timer & Live Spectrum',
        value: 'Set 15/25/45/60-minute smooth fade-out timers paired with a live canvas frequency visualizer',
      },
    ],
  },
  'zh-CN': {
    summary:
      '100% 基于 Web Audio API 实时算法合成的白噪音与专注环境音混音台：无需下载任何音频文件，自由调配白/粉/棕噪音、雨声、山风、潮汐海浪、温暖音垫与双耳节拍 8 路通道，内置定时渐弱关闭与实时频谱显示。',
    specs: [
      {
        label: '零音频加载、离线秒开',
        value: '全部声音由浏览器 Web Audio 实时滤波与振荡器合成，无循环接缝且完全离线可用',
      },
      {
        label: '8 通道自由混音台',
        value: '独立推子混配白噪音、粉红噪音、布朗噪音、细雨、微风、海浪、和声音垫与双耳节拍',
      },
      {
        label: '双耳节拍与 5 套精选预设',
        value: '支持 Delta(4Hz) / Theta(6Hz) / Alpha(10Hz) / Beta(14Hz) 脑波频差及深度编码、雨夜书房等预设',
      },
      {
        label: '自动渐弱定时与实时频谱',
        value: '支持 15/25/45/60 分钟番茄钟或助眠倒计时平滑淡出，同步呈现 Canvas 实时频率柱状图',
      },
    ],
  },
  ja: {
    summary:
      'Web Audio API のリアルタイム合成で動作する完全オフライン環境音ミキサー。ホワイト/ピンク/ブラウンノイズ、雨音、風、波音、ウォームドローン、バイノーラルビートの8チャンネルを自在にブレンドできます。',
    specs: [
      {
        label: '音源ダウンロード不要のリアルタイム合成',
        value: 'Web Audio のノイズバッファ・フィルター・LFO により継ぎ目なくローカル生成',
      },
      {
        label: '8チャンネル独立フェーダー',
        value: 'ホワイト/ピンク/ブラウンノイズ、雨、そよ風、波、ドローン、バイノーラルを自由に調整',
      },
      {
        label: 'バイノーラル周波数＆5種のプリセット',
        value: 'Delta(4Hz)〜Beta(14Hz) の周波数切替とディープワーク・雨の書斎など即用プリセットを収録',
      },
      {
        label: 'フェードアウトタイマー＆スペクトラム表示',
        value: '15〜60分の自動フェードアウトタイマーとリアルタイム FFT スペクトラム表示に対応',
      },
    ],
  },
}

export default guide
