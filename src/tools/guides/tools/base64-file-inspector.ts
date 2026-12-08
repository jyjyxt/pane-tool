import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Inspect and restore arbitrary files from raw Base64 or Data URI strings completely offline. Automatically sniffs magic-byte headers (PNG, JPEG, GIF, WebP, SVG, PDF, ZIP, GZIP, WASM, ELF, JSON, UTF-8 text), previews images or text inline, downloads the restored file with the right extension, and also encodes local files back into Base64 / Data URIs.',
    specs: [
      {
        label: 'Magic-Byte Type Sniffing',
        value: 'Automatically identifies PNG, JPEG, GIF, WebP, SVG, PDF, ZIP, GZIP, WASM, ELF, ICO, JSON, HTML, and UTF-8 text',
      },
      {
        label: 'Inline Preview & Restoration',
        value: 'Renders decoded images/SVGs or text directly in the browser and downloads the binary with the detected file extension',
      },
      {
        label: 'Bidirectional File → Base64',
        value: 'Switch tabs to drag-and-drop any local file and generate both full Data URI and raw Base64 strings',
      },
      {
        label: 'Zero-Upload Browser Execution',
        value: 'Decode sensitive attachments, inline icons, and API blobs locally without touching any external server',
      },
    ],
  },
  'zh-CN': {
    summary:
      '纯浏览器本地 Base64 / Data URI 文件还原与魔数类型嗅探工具。粘贴任意 Base64 字符串即可自动识别 PNG/JPEG/WebP/SVG/PDF/ZIP/GZIP/WASM/JSON 等真实文件类型，支持图片与文本在线预览并按正确后缀下载原文件，同时支持本地文件反向转 Data URI。',
    specs: [
      {
        label: '文件头魔数自动嗅探',
        value: '读取解码后前导魔数字节，自动识别 PNG、JPEG、GIF、WebP、SVG、PDF、ZIP、GZIP、WASM、ELF 与 UTF-8 文本',
      },
      {
        label: '在线预览与原格式还原',
        value: '图片与 SVG 即时渲染展示，文本直接高亮显示，并可一键以识别出的正确扩展名下载还原文件',
      },
      {
        label: '双向文件转 Base64 / Data URI',
        value: '支持拖入任意本地图片、字体或文档，同步输出完整 Data URI 与纯 Base64 编码',
      },
      {
        label: '纯本地解码零上传',
        value: '适合排查接口返回的 Base64 附件、内嵌图标与二进制载荷，数据全程留在本机',
      },
    ],
  },
  ja: {
    summary:
      'Base64 文字列や Data URI から元のファイルを復元・種別判定できるローカルツール。マジックバイト解析で PNG/JPEG/WebP/SVG/PDF/ZIP/GZIP/WASM などを自動判定し、インラインプレビューと適切な拡張子での保存、ローカルファイルの Base64 化に対応します。',
    specs: [
      {
        label: 'マジックバイト自動判定',
        value: '先頭バイト列から画像・PDF・ZIP・GZIP・WASM・ELF・JSON・テキスト形式を正確に識別',
      },
      {
        label: 'インライン表示＆復元保存',
        value: '画像・SVG やテキストはその場でプレビューでき、判定した拡張子付きでバイナリ復元が可能',
      },
      {
        label: 'ファイル → Base64 双方向対応',
        value: 'ローカルファイルをドロップして Data URI と生 Base64 の両方を即座に生成可能',
      },
      {
        label: '完全オフライン解析',
        value: 'API レスポンスに含まれる機密ファイルや添付データも外部送信せず安全に確認できます',
      },
    ],
  },
}

export default guide
