import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary: "Compares two text or code snippets side-by-side with line-level or inline word-level addition and deletion highlights.",
    specs: [
      {
        label: "Granularity",
        value: "Line-level diff & inline word highlighting",
      },
      {
        label: "Summary",
        value: "Added, removed & unchanged line counts",
      },
      {
        label: "Use Cases",
        value: "Config audits, JSON patches, prose & code reviews",
      },
      {
        label: "Privacy",
        value: "Runs locally — safe for proprietary source code",
      },
    ],
    steps: [
      "Paste the original snippet on the left and the revised version on the right.",
      "Toggle line vs. inline word granularity to pinpoint exact edits.",
      "Review highlighted insertions and deletions directly in the diff pane.",
    ],
  },
  'zh-CN': {
    summary: "并排对比两段文本或代码差异，支持逐行与行内词级增删高亮及变动统计。",
    specs: [
      {
        label: "对比粒度",
        value: "行级差异对比与行内词级精准高亮",
      },
      {
        label: "变更统计",
        value: "自动统计新增、删除与未变更行数",
      },
      {
        label: "适用场景",
        value: "配置核对、JSON 补丁审查、代码与文案修订",
      },
      {
        label: "隐私安全",
        value: "完全本地对比，可安全粘贴业务源码",
      },
    ],
    steps: [
      "左侧粘贴原始文本，右侧粘贴修改后的文本。",
      "按需切换行级或词级差异模式以聚焦细微改动。",
      "直接在差异视图中核对增删高亮与统计结果。",
    ],
  },
  ja: {
    summary: "2つのテキストやコードを並列比較し、行単位または単語単位の追加・削除をハイライト表示します。",
    specs: [
      {
        label: "比較粒度",
        value: "行単位 Diff およびインライン単語ハイライト",
      },
      {
        label: "集計",
        value: "追加・削除・変更なし行数の自動カウント",
      },
      {
        label: "用途",
        value: "設定差分確認、JSONパッチ、コード・文章レビュー",
      },
      {
        label: "プライバシー",
        value: "ローカル完結で機密コードも安全",
      },
    ],
    steps: [
      "左側に元のテキスト、右側に変更後のテキストを貼り付けます。",
      "行比較または単語比較モードを切り替えて差分を確認します。",
      "ハイライトされた追加・削除箇所をレビューします。",
    ],
  },
}

export default guide
