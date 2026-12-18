import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Format academic references simultaneously across GB/T 7714-2015, APA 7th, MLA 9th, Chicago 17th (Author-Date), IEEE, BibTeX (.bib), and RIS (.ris) directly in your browser. Supports Western, CJK, and institutional author rules, live italics preview with Rich HTML copy, one-click BibTeX pasting, and a localStorage-backed multi-entry bibliography manager with batch export.',
    specs: [
      {
        label: '5 Academic Source Types & Western / CJK Names',
        value: 'Covers Journal Articles ([J] / @article), Books ([M] / @book), Conference Papers ([C] / @inproceedings), Websites ([EB/OL] / @misc), and Theses ([D] / @phdthesis / @mastersthesis) with automatic Western initials, CJK full-name preservation, and et al. / 等 truncation',
      },
      {
        label: 'Simultaneous 7-Format Live Output & In-Text Chips',
        value: 'Generates GB/T 7714-2015, APA 7th (with parenthetical & narrative in-text citations), MLA 9th, Chicago 17th Author-Date, IEEE [1], properly escaped BibTeX, and EndNote/Zotero-ready RIS in real time with both Plain Text and Rich HTML (italics) copy',
      },
      {
        label: 'Quick Presets & Paste BibTeX Importer',
        value: 'Includes 4 instant presets (Attention Is All You Need, Deep Learning, GB/T 7714 Chinese Journal, and MDN Web Docs) plus a built-in pure-JS BibTeX parser that imports single or multi-entry @article/@book snippets into the form or bibliography list',
      },
      {
        label: 'Persistent Bibliography Manager & Batch Export',
        value: 'Build a working reference list saved locally in browser storage, reorder manually or sort by Author (A–Z) and Year, switch styles across the whole list, and copy all or download .bib, .ris, .md, and .txt files offline',
      },
    ],
  },
  'zh-CN': {
    summary:
      '纯浏览器本地运行的学术参考文献与 BibTeX 格式化工作台。录入结构化文献信息或直接粘贴 BibTeX，即可同步实时生成 GB/T 7714-2015、APA 第 7 版、MLA 第 9 版、Chicago 第 17 版、IEEE、BibTeX 与 RIS 共 7 种标准格式，原生适配西文与中文/日文姓名规则，并提供本地持久化的多条参考文献批量排序与导出。',
    specs: [
      {
        label: '5 种文献类型与中西文姓名自适应',
        value: '完整支持期刊论文 [J]、图书专著 [M]、会议论文 [C]、网页/在线文档 [EB/OL] 与学位论文 [D]，自动识别西文姓大写/缩写、中文全名保留、机构作者保护以及 GB/T 超过 3 人自动截断「等 / et al」',
      },
      {
        label: '7 种格式同步实时输出与富文本斜体复制',
        value: '同时渲染 GB/T 7714-2015、APA 7（附括号引用与叙事引用）、MLA 9、Chicago 17、IEEE [1]、特殊字符转义后的 BibTeX 以及 Zotero/EndNote 通用 RIS，支持纯文本与保留斜体的富文本一键复制',
      },
      {
        label: '内置 4 大经典预设与 BibTeX 粘贴解析',
        value: '一键载入 Attention 会议论文、Deep Learning 专著、中文核心期刊论文及 MDN 网页文档示例；内置纯前端 BibTeX 解析器，支持单条解析回填表单或批量导入文献列表',
      },
      {
        label: '参考文献列表管理与多格式批量导出',
        value: '基于 localStorage 本地持久化保存多条文献，支持手动调序或按第一作者/出版年份排序，一键切换整表格式并批量复制或导出 .bib、.ris、.md、.txt 文件',
      },
    ],
  },
  ja: {
    summary:
      'GB/T 7714-2015・APA 第7版・MLA 第9版・Chicago 第17版（著者-年）・IEEE・BibTeX（.bib）・RIS（.ris）の7形式をブラウザ内で同時にリアルタイム生成する学術文献フォーマッターです。欧文・日本語/中国語（CJK）・団体著者のルールに自動対応し、BibTeX の貼り付け読込や localStorage 保存型の参考文献リスト一括書き出しを備えています。',
    specs: [
      {
        label: '5種の文献タイプ＆欧文・CJK 氏名ルール対応',
        value: '学術雑誌（[J] / @article）、書籍（[M] / @book）、会議論文（[C] / @inproceedings）、Web サイト（[EB/OL] / @misc）、学位論文（[D] / @phdthesis・@mastersthesis）に対応し、欧文イニシャル化・CJK フルネーム保持・et al. / 等 の省略を自動処理',
      },
      {
        label: '7形式の同時ライブ出力＆書式付きコピー',
        value: 'GB/T 7714、APA 7（括弧内・文中引用付き）、MLA 9、Chicago 17、IEEE [1]、エスケープ済み BibTeX、EndNote/Zotero 向け RIS を同時生成し、プレーンテキストおよびイタリック保持のリッチ HTML でワンクリックコピー可能',
      },
      {
        label: '4種のクイックプリセット＆BibTeX 貼り付け読込',
        value: 'Attention 論文・Deep Learning 書籍・CJK 学術誌・MDN Web 仕様の4プリセットを内蔵。既存の @article / @book などの BibTeX を貼り付けてフォーム反映やリスト一括取り込みが可能',
      },
      {
        label: '参考文献リスト管理＆一括エクスポート',
        value: 'ブラウザの localStorage に文献リストを永続保存し、手動並べ替え・著者名順・発行年順ソートやスタイル一括切替に対応。全件コピーおよび .bib / .ris / .md / .txt ダウンロードを完全ローカルで実行',
      },
    ],
  },
}

export default guide
