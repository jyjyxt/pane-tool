import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Expose, inspect, and sanitize invisible zero-width characters, BOM markers, non-breaking or full-width spaces, Trojan Source BiDi override controls, control bytes, and Cyrillic/Greek homoglyph spoofing characters locally.',
    specs: [
      {
        label: 'X-Ray Inline Highlight',
        value: 'Renders every hidden or confusable character as a color-coded Unicode token with U+XXXX code points',
      },
      {
        label: 'Security Spoof Alerts',
        value: 'Detects BiDi overrides (RLO/LRI/PDI Trojan Source) and mixed-script Cyrillic/Greek homoglyphs',
      },
      {
        label: 'Character Breakdown',
        value: 'Frequency table listing code points, official Unicode names, categories, and occurrence counts',
      },
      {
        label: 'Granular Sanitizer',
        value: 'Toggle per-category cleanup rules to strip zero-width/BiDi/CR chars, normalize spaces, or replace homoglyphs',
      },
    ],
  },
  'zh-CN': {
    summary:
      '透视检测并一键净化文本或代码中的零宽字符（ZWSP/ZWJ/BOM）、异常空格（NBSP/全角空格）、Trojan Source 双向覆盖控制符、不可见控制符以及西里尔/希腊同形混淆字符，防止复制粘贴暗坑与视觉欺骗。',
    specs: [
      {
        label: '透视高亮视图',
        value: '在原文位置以内联彩色标签直观标出每个隐藏字符与 U+XXXX 码位，悬停查看完整名称',
      },
      {
        label: '安全欺骗告警',
        value: '自动识别 BiDi 双向覆盖控制符（Trojan Source）及跨语种同形钓鱼字符并给出告警',
      },
      {
        label: '异常字符统计表',
        value: '按出现频次汇总码位、标记、Unicode 说明与分类，快速定位污染来源',
      },
      {
        label: '精细分类净化',
        value: '按类别独立开关清除零宽/BOM、BiDi、异常空格、CR 控制符与同形字替换，一键复制纯净文本',
      },
    ],
  },
  ja: {
    summary:
      'テキストやコードに紛れ込んだゼロ幅文字・BOM・NBSP/全角空白・Trojan Source の原因となる BiDi 制御文字・制御コード・キリル/ギリシャ同形文字（ホモグリフ）を可視化し、カテゴリ別に一括クレンジングできます。',
    specs: [
      {
        label: 'X-Ray ハイライト',
        value: '不可視文字や紛らわしい文字を U+XXXX コード付きバッジでインライン表示',
      },
      {
        label: 'セキュリティ警告',
        value: 'BiDi 上書き制御文字（Trojan Source）やドメインなりすまし用の同形文字を自動検知',
      },
      {
        label: '文字内訳テーブル',
        value: '検出された文字のコードポイント・Unicode 名・カテゴリ・出現回数を一覧化',
      },
      {
        label: 'カテゴリ別浄化',
        value: 'ゼロ幅・BiDi・特殊空白・CR 制御文字・ホモグリフ置換を個別に切り替えてサニタイズ',
      },
    ],
  },
}

export default guide
