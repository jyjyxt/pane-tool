import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  "en": {
    "summary": "Dual-mode sprite tool for frontend engineers and indie game developers: pack sprites into PNG + CSS/JSON atlases, or slice sprite sheets with live FPS animation preview.",
    "specs": [
      {
        "label": "Pack Mode",
        "value": "Grid, Horizontal, or Vertical strip with padding, CSS classes & JSON atlas"
      },
      {
        "label": "Slice Mode",
        "value": "Rows × Columns slicing, interactive 1–30 FPS animation player, ZIP export"
      },
      {
        "label": "Pixel Crisp",
        "value": "Nearest-neighbor preview preserves sharp pixel-art sprites"
      }
    ],
    "steps": [
      "Choose \"Pack Sprites\" to combine multiple icons, or \"Slice Sprite Sheet\" to unpack an existing sheet.",
      "In Pack mode, copy the auto-generated CSS/JSON and download sprite.png.",
      "In Slice mode, set columns & rows, check the animation preview, and export all frames as ZIP."
    ]
  },
  "zh-CN": {
    "summary": "面向前端开发者与独立游戏创作者的双模式精灵图工作台：正向合并多图生成 CSS/JSON 图集，反向按行列切分并实时播放帧动画。",
    "specs": [
      {
        "label": "打包模式",
        "value": "横向/纵向/网格排列、自定义间距、一键生成 CSS 类名与 JSON 坐标"
      },
      {
        "label": "切分模式",
        "value": "自定义行列切分、1–30 FPS 帧动画实时预览、一键导出 PNG ZIP"
      },
      {
        "label": "像素保真",
        "value": "最近邻清晰渲染，完美适配像素风游戏素材"
      }
    ],
    "steps": [
      "在顶部切换「打包雪碧图」或「切分精灵图」。",
      "打包模式拖入多张图标后，直接复制 CSS/JSON 并下载 sprite.png。",
      "切分模式设置行列数确认动画播放流畅后，一键打包导出全部单帧。"
    ]
  },
  "ja": {
    "summary": "フロントエンドやゲーム開発向けのスプライト結合・分割ツール。CSS/JSON自動生成とアニメーションプレビューを搭載しています。",
    "specs": [
      {
        "label": "結合モード",
        "value": "グリッド・横一列・縦一列配置、CSSクラス＆JSON座標自動生成"
      },
      {
        "label": "分割モード",
        "value": "列×行分割・1〜30 FPSアニメ確認・全コマZIP出力"
      },
      {
        "label": "描画品質",
        "value": "ドット絵をぼかさないニアレストネイバー表示"
      }
    ],
    "steps": [
      "結合または分割タブを選択します。",
      "結合ではCSS/JSONコピーとPNG保存、分割では行列設定とアニメ確認を行います。",
      "完成したシートまたはZIPアーカイブをダウンロードします。"
    ]
  }
}

export default guide
