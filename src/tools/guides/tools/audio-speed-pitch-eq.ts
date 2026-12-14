import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Adjust audio speed and pitch, sculpt tone with a real-time 10-band graphic equalizer, add convolution reverb, reverse or downmix tracks to mono, and export lossless 16-bit WAV files 100% offline in your browser.',
    specs: [
      {
        label: 'Real-Time 10-Band EQ & Spectrum',
        value: 'Peaking & shelving Web Audio BiquadFilters from 32 Hz to 16 kHz with live FFT spectrum bars and smooth EQ curve readout',
      },
      {
        label: 'Speed, Pitch & Studio FX Presets',
        value: '0.5×–2.0× tape-style resampling (-12 to +12 semitones), convolution reverb, reverse audio, and one-click Slowed+Reverb / Nightcore / Podcast presets',
      },
      {
        label: 'Offline 16-Bit WAV Export',
        value: 'Renders the full processed chain via OfflineAudioContext with optional -0.5 dBFS peak normalization and zero server upload',
      },
      {
        label: 'Built-In Synth Demo & Broad Format Support',
        value: 'Decodes local MP3, WAV, M4A, OGG, FLAC, MP4, or WebM tracks — or test immediately with the built-in stereo synth progression',
      },
    ],
  },
  'zh-CN': {
    summary:
      '纯本地 Web Audio 音频变速变调与 10 段均衡器工作台：实时调节播放速度/半音移调、10 段图示 EQ、空间卷积混响、倒放与单声道合并，并支持离线渲染无损 16-bit WAV 导出。',
    specs: [
      {
        label: '实时 10 段均衡器与频谱曲线',
        value: '覆盖 32 Hz – 16 kHz 双二阶滤波器，播放时实时联动 Canvas 频谱柱与平滑 EQ 频响曲线',
      },
      {
        label: '变速变调与一键风格预设',
        value: '支持 0.5×–2.0× 重采样、半音移调、空间混响与音频倒放，内置 Slowed+Reverb、Nightcore、播客人声与 Lo-Fi 电台预设',
      },
      {
        label: '高保真离线 16-bit WAV 导出',
        value: '通过 OfflineAudioContext 完整渲染整条音频链，支持 -0.5 dBFS 峰值归一化防削波，全程零上传',
      },
      {
        label: '多格式本地解码与内置示例曲',
        value: '可直接拖入 MP3、WAV、M4A、OGG、MP4 等音视频提取调音，或一键加载内置合成乐段即时试听',
      },
    ],
  },
  ja: {
    summary:
      'ブラウザ完結のリアルタイム 10 バンド EQ・速度／ピッチ変更・畳み込みリバーブ・逆再生スタジオ。処理後の音声をピークノーマライズ付き 16-bit WAV として完全ローカルで書き出せます。',
    specs: [
      {
        label: 'リアルタイム 10 バンド EQ＆スペクトラム',
        value: '32 Hz〜16 kHz の BiquadFilter 群を再生しながら調整でき、FFT スペクトラムと EQ 特性曲線を同時可視化',
      },
      {
        label: '速度・半音ピッチ・スタジオプリセット',
        value: '0.5×〜2.0× テープ式リサンプリング、空間リバーブ、逆再生、Slowed+Reverb や Nightcore プリセットをワンクリック適用',
      },
      {
        label: 'オフライン 16-bit WAV 書き出し',
        value: 'OfflineAudioContext で全エフェクトを高精度レンダリングし、-0.5 dBFS ノーマライズ付き WAV をローカル保存',
      },
      {
        label: '幅広い音声／動画読込＆デモ音源搭載',
        value: 'MP3・WAV・M4A・OGG・MP4 に対応し、内蔵シンセデモ音源ですぐに操作感を試せます',
      },
    ],
  },
}

export default guide
