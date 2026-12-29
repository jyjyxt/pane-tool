import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Free online EXIF viewer and photo metadata remover. Inspect camera settings, GPS coordinates, and PNG/WebP chunks locally, strip hidden metadata losslessly in single or batch ZIP, or copy Base64 Data URI snippets.',
    specs: [
      {
        label: 'Inspection',
        value: 'Camera make/model, exposure, timestamps, GPS coordinates, and JPEG/PNG/WebP chunks',
      },
      {
        label: 'Lossless Scrub',
        value: 'Removes JPEG APP1–APP13 & COM segments without re-encoding pixels (optional ICC preservation)',
      },
      {
        label: 'Developer Export',
        value: 'Metadata JSON, Base64 Data URI, HTML <img>, and CSS background snippets',
      },
      {
        label: 'Privacy',
        value: '100% client-side — original photos and GPS coordinates never leave your browser',
      },
    ],
    steps: [
      'Upload, drag & drop, or paste (⌘V / Ctrl+V) one or multiple JPG, PNG, or WebP photos.',
      'Review detected EXIF camera tags, GPS location links, binary segments, or Base64 embed code.',
      'Click Strip Metadata to scrub hidden privacy tags losslessly and download clean photos or batch ZIP.',
    ],
  },
  'zh-CN': {
    summary:
      '免费在线 EXIF 查看与照片隐私清除工具，纯本地解析相机参数、GPS 定位坐标与 PNG/WebP 数据块，支持 JPEG 零重编码无损剥离元数据、批量打包 ZIP，以及 Base64 / HTML / CSS 代码导出。',
    specs: [
      {
        label: '信息解析',
        value: '相机品牌型号、曝光参数、拍摄时间、GPS 坐标及 JPEG/PNG/WebP 二进制数据段',
      },
      {
        label: '无损清除',
        value: '正向 JPEG 直接剥离 APP1–APP13 与 COM 段（零重编码），可选保留 ICC 色彩配置与固化旋转朝向',
      },
      {
        label: '开发导出',
        value: '元数据 JSON、Base64 Data URI、HTML <img> 与 CSS 背景代码',
      },
      {
        label: '隐私安全',
        value: '全程在本地浏览器执行，含 GPS 定位的原图绝不上传服务器',
      },
    ],
    steps: [
      '选择、拖入或按 ⌘V / Ctrl+V 粘贴单张或多张 JPG、PNG、WebP 照片。',
      '查看解析出的 EXIF 相机信息、GPS 坐标与地图链接、二进制数据段或 Base64 嵌入代码。',
      '点击「清除元数据」无损抹除隐私信息，下载单张纯净图片或批量 ZIP。',
    ],
  },
  ja: {
    summary:
      '登録不要・無料で使えるオンライン EXIF ビューアー＆写真メタデータ削除ツール。カメラ情報・GPS 座標・PNG/WebP チャンクをローカル解析し、JPEG 無劣化での一括 ZIP 削除や Base64 Data URI 変換に対応します。',
    specs: [
      {
        label: '解析項目',
        value: 'カメラ機種、露出・ISO・焦点距離、撮影日時、GPS 座標、バイナリセグメント',
      },
      {
        label: '無劣化削除',
        value: 'JPEG の APP1〜APP13・COM を再圧縮なしで除去（ICC プロファイル保持・向き焼き込み対応）',
      },
      {
        label: '開発者出力',
        value: 'メタデータ JSON、Base64 Data URI、HTML <img>、CSS コード',
      },
      {
        label: 'プライバシー',
        value: '完全ブラウザ完結 — 位置情報を含む写真が外部送信されることはありません',
      },
    ],
    steps: [
      'JPG・PNG・WebP 画像を選択、ドロップ、または ⌘V / Ctrl+V で貼り付けます。',
      '検出された EXIF タグ・GPS 座標・バイナリチャンク・Base64 コードを確認します。',
      '「メタデータ削除」でプライバシー情報を除去し、クリーン画像または一括 ZIP を保存します。',
    ],
  },
}

export default guide
