import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Local PDF metadata inspector and privacy scrubber powered by pdf-lib. Audit hidden Author, Creator software, Producer, timestamps, XMP XML packets, AcroForm counts, and page geometry, then edit fields or strip all identifying traces into a clean PDF with zero uploads.',
    specs: [
      {
        label: 'Full Info Dictionary Inspection',
        value: 'Reads Title, Author, Subject, Keywords, Creator, Producer, CreationDate, ModDate, PDF version, and page dimensions locally',
      },
      {
        label: 'Privacy Risk & XMP Audit',
        value: 'Flags populated identity fields, embedded /Metadata XMP streams, interactive form counts, and attachment markers',
      },
      {
        label: 'One-Click Scrub & Custom Editor',
        value: 'Wipe all metadata fields in one click or rewrite individual document properties before rebuilding a clean PDF',
      },
      {
        label: 'JSON Report & Built-In Sample',
        value: 'Copy a structured JSON inspection report or generate a sample PDF with hidden metadata to test stripping instantly',
      },
    ],
  },
  'zh-CN': {
    summary:
      '基于 pdf-lib 的纯本地 PDF 元数据体检与隐私清理工具：深度读取隐藏的作者、导出软件、时间戳、XMP XML 数据包、表单数量与页面规格，支持逐项修改或一键清空所有身份痕迹并重新导出干净 PDF，全程不上传服务器。',
    specs: [
      {
        label: '完整 Info 字典与页面规格解析',
        value: '即时查看 Title、Author、Subject、Keywords、Creator、Producer、创建/修改日期、PDF 版本及各页尺寸分布',
      },
      {
        label: '隐私泄露与 XMP 数据包审计',
        value: '自动标出已暴露的身份字段、内嵌 /Metadata XMP XML 流、AcroForm 表单字段数与附件标记',
      },
      {
        label: '一键全量脱敏与逐项编辑',
        value: '支持一键清空全部敏感元数据并剥离 XMP 流，也可自定义重写文档属性后下载清理版 PDF',
      },
      {
        label: 'JSON 体检报告与示例文件',
        value: '支持一键复制 JSON 结构体检报告，内置含隐藏信息的示例 PDF 方便即刻体验脱敏效果',
      },
    ],
  },
  ja: {
    summary:
      'pdf-lib を使った完全ローカル PDF メタデータ検査＆プライバシー削除ツール。作成者・使用ソフト・日時・XMP XML・フォーム数・ページ寸法を解析し、個別編集または一括消去してクリーンな PDF として書き出せます。',
    specs: [
      {
        label: 'Info 辞書＆ページ寸法の完全解析',
        value: 'Title・Author・Subject・Keywords・Creator・Producer・作成/更新日時・PDF バージョン・用紙サイズを確認',
      },
      {
        label: 'プライバシー＆XMP パケット監査',
        value: '入力済みの識別項目、埋め込み /Metadata XMP XML ストリーム、AcroForm 数、添付ファイル有無を検出',
      },
      {
        label: 'ワンクリック一括消去＆編集書き出し',
        value: '全メタデータと XMP ストリームを一括削除、またはプロパティを書き換えてクリーンな PDF をローカル保存',
      },
      {
        label: 'JSON レポート出力＆サンプル生成',
        value: '検査結果を JSON でコピーできるほか、隠しメタデータ入りサンプル PDF をワンクリック生成して試用可能',
      },
    ],
  },
}

export default guide
