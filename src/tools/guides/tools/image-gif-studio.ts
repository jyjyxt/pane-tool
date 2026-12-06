import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  "en": {
    "summary": "All-in-one local GIF workshop: combine image sequences into animated GIFs, decode any GIF89a animation into individual PNG frames (ZIP), and re-encode smaller GIFs.",
    "specs": [
      {
        "label": "Maker Mode",
        "value": "Multi-image upload, reorder, custom delay (ms/FPS), loop & palette size"
      },
      {
        "label": "Splitter Mode",
        "value": "Pure-JS GIF89a LZW decoder with per-frame PNG & ZIP export"
      },
      {
        "label": "Optimizer",
        "value": "Resize width, speed multiplier (0.25×–4×), frame dropping, color reduction"
      }
    ],
    "steps": [
      "Choose \"Images → GIF Maker\" to combine photos, or \"GIF Splitter & Optimizer\" for existing GIFs.",
      "Adjust dimensions, frame delay or playback speed, and palette color count.",
      "Download the encoded GIF or export all decoded frames as a ZIP archive."
    ]
  },
  "zh-CN": {
    "summary": "全功能纯本地 GIF 动图工坊：支持多图合成 GIF、任意 GIF89a 逐帧无损拆解（ZIP 打包），以及缩尺寸/抽帧/倍速/降色体积优化。",
    "specs": [
      {
        "label": "多图合成",
        "value": "自由排序、单帧毫秒/FPS 调节、无限/单次循环、调色板色数"
      },
      {
        "label": "GIF 拆帧",
        "value": "内置纯前端 GIF89a 解码器，逐帧预览并一键导出 PNG / ZIP"
      },
      {
        "label": "压缩瘦身",
        "value": "支持目标宽度缩放、0.25×–4× 变速、隔帧抽帧与降色压缩"
      }
    ],
    "steps": [
      "在顶部切换「多图合成 GIF」或「GIF 拆帧与压缩优化」。",
      "按需设置尺寸、帧延迟/播放倍速、抽帧比例与色数。",
      "一键生成下载 GIF，或打包保存所有拆解出的 PNG 帧图。"
    ]
  },
  "ja": {
    "summary": "複数画像からのGIF生成、既存GIFの全フレームPNG分解（ZIP保存）、速度変更や減色による軽量化をローカル完結で行えます。",
    "specs": [
      {
        "label": "GIF作成",
        "value": "順番変更・フレーム間隔・ループ回数・パレット色数"
      },
      {
        "label": "GIF分解",
        "value": "全フレームをプレビューし個別PNGまたはZIP一括保存"
      },
      {
        "label": "圧縮最適化",
        "value": "リサイズ・0.25〜4倍速・間引き・色数削減"
      }
    ],
    "steps": [
      "「作成」または「分解・最適化」タブを選択します。",
      "幅・フレーム速度・色数・間引き設定を調整します。",
      "最適化GIFまたは分解フレームZIPを保存します。"
    ]
  }
}

export default guide
