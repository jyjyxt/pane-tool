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
    steps: [
      'Lower your headphone or speaker volume first, then pick Pure Tone, Frequency Sweep, Binaural Beats, or Stereo/Phase Check.',
      'Set your target frequency (20–20,000 Hz), waveform (Sine, Triangle, Square, or Sawtooth), or sweep start/end range and duration.',
      'Press Play to monitor the live oscilloscope trace, or export a clean 44.1 kHz 16-bit stereo WAV clip locally.',
    ],
    faq: [
      {
        question: 'Should I use a logarithmic or linear frequency sweep to test speakers and headphones?',
        answer:
          'Use a logarithmic sweep for audio equipment and hearing checks because human pitch perception is logarithmic—each octave (e.g., 100–200 Hz and 1,000–2,000 Hz) gets equal listening time.',
      },
      {
        question: 'How does the stereo phase polarity check work?',
        answer:
          'An in-phase signal sounds centered between both speakers with solid bass, while an inverted-phase (L−R) signal sounds hollow and diffuse—helping you spot reversed speaker wiring immediately.',
      },
      {
        question: 'Can I download the generated tone or frequency sweep as a WAV file?',
        answer:
          'Yes. Click export to render a fade-ramped 44.1 kHz 16-bit stereo PCM WAV file directly inside your browser with zero uploads.',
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
    steps: [
      '先将耳机或音箱音量调低，再选择「单频纯音」「扫频测试」「双耳节拍」或「左右声道/相位检查」。',
      '设定目标频率（20–20,000 Hz）、波形或扫频起止频率与时长。',
      '点击播放观察实时示波器波形，也可直接导出 44.1 kHz 16-bit 立体声 WAV 测试音频。',
    ],
    faq: [
      {
        question: '测试耳机频响或听力范围，选对数扫频还是线性扫频？',
        answer:
          '建议优先选对数扫频（Logarithmic），因为人耳对音高的感知是对数比例，每个八度停留时间均匀，能更清楚听出低频和中频的共振或衰减。',
      },
      {
        question: '反相极性检测怎么判断音箱线有没有接反？',
        answer:
          '正常同相时声音结像集中在两只音箱正中且低频扎实；反相时声音会发散、发空且低频明显抵消，据此即可快速排查接线问题。',
      },
      {
        question: '生成的纯音或扫频信号可以保存成无损音频吗？',
        answer:
          '可以。支持在本地直接渲染并下载带淡入淡出防爆音处理的 44.1 kHz 16-bit 立体声 PCM WAV 文件。',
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
    steps: [
      '音量を低めにしてから、純音・周波数スイープ・バイノーラル・ステレオ/位相テストを選びます。',
      '周波数（20–20,000 Hz）、波形、またはスイープ範囲と秒数を設定します。',
      '再生してライブ波形を確認し、必要に応じて 16-bit WAV ファイルとして保存します。',
    ],
    faq: [
      {
        question: 'イヤホンやスピーカーのテストは対数スイープとリニアのどちらが良いですか？',
        answer:
          '人の聴覚は対数的なため、各オクターブを均等に聴き分けられる対数（Logarithmic）スイープがおすすめです。',
      },
      {
        question: '生成したテスト音は WAV ファイルでダウンロードできますか？',
        answer:
          'はい。クリックノイズ防止のフェード処理付き 44.1 kHz 16-bit ステレオ WAV をブラウザ内で書き出せます。',
      },
    ],
  },
}

export default guide
