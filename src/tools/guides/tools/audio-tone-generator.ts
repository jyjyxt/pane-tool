import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Precision Web Audio signal generator for pure tones (20–20,000 Hz), logarithmic/linear frequency sweeps, binaural beats, stereo left/right & polarity checks, live oscilloscope monitoring, and lossless 16-bit stereo WAV export.',
    specs: [
      {
        label: 'Four Waveforms & Musical Pitch Snap',
        value: 'Generate Sine, Triangle, Square, or Sawtooth tones across 20 Hz–20 kHz with live musical note & cents readout plus 432/440 Hz presets',
      },
      {
        label: 'Logarithmic & Linear Frequency Sweeps',
        value: 'Test headphones, speakers, room resonances, or high-frequency hearing range with configurable sweep start, end, and duration',
      },
      {
        label: 'Stereo Routing, Phase Check & Binaural',
        value: 'Isolate Left/Right channels, verify out-of-phase wiring polarity, or generate Delta/Theta/Alpha/Beta/Gamma binaural beat pairs',
      },
      {
        label: 'Live Oscilloscope & 16-Bit WAV Export',
        value: 'Inspect real-time zero-crossing waveform traces and export clean fade-ramped 44.1 kHz stereo PCM WAV test clips locally',
      },
    ],
  },
  'zh-CN': {
    summary:
      '基于 Web Audio API 的高精度音频信号发生器与听力/音箱测试实验室：支持 20–20,000 Hz 四种波形纯音、对数/线性扫频、左右声道与反相极性检测、双耳节拍、实时示波器及无损 16-bit 立体声 WAV 导出。',
    specs: [
      {
        label: '四波形单频纯音与音高换算',
        value: '覆盖 20 Hz–20 kHz 正弦/三角/方波/锯齿波，实时换算十二平均律音名与音分偏差，内置 432/440 Hz 调音预设',
      },
      {
        label: '对数与线性扫频测试',
        value: '自由设定起止频率与时长，一键进行耳机频响、音箱共振点及高频听力上限检测',
      },
      {
        label: '左右声道隔离、反相检测与双耳节拍',
        value: '支持单声道测试、L−R 接线反相极性校验，以及 Delta/Theta/Alpha/Beta/Gamma 双耳节拍合成',
      },
      {
        label: '实时触发示波器与无损 WAV 导出',
        value: '提供稳定的上升沿触发示波器画布，并可将当前纯音、扫频或双耳节拍导出为 44.1 kHz 16-bit WAV 文件',
      },
    ],
  },
  ja: {
    summary:
      'Web Audio API による高精度トーン＆周波数スイープ発生器。20–20,000 Hz の4波形純音、対数/リニアスイープ、左右チャンネル＆逆位相チェック、バイノーラルビート、ライブオシロスコープ、16-bit WAV 書き出しに対応します。',
    specs: [
      {
        label: '4波形トーン＆音階セント表示',
        value: 'サイン・三角・矩形・ノコギリ波を 20 Hz〜20 kHz でリアルタイム発振し、最も近い音階とセント誤差を表示',
      },
      {
        label: '対数＆リニア周波数スイープ',
        value: '開始・終了周波数と秒数を自由に設定し、イヤホン・スピーカーの周波数特性や可聴域テストに活用可能',
      },
      {
        label: 'ステレオ分離・位相反転＆バイノーラル',
        value: 'L/R 片側テストや逆位相極性チェックに加え、デルタ〜ガンマ波のバイノーラルビートも合成可能',
      },
      {
        label: 'ライブオシロスコープ＆WAV 書き出し',
        value: 'ゼロクロストリガー対応の波形モニターを搭載し、44.1 kHz 16-bit ステレオ WAV ファイルとして保存可能',
      },
    ],
  },
}

export default guide
