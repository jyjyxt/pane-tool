import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Inspect and losslessly erase AI provenance markers, C2PA Content Credentials, IPTC trainedAlgorithmicMedia tags, SD/ComfyUI prompts, XMP, EXIF, GPS coordinates, and video container metadata completely offline in your browser with automatic before/after re-scan verification.',
    specs: [
      {
        label: 'C2PA & AI Provenance Inspection',
        value: 'Detects JPEG APP11 JUMBF, PNG caBX, WebP C2PA/XMP, and MP4/MOV/HEIC UUID JUMBF boxes plus IPTC DigitalSourceType and ChatGPT, Midjourney, Gemini, Firefly, and ComfyUI signatures',
      },
      {
        label: 'Zero-Reencode Lossless Stripping',
        value: 'Removes metadata segments and chunks directly from JPEG, PNG, and WebP containers without touching pixels, with optional ICC color profile preservation to prevent Display P3 color shifts',
      },
      {
        label: 'Local Video Remuxing & Batch ZIP',
        value: 'Strips MP4, MOV, and M4V metadata, chapters, and hidden data tracks via local FFmpeg.wasm stream copy (-map_metadata -1 -c copy), with multi-file batch cleaning and ZIP export',
      },
      {
        label: 'Automatic Post-Clean Verification',
        value: 'Re-scans every cleaned output automatically to confirm 0 remaining binary markers, showing exact byte savings, container block maps, and an exportable JSON audit report',
      },
    ],
  },
  'zh-CN': {
    summary:
      '100% 浏览器本地运行的 AI 足迹与元数据深度清除器。支持图片（JPEG / PNG / WebP / HEIC / AVIF）与视频（MP4 / MOV / M4V）统一拖入，精准识别并无损剥离 C2PA 内容凭证、IPTC AI 来源声明、SD/ComfyUI 提示词、XMP、EXIF 与 GPS 定位，并自动复检确认零残留。',
    specs: [
      {
        label: '深度扫描 C2PA 与 AI 来源足迹',
        value: '解析 JPEG APP11 JUMBF、PNG caBX、WebP C2PA/XMP 与 MP4/MOV/HEIC 的 UUID JUMBF 数据盒，自动识别 IPTC trainedAlgorithmicMedia 及 ChatGPT、Midjourney、Gemini、Firefly、ComfyUI 等标记',
      },
      {
        label: '真·无损二进制剥离与广色域保护',
        value: '直接从 JPEG / PNG / WebP 容器结构中剥离元数据块，像素零重压、画质零损耗；默认保留 ICC 色彩配置，防止苹果 Display P3 等广色域图片偏色',
      },
      {
        label: '视频无损清流与批量打包下载',
        value: '调用本地 FFmpeg.wasm（-map_metadata -1 -c copy）无损移除 MP4 / MOV / M4V 容器标签与隐藏数据轨，支持多文件队列批量清理与一键导出 ZIP 压缩包',
      },
      {
        label: '清理后自动复检与审计报告',
        value: '每次清理完成自动对产物执行二次二进制扫描，实时展示清理前后体积对比、二进制块结构图与可导出的 JSON 审计报告（并明确提示像素级隐形水印边界）',
      },
    ],
  },
  ja: {
    summary:
      '画像（JPEG / PNG / WebP / HEIC / AVIF）や動画（MP4 / MOV / M4V）に埋め込まれた C2PA 来歴証明・IPTC AI タグ・生成プロンプト・XMP・EXIF・GPS をブラウザ内でローカル検査し、画質を再圧縮せずに無劣化消去して自動再スキャンで検証します。',
    specs: [
      {
        label: 'C2PA・AI シグネチャの詳細スキャン',
        value: 'JPEG APP11 JUMBF・PNG caBX・WebP C2PA/XMP・MP4/MOV/HEIC の UUID Box を解析し、IPTC DigitalSourceType や ChatGPT・Midjourney・Gemini・Firefly・ComfyUI の痕跡を検出',
      },
      {
        label: '画素無劣化バイナリ除去＆ICC 保持',
        value: 'JPEG / PNG / WebP のメタデータ領域のみをバイナリ単位で直接除去し画質劣化ゼロを実現。ICC カラープロファイル保持オプションで Display P3 等の色ズレも防止',
      },
      {
        label: '動画無劣化リマックス＆一括 ZIP 出力',
        value: 'ローカル FFmpeg.wasm（-map_metadata -1 -c copy）で MP4 / MOV / M4V のメタデータや隠しトラックを無劣化除去し、複数ファイルの一括クリーンと ZIP 保存に対応',
      },
      {
        label: '自動再スキャン検証＆監査 JSON',
        value: 'クリーン後の出力ファイルを自動で再スキャンし、残留バイナリマーカー 0 件・削減バイト数・コンテナ構造マップ・JSON 監査レポートを即座に確認できます',
      },
    ],
  },
}

export default guide
