import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      '100% browser-local PDF page numbering and Bates stamping tool powered by pdf-lib. Stamp custom templates (Page {n} of {total}, {n} / {total}, Roman numerals, or CONFIDENTIAL-{n4} Bates IDs) across any 6 header/footer positions with cover-page skipping, font/color/opacity controls, and live layout preview.',
    specs: [
      {
        label: 'Flexible Page Number & Bates Templates',
        value: 'Supports {n}, {total}, {n4}/{n6} zero-padded Bates sequences, and {roman}/{ROMAN} numeral tokens with one-click presets',
      },
      {
        label: '6-Zone Placement & Cover Page Skipping',
        value: 'Place stamps at top/bottom left, center, or right with custom margins, optional thin divider rules, and configurable starting page & number',
      },
      {
        label: 'Typography, Color & Opacity Controls',
        value: 'Choose Helvetica, Times Roman, or Courier fonts, set exact point size, ink color, and opacity with an instant schematic sheet preview',
      },
      {
        label: 'Zero-Upload Confidential PDF Processing',
        value: 'All PDF parsing and stamping runs strictly inside browser memory via pdf-lib — legal filings, contracts, and theses never leave your device',
      },
    ],
  },
  'zh-CN': {
    summary:
      '基于 pdf-lib 100% 浏览器本地运行的 PDF 批量加页码与法律 Bates 编号盖章工具：支持 Page {n} of {total}、{n} / {total}、罗马数字及 CONFIDENTIAL-{n4} 等自定义模板、六宫格页眉页脚定位、跳过封面页、字体颜色透明度调节与实时版面预览，机密文档绝不上传。',
    specs: [
      {
        label: '灵活页码与 Bates 编号模板',
        value: '支持 {n}、{total}、{n4}/{n6} 补零法律 Bates 流水号以及 {roman}/{ROMAN} 罗马数字占位符，内置 4 套常用预设',
      },
      {
        label: '六方位定位与跳过封面设置',
        value: '支持页眉/页脚左中右六大位置、自定义页边距、细分隔横线以及自由指定起始加印页和起始编号',
      },
      {
        label: '字体字号、颜色与实时示意图',
        value: '可选 Helvetica、Times Roman、Courier 标准字体，自由调节字号、墨色与不透明度并实时预览位置',
      },
      {
        label: '机密合同零上传本地处理',
        value: '完整保留原 PDF 页面尺寸与内容，全部加印计算在本地浏览器内存中完成，零文件上传风险',
      },
    ],
  },
  ja: {
    summary:
      'pdf-lib を用いた完全ローカル PDF ページ番号＆Bates 番号スタンプツール。Page {n} of {total}、{n} / {total}、ローマ数字、ゼロ埋め Bates 番号 ({n4}) を上下左右6箇所へ一括印字でき、表紙スキップ・フォント／色／不透明度設定・配置プレビューに対応します。',
    specs: [
      {
        label: '自在なページ番号＆Bates 書式',
        value: '{n}・{total}・{n4}/{n6} ゼロ埋め Bates 連番・{roman}/{ROMAN} ローマ数字テンプレートと4種のプリセットに対応',
      },
      {
        label: '6箇所配置＆表紙スキップ対応',
        value: 'ヘッダー／フッターの左・中央・右配置、余白、細罫線、開始ページ・開始番号の指定が可能',
      },
      {
        label: 'フォント・色・不透明度＆配置プレビュー',
        value: 'Helvetica・Times Roman・Courier フォントや文字サイズ・色・不透明度をページ図プレビューで確認しながら調整',
      },
      {
        label: '機密 PDF を送信しないローカル完結処理',
        value: '契約書や論文もサーバーへ一切アップロードせず、元のページ寸法を保ったままブラウザ内でスタンプ書き出し',
      },
    ],
  },
}

export default guide
