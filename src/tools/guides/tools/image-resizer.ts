import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Free online image resizer to change photo dimensions by exact pixels, percentage scale, or social presets. Supports batch ZIP export, aspect lock, cover/contain fit, and crisp pixel-art mode with no watermark.',
    specs: [
      {
        label: 'Sizing Modes',
        value: 'Exact pixels, percentage scale, 1080p / YouTube / OG / square / story presets',
      },
      {
        label: 'Fit Behavior',
        value: 'Aspect ratio lock, cover crop, contain padding & pixel-art nearest-neighbor',
      },
      {
        label: 'Output',
        value: 'PNG, JPEG, or WebP with single or batch ZIP download, no watermark',
      },
    ],
    steps: [
      'Upload, drag & drop, or paste (⌘V / Ctrl+V) one or multiple JPG, PNG, or WebP images.',
      'Enter exact width/height, lock or unlock aspect ratio, or pick a social preset.',
      'Choose Cover, Contain, or Stretch fit, verify the live preview, and download.',
    ],
  },
  'zh-CN': {
    summary:
      '免费在线修改图片尺寸与分辨率，支持精确像素、百分比缩放与常见社媒封面预设。提供多图批量 ZIP 导出、宽高比锁定、裁切填充、留白补边与像素画模式，免登录无水印。',
    specs: [
      {
        label: '尺寸模式',
        value: '精确像素、百分比缩放、1080p / 封面 / 方形 / 竖屏 / 头像常用预设',
      },
      {
        label: '适配策略',
        value: '锁定宽高比、裁切填充、留白补边、拉伸与像素画模式',
      },
      {
        label: '导出格式',
        value: 'PNG、JPEG、WebP，支持单张下载或批量打包 ZIP，高清无水印',
      },
    ],
    steps: [
      '拖入、选择或按 ⌘V / Ctrl+V 粘贴单张或多张需要改尺寸的图片。',
      '输入目标宽高像素、按百分比缩放，或一键套用常用尺寸预设。',
      '选择裁切填充或留白补边，确认实时预览后直接下载成品。',
    ],
  },
  ja: {
    summary:
      '登録不要・透かしなしで使える無料オンライン画像リサイズツール。ピクセル指定・倍率・SNSプリセットでのサイズ変更や複数画像の一括 ZIP 書き出し、縦横比ロック、ドット絵モードに対応します。',
    specs: [
      {
        label: 'サイズ指定',
        value: 'ピクセル指定、％倍率、Full HD / YouTube / OGP / 正方形 / 縦長プリセット',
      },
      {
        label: 'フィット方式',
        value: '縦横比ロック、切り抜き（Cover）、余白補完（Contain）、ドット絵モード',
      },
      {
        label: '出力形式',
        value: 'PNG・JPEG・WebP（単体保存・一括 ZIP 対応、透かしなし）',
      },
    ],
    steps: [
      'サイズ変更したい画像をドロップ、選択、または ⌘V / Ctrl+V で貼り付けます。',
      '幅・高さのピクセル数や倍率を入力するか、SNSプリセットを選びます。',
      'フィット方式と出力形式を確認し、リアルタイムプレビューを見て保存します。',
    ],
  },
}

export default guide
