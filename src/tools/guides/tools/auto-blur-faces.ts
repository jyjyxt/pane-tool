import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Local-first automatic face blur and Emoji face censor tool for group photos, street shots, and family pictures. Automatically detects faces in-browser using native FaceDetector with a zero-download local vision fallback, lets you toggle individual faces on or off, add manual face boxes, apply mosaic, Gaussian blur, classic eye bars, or Emoji stickers, and export with EXIF metadata stripped.',
    specs: [
      {
        label: 'Automatic Local Multi-Face Detection',
        value: 'Uses browser-native FaceDetector when available with a built-in zero-upload local vision fallback, plus drag-to-add manual boxes for side profiles',
      },
      {
        label: '5 Face Censor Styles & Mask Shapes',
        value: 'Choose Pixel Mosaic, Gaussian Blur, Emoji Stickers (same or unique per face), Classic Eye Bar, or Solid Mask in Oval, Rounded, or Rect shapes',
      },
      {
        label: 'Per-Face Interactive Toggle',
        value: 'Click any face directly on the photo or in the face list to keep friends visible while censoring bystanders, with tunable padding expansion',
      },
      {
        label: '100% Private Browser Export',
        value: 'Photos stay strictly on your device and export cleanly to JPEG, PNG, or WebP with GPS and camera EXIF data automatically removed',
      },
    ],
  },
  'zh-CN': {
    summary:
      '面向合照、街拍、亲子与活动照片的纯本地人脸自动打码与 Emoji 遮脸工具：优先调用浏览器原生 FaceDetector 并内置零上传本地视觉特征兜底检测，自动框出多张人脸；支持单人点选保留或遮挡、手动补框，提供马赛克、高斯模糊、经典眼部黑条、Emoji 贴纸（支持每人不同表情）与导出自动清除 EXIF。',
    specs: [
      {
        label: '浏览器本地多人人脸自动检测',
        value: '优先使用原生 FaceDetector 引擎并内置本地视觉特征兜底检测，侧脸或漏检人物可随时拖拽手动补框',
      },
      {
        label: '五种遮脸风格与贴合脸型形状',
        value: '支持像素马赛克、高斯模糊、Emoji 贴纸（统一或每人自动轮换不同表情）、经典眼部黑条与纯色遮罩，可选椭圆/圆角/矩形',
      },
      {
        label: '单张人脸精准开关与外扩调节',
        value: '直接点击照片上任意人脸框即可单独保留主角、仅遮挡路人，并可自由调节脸部遮挡外扩比例与按住对比原图',
      },
      {
        label: '零上传且导出自动清除 EXIF',
        value: '所有照片检测与渲染均在本地完成，导出 JPEG/PNG/WebP 时自动剥离 GPS 定位与拍摄设备元数据',
      },
    ],
  },
  ja: {
    summary:
      '集合写真やスナップ写真向けの完全ローカル自動顔モザイク＆絵文字スタンプ隠しツール。ブラウザネイティブ FaceDetector とローカル視覚フォールバックで複数の顔を自動検出し、人物ごとの個別 ON/OFF 切替、手動枠追加、モザイク・ぼかし・目線バー・絵文字スタンプ適用、EXIF 自動除去書き出しに対応します。',
    specs: [
      {
        label: 'ローカル複数顔自動検出＋手動補完',
        value: 'ブラウザ標準 FaceDetector とローカル視覚フォールバックの二段構えで顔を検出し、横顔などはドラッグで手動枠を追加可能',
      },
      {
        label: '5 種類の顔隠し＆楕円フィット形状',
        value: 'ピクセルモザイク・ガウスぼかし・絵文字スタンプ（全員共通／顔ごと個別）・目線黒バー・塗りつぶしを楕円や角丸で適用',
      },
      {
        label: 'クリックで人物ごとに個別 ON/OFF',
        value: '写真上の顔枠をクリックするだけで特定の人だけ顔出しを残し、周囲の人のみ隠す調整が直感的に行えます',
      },
      {
        label: '外部送信ゼロ＆EXIF・GPS 自動削除',
        value: '写真は一切アップロードされず、JPEG/PNG/WebP 保存時に位置情報やカメラ EXIF メタデータも自動で取り除きます',
      },
    ],
  },
}

export default guide
