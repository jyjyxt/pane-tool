import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary: "Converts video clips into optimized looping animated GIFs with clip trimming, custom FPS, output width, and color palette control.",
    specs: [
      {
        label: "Controls",
        value: "Start/end trim, FPS (5–24), width & color count",
      },
      {
        label: "Palette",
        value: "Adaptive palette quantization for smaller GIFs",
      },
      {
        label: "Engine",
        value: "Local frame capture + GIF encoder / FFmpeg fallback",
      },
      {
        label: "Privacy",
        value: "100% client-side — zero watermarks, zero uploads",
      },
    ],
    steps: [
      "Drop a video and trim to the short segment you want to loop.",
      "Adjust GIF width, FPS, and palette colors to balance smoothness and file size.",
      "Generate the looping GIF locally and download.",
    ],
  },
  'zh-CN': {
    summary: "将视频片段转为轻量流畅的循环动图 GIF，支持区间裁剪、自定义帧率、输出宽度与调色板色数。",
    specs: [
      {
        label: "核心参数",
        value: "起止裁剪、帧率（5–24 FPS）、宽度与色数控制",
      },
      {
        label: "调色板优化",
        value: "自适应色彩量化，显著缩小 GIF 体积",
      },
      {
        label: "处理引擎",
        value: "本地高速抽帧编码 + FFmpeg 兼容回退",
      },
      {
        label: "隐私安全",
        value: "100% 客户端生成，无水印、零上传",
      },
    ],
    steps: [
      "拖入视频并在时间轴截取需要循环的精彩短片段。",
      "调节 GIF 宽度、帧率与调色板颜色数以平衡流畅度与体积。",
      "本地生成动图并预览效果后下载。",
    ],
  },
  ja: {
    summary: "動画の指定区間をカスタムFPS・幅・パレット色数で最適化されたループアニメーションGIFに変換します。",
    specs: [
      {
        label: "調整項目",
        value: "開始/終了トリム、FPS（5–24）、幅、パレット色数",
      },
      {
        label: "減色最適化",
        value: "適応パレット量子化で軽量なGIFを生成",
      },
      {
        label: "エンジン",
        value: "ローカル連番キャプチャ + GIFエンコーダ / FFmpeg",
      },
      {
        label: "プライバシー",
        value: "100% クライアント処理・透かしなし・送信ゼロ",
      },
    ],
    steps: [
      "動画をドロップしてループさせたい短い区間を選択します。",
      "GIFの幅・FPS・色数を調整して滑らかさと容量のバランスを取ります。",
      "生成後にプレビューを確認してGIFを保存します。",
    ],
  },
}

export default guide
