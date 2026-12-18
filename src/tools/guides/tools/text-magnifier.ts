import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Turn any short phrase, phone number, Wi-Fi password, address, or confirmation code into an ultra-clear fullscreen display built for showing to someone across a table, counter, or room. Features automatic screen-fitting typography, a numbered character-disambiguation grid (distinguishing 0/O and 1/l/I), a smooth horizontal scroll banner, 180° table-flip, Screen Wake Lock, optional speech readout, and offline PNG export.',
    specs: [
      {
        label: 'Auto-Fit Fullscreen Large Type & Wake Lock',
        value: 'Continuously calculates the largest crisp font size that fits your viewport with zero clipping, pairs with native/overlay fullscreen (F key) and Screen Wake Lock so your display stays bright while others read, and supports inline editing inside fullscreen',
      },
      {
        label: 'Numbered Char Index & Look-Alike Disambiguation',
        value: 'Switch to Char Index mode to place every character in a numbered card with color-coded digits, uppercase, lowercase, symbols, and visible spaces (␣), slashed-zero monospace rendering, and a tap-to-inspect spotlight for confusing characters like 0 vs O and l vs I',
      },
      {
        label: 'Table-Flip Ergonomics, Scroll Banner & Read Aloud',
        value: 'Flip the canvas 180° to tilt your screen toward someone sitting opposite you, enable horizontal mirror or gentle pulse framing, switch to a smooth scrolling marquee for longer pickup signs, or speak the text aloud via local Web Speech synthesis',
      },
      {
        label: 'High-Contrast Palettes, Pinned Phrases & PNG Export',
        value: 'Includes 6 high-visibility themes plus custom color pickers with live WCAG contrast ratio badges (AA/AAA), localStorage-pinned reusable phrases, 4-character grouping helper, and offline 1920×1080 or 1080×1920 PNG card export',
      },
    ],
  },
  'zh-CN': {
    summary:
      '专为「把几个字放大方便别人看」打造的纯本地大字放大看板。输入电话号码、Wi-Fi 密码、门牌地址、接机姓名或短句，即可自动铺满屏幕清晰展示；内置防看错逐字编号模式（精准区分 0/O 与 1/l/I）、手持滚动横幅、180° 倒置翻转、防息屏常亮、语音朗读以及离线高清 PNG 大字卡导出。',
    specs: [
      {
        label: '自适应满屏大字与防息屏常亮',
        value: '实时按容器尺寸二分测算不溢出的最大字号，支持一键全屏（快捷键 F）与屏幕 Wake Lock 防息屏，且在全屏状态下可直接呼出轻触操作栏改字、缩放或切换配色',
      },
      {
        label: '防看错逐字编号与易混字符区分',
        value: '切换「防看错逐字」模式后，每个字符独立成格并标明 1、2、3 序号，支持按数字/大写/小写/符号自动着色、空格显式标记（␣）、带斜杠的等宽 0，点击任意格还能弹出防混淆提示（区分 0 与 O、l 与 I）',
      },
      {
        label: '面对面 180° 翻转、手持滚动横幅与朗读',
        value: '支持一键倒置 180°（把屏幕直接前倾给对面的人看）、水平镜像与闪烁边框提醒；较长文字可一键切换平滑横滚弹幕，并支持调用浏览器本地语音合成朗读内容',
      },
      {
        label: '高对比度配色、常用卡片与高清 PNG 导出',
        value: '内置黑底白字、白底黑字、黑底黄字等 6 套高对比配色与自定义取色（实时计算 WCAG 对比度等级），支持每 4 位自动加空格、纯本地收藏常用短语以及导出横屏/竖屏高清 PNG 图片',
      },
    ],
  },
  ja: {
    summary:
      '短いメッセージ・電話番号・Wi-Fi パスワード・住所などを画面いっぱいに大きく表示し、対面の相手に見せやすくするローカル完結の文字拡大ボードです。画面サイズに合わせた自動フォント調整、見間違いを防ぐ1文字番号グリッド（0/O・1/l/I 判別）、横スクロール看板、180°上下反転、スリープ防止、読み上げ、PNG 保存に対応しています。',
    specs: [
      {
        label: '自動フィット全画面大文字＆スリープ防止',
        value: '入力文字と画面サイズから収まる最大フォントサイズを自動計算。ワンタップ全画面（F キー）と Screen Wake Lock で見せている間に画面が消えず、全画面のままテキスト編集も可能です',
      },
      {
        label: '見間違い防止の1文字番号＆紛らわしい文字判別',
        value: '1文字番号モードでは各文字を番号付きカードで並べ、数字・大文字・小文字・記号・空白（␣）を色分け表示。スラッシュ付き 0 の等幅フォントやタップ詳細表示で 0/O や l/I/1 の誤読を防ぎます',
      },
      {
        label: '対面向け 180°反転・横スクロール看板・読み上げ',
        value: 'テーブル越しの相手に見せやすい 180°上下反転、左右鏡面、点滅枠強調に対応。長めの文章はお迎え・案内向けの滑らかな横スクロール表示やブラウザ内蔵音声の読み上げも利用できます',
      },
      {
        label: '高コントラスト配色・定番保存・PNG 書き出し',
        value: '黒地×黄など6種の高視認テーマとカスタム配色（WCAG コントラスト比リアルタイム表示）、localStorage の定番フレーズ保存、4桁区切り整形、1920×1080 / 1080×1920 PNG 画像書き出しを完全ローカルで実行します',
      },
    ],
  },
}

export default guide
