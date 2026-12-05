import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary: "Rotates sideways or upside-down videos by 90°, 180°, or 270° and mirrors horizontally or vertically with live orientation preview.",
    specs: [
      {
        label: "Rotation",
        value: "90° CW, 180°, 270° CW (90° CCW)",
      },
      {
        label: "Mirroring",
        value: "Horizontal flip & vertical flip (combinable)",
      },
      {
        label: "Output",
        value: "MP4 or WebM with baked-in orientation",
      },
      {
        label: "Privacy",
        value: "Processed locally in your browser — zero uploads",
      },
    ],
    steps: [
      "Load the video whose rotation or mirroring needs correction.",
      "Combine 90°/180°/270° rotation and horizontal/vertical flips in the live preview.",
      "Export the properly oriented video to disk.",
    ],
  },
  'zh-CN': {
    summary: "支持将横竖屏错乱的视频旋转 90°、180°、270° 以及水平/垂直镜像翻转，带实时方向预览。",
    specs: [
      {
        label: "旋转角度",
        value: "顺时针 90°、180°、270°（逆时针 90°）",
      },
      {
        label: "镜像翻转",
        value: "支持水平镜像与垂直翻转，可自由组合",
      },
      {
        label: "输出格式",
        value: "导出方向固化的 MP4 或 WebM 视频",
      },
      {
        label: "隐私安全",
        value: "浏览器本地处理，零上传",
      },
    ],
    steps: [
      "载入方向不正确或需要镜像翻转的视频。",
      "组合点击旋转与镜像按钮，在实时预览中确认朝向。",
      "导出已修正方向的视频文件到本地。",
    ],
  },
  ja: {
    summary: "縦横がずれた動画を90°・180°・270°回転および左右・上下反転し、正しい向きで書き出します。",
    specs: [
      {
        label: "回転",
        value: "時計回り 90°, 180°, 270°（反時計回り 90°）",
      },
      {
        label: "反転",
        value: "左右反転・上下反転（組み合わせ可能）",
      },
      {
        label: "出力",
        value: "向きを固定した MP4 または WebM",
      },
      {
        label: "プライバシー",
        value: "ブラウザ内処理・送信ゼロ",
      },
    ],
    steps: [
      "向きを修正したい動画を読み込みます。",
      "回転・反転ボタンを組み合わせ、プレビューで向きを確認します。",
      "変換を実行して修正済み動画を保存します。",
    ],
  },
}

export default guide
