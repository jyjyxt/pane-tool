import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Interactive SemVer 2.0.0 and npm range evaluator, version bump calculator, and precedence comparator. Test caret (^), tilde (~), hyphen, X-range, and compound OR expressions against candidate releases with normalized comparator expansion and prerelease controls.',
    specs: [
      {
        label: 'Full npm & SemVer 2.0.0 Range Engine',
        value: 'Evaluates ^, ~, >=, <=, >, <, =, hyphen (A - B), X-range (1.2.x), and || union expressions with zero external requests',
      },
      {
        label: 'Normalized Comparator Expansion',
        value: 'Displays exact expanded lower/upper bounds (including 0.x caret edge cases) and finds max/min satisfying versions',
      },
      {
        label: 'Prerelease Tuple Semantics',
        value: 'Implements standard npm prerelease tuple filtering with a one-click toggle to include -alpha/-beta/-rc tags globally',
      },
      {
        label: 'Bump Calculator & A vs B Comparator',
        value: 'Computes next patch, minor, major, and prerelease versions and compares any two SemVer strings with build-metadata rules',
      },
    ],
  },
  'zh-CN': {
    summary:
      '交互式 SemVer 2.0.0 与 npm 版本范围测试器、递增计算器及优先级比较器：支持 ^、~、连字符、X 通配符与 || 复合表达式批量验证、边界区间展开、预发布标签开关、下一版本 Bump 预览及双版本严格大小比较。',
    specs: [
      {
        label: '完整 npm / SemVer 2.0.0 范围引擎',
        value: '原生解析 ^、~、>=、<=、>、<、=、连字符（A - B）、x 通配符及 || 或逻辑组合，实时标注每行命中状态',
      },
      {
        label: '比较器上下界自动展开',
        value: '直观展示展开后的精确区间（含 0.x 零主版本 ^ 边界细节），并统计最高与最低满足版本',
      },
      {
        label: '预发布标签规则与版本排序',
        value: '遵循 npm 预发布同元组匹配规则，支持一键切换包含 -alpha/-beta/-rc 及按版本降序重排',
      },
      {
        label: '发版 Bump 计算与双版本比较',
        value: '一键生成 patch/minor/major/pre* 下一版本号，并按 SemVer 2.0.0 优先级严格比较任意两个版本',
      },
    ],
  },
  ja: {
    summary:
      '対話型 SemVer 2.0.0 ＆ npm 範囲テスター・バージョンバンプ計算機・優先順位比較ツール。^・~・ハイフン・x 範囲・|| 複合式を候補リストに対して検証し、展開済み境界表示やプレリリース制御、次期バージョン算出に対応します。',
    specs: [
      {
        label: 'npm / SemVer 2.0.0 範囲評価エンジン',
        value: '^・~・>=・<=・>・<・=・ハイフン範囲・x 範囲・|| 論理和を完全ローカルで高速評価',
      },
      {
        label: '正規化された比較条件の展開表示',
        value: '0.x キャレットの特殊境界を含め、正確な下限・上限条件と最大/最小一致バージョンを即座に表示',
      },
      {
        label: 'プレリリース制御＆降順ソート',
        value: '標準のプレリリース同タプル規則に加え、-alpha/-beta/-rc を横断的に含めるトグルと降順並べ替えに対応',
      },
      {
        label: 'Bump 計算機＆A vs B 比較',
        value: 'patch / minor / major / prepatch / preminor / premajor を自動算出し、2バージョンの厳密な大小比較を実行',
      },
    ],
  },
}

export default guide
