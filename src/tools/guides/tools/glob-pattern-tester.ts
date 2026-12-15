import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Test file glob expressions (*, **, ?, [abc], {ts,tsx}, !negation) and multi-line .gitignore / .dockerignore cascading rules against file path lists locally. Displays compiled RegExp equivalents, token breakdown, and exact deciding rule line numbers.',
    specs: [
      {
        label: 'Single Glob & Compiled RegExp',
        value: 'Evaluates globstar (**), wildcards (*, ?), character classes ([a-z]), brace sets ({ts,tsx}), dotfile matching, and outputs the equivalent JS RegExp',
      },
      {
        label: '.gitignore Cascading Rule Attribution',
        value: 'Runs multi-line ignore rules top-to-bottom including ! re-inclusion rules and pins the exact line number responsible for ignoring or keeping each path',
      },
      {
        label: '5 Developer Workflow Presets',
        value: 'Test TypeScript Monorepo, Next.js/Vite .gitignore, GitHub Actions paths: triggers, .dockerignore, and Python packaging rules in one click',
      },
      {
        label: 'Filter & Export Matched Paths',
        value: 'Switch between All, Matched/Ignored, and Unmatched/Kept views and copy matched file lists for scripts or configs',
      },
    ],
  },
  'zh-CN': {
    summary:
      '本地实时测试文件通配符 Glob 表达式（*、**、?、[abc]、{ts,tsx}、! 取反）与多行 .gitignore / .dockerignore 级联忽略规则，同步展示等效正则表达式、词法拆解及每条路径最终命中的规则行号。',
    specs: [
      {
        label: '单条 Glob 匹配与等效正则',
        value: '完整支持跨目录递归 **、单层通配 *、字符集 [a-z]、花括号多选 {ts,tsx} 与隐藏点文件选项，实时生成等效 JS RegExp',
      },
      {
        label: '.gitignore 多行级联规则溯源',
        value: '按顺序执行多行忽略与 ! 反选保留规则，清晰标注每个文件路径是由哪一行规则最终决定忽略或保留',
      },
      {
        label: '5 套高频工程预设模板',
        value: '内置 TS Monorepo、Next.js/Vite .gitignore、GitHub Actions paths 触发器、.dockerignore 与 Python 项目场景',
      },
      {
        label: '结果筛选与路径一键复制',
        value: '支持按全部 / 已命中 / 未命中过滤视图，一键复制命中文件路径清单',
      },
    ],
  },
  ja: {
    summary:
      'ファイル Glob 式（*、**、?、[abc]、{ts,tsx}、! 否定）および複数行の .gitignore / .dockerignore ルールをブラウザ内で即検証。変換後の正規表現、トークン分解、各パスに最終的に効いたルール行番号を可視化します。',
    specs: [
      {
        label: '単一 Glob テスター＆正規表現変換',
        value: 'globstar (**)、ワイルドカード (*, ?)、文字クラス ([a-z])、ブレース展開 ({ts,tsx})、ドットファイル設定に対応し等価 RegExp を表示',
      },
      {
        label: '.gitignore カスケード評価＆行番号トレース',
        value: '複数行の無視ルールと ! 再包含ルールを順に評価し、各パスを決定づけたルール行番号を明示',
      },
      {
        label: '5 種の実戦プリセット',
        value: 'TS Monorepo・Next.js/Vite .gitignore・GitHub Actions paths・.dockerignore・Python 構成をワンクリック読込',
      },
      {
        label: 'フィルタリング＆一致パスコピー',
        value: 'すべて / 一致 / 不一致で結果を絞り込み、一致したファイルパス一覧をワンクリックコピー',
      },
    ],
  },
}

export default guide
