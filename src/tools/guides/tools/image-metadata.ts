import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary: "Inspects embedded EXIF camera and GPS tags, strips hidden metadata cleanly for privacy, and exports Base64 Data URI snippets.",
    specs: [
      {
        label: "Inspection",
        value: "Camera model, exposure, timestamps & GPS tags",
      },
      {
        label: "Privacy Scrub",
        value: "Re-encodes clean image with EXIF/GPS removed",
      },
      {
        label: "Developer Export",
        value: "Base64 string, HTML <img> & CSS Data URI",
      },
      {
        label: "Privacy",
        value: "Sensitive EXIF/GPS never leaves your browser",
      },
    ],
    steps: [
      "Drop a photo to inspect its embedded EXIF, camera, and GPS tags.",
      "Review detected metadata fields or switch to the Base64 / Data URI tab.",
      "Download a metadata-stripped clean image or copy the Data URI snippet.",
    ],
  },
  'zh-CN': {
    summary: "解析照片中隐藏的 EXIF 相机与 GPS 定位信息，一键无痕抹除敏感元数据并导出 Base64 Data URI。",
    specs: [
      {
        label: "信息解析",
        value: "相机型号、曝光参数、拍摄时间与 GPS 坐标",
      },
      {
        label: "隐私擦除",
        value: "重新编码导出不含 EXIF/GPS 的纯净图片",
      },
      {
        label: "开发导出",
        value: "Base64 字符串、HTML <img> 与 CSS Data URI",
      },
      {
        label: "隐私安全",
        value: "含 GPS 的原图绝不离开本地浏览器",
      },
    ],
    steps: [
      "拖入照片立即解析其 EXIF、尺寸与色彩元数据。",
      "查看检测到的相机或定位标签，或切换到 Base64 / Data URI 视图。",
      "下载已清除隐私信息的纯净副本，或复制内联代码。",
    ],
  },
  ja: {
    summary: "写真内のEXIFカメラ情報やGPS位置情報を解析し、メタデータを完全に削除した画像やBase64 Data URIを出力。",
    specs: [
      {
        label: "解析項目",
        value: "カメラ機種、撮影設定、日時、GPS座標",
      },
      {
        label: "プライバシー保護",
        value: "EXIF/GPSを除去したクリーン画像を再書き出し",
      },
      {
        label: "開発者出力",
        value: "Base64文字列、HTML <img>、CSS Data URI",
      },
      {
        label: "プライバシー",
        value: "位置情報を含む原画はブラウザ外に出ません",
      },
    ],
    steps: [
      "写真をドロップするとEXIF・解像度・位置情報を即時解析します。",
      "検出されたタグ一覧または Base64 / Data URI を確認します。",
      "メタデータ除去済み画像を保存するか Data URI をコピーします。",
    ],
  },
}

export default guide
