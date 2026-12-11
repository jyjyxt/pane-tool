import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Automatically read JPEG camera EXIF metadata (camera model, lens, focal length, aperture, shutter speed, ISO, and shoot date) locally in your browser and render Leica/Hasselblad EXIF bars, Polaroid frames, museum mats, 35mm film borders, or frosted ambient blur frames.',
    specs: [
      {
        label: 'Built-In Local JPEG EXIF Parser',
        value: 'Reads camera make, model, lens, focal length, f-number, shutter speed, ISO, and date directly in memory with manual override fields',
      },
      {
        label: '5 Curated Frame Templates',
        value: 'Switch between Camera EXIF Bar, Classic Polaroid, Archival Gallery Mat, 35mm Film Strip, and Frosted Ambient Blur',
      },
      {
        label: 'Light / Dark & Shadow Styling',
        value: 'Customize frame tone, border margin, inner drop shadow, date display, and handwritten-style Polaroid captions',
      },
      {
        label: 'High-Resolution Export',
        value: 'Downloads print-ready high-resolution JPG (95%) or lossless PNG up to 3600 px with zero uploads',
      },
    ],
  },
  'zh-CN': {
    summary:
      '浏览器本地自动读取 JPEG 照片中的相机 EXIF 信息（机型、镜头、焦段、光圈、快门、ISO 与日期），一键套用徕卡/哈苏参数白框、拍立得相纸、美术馆宽白装裱、35mm 复古胶片齿孔框或毛玻璃弥散相框，高清离线导出。',
    specs: [
      {
        label: '纯本地 JPEG EXIF 自动解析',
        value: '离线读取相机品牌、机型、镜头、焦段、光圈、快门、ISO 与拍摄日期，无 EXIF 图片也可自由手填',
      },
      {
        label: '5 款经典摄影相框版式',
        value: '支持徕卡/哈苏参数底框、经典拍立得、画廊美术馆宽白框、35mm 胶片齿孔框与毛玻璃背景悬浮框',
      },
      {
        label: '明暗切换与细节微调',
        value: '自由切换浅色/深色相框、调节留白比例、立体投影、拍摄日期显示及拍立得底部配文',
      },
      {
        label: '高分辨率无损导出',
        value: '支持最高 3600px 边长高清 JPG (95%) 或无损 PNG 一键保存，原图绝不离开本地设备',
      },
    ],
  },
  ja: {
    summary:
      'JPEG 写真のカメラ EXIF（機種名・レンズ・焦点距離・F値・シャッター速度・ISO・撮影日）をブラウザ内で自動読取し、ライカ風 EXIF バー・ポラロイド・美術館マット・35mm フィルム・すりガラス背景枠へ美しく額装します。',
    specs: [
      {
        label: 'オフライン JPEG EXIF 自動解析',
        value: '機種・レンズ・焦点距離・絞り・シャッター・ISO・撮影日を自動抽出し、手動での微調整にも対応',
      },
      {
        label: '5種類の厳選フレームテンプレート',
        value: 'カメラ EXIF バー、クラシックポラロイド、ギャラリーマット、35mm フィルム、すりガラスブラー枠を搭載',
      },
      {
        label: 'ダーク枠・余白・影の細部調整',
        value: 'ライト／ダーク枠の切替、余白サイズ、ドロップシャドウ、日付表示、ポラロイド用キャプションを自由に設定',
      },
      {
        label: '高解像度 JPG / PNG 書き出し',
        value: '長辺最大 3600px の高画質 JPG または可逆 PNG を外部アップロードなしで即時ダウンロード',
      },
    ],
  },
}

export default guide
