import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Minimalist fullscreen desk and presentation clock with Flip Card, Digital Mono, Editorial Display, Analog Dial, Shadow Puppet Theatre, and 40×24 Teletext Page styles.',
    specs: [
      { label: 'Clock Faces', value: 'Flip Card, Digital Mono, Editorial, Analog, Shadow Puppet & Teletext Page' },
      { label: 'Customization', value: '12h/24h, seconds, date, timezone, week #, gong chime, Fastext subpages & banner' },
      { label: 'Wake Lock', value: 'Keeps monitors and tablets awake during fullscreen display' },
      { label: 'Theme Sync', value: 'Press Alt+T / Alt+D to switch Ukiyo-e, Doujin, or ANSI BBS CRT' },
    ],
    note: 'Move your pointer in fullscreen mode to reveal the floating quick bar; it auto-hides while idle.',
  },
  'zh-CN': {
    summary:
      '沉浸式全屏时钟，提供翻页时钟、数字等宽、主题衬线、指针表盘、动态皮影戏与 40×24 图文电视六种表盘风格，支持防熄屏与主题联动。',
    specs: [
      { label: '表盘风格', value: '翻页卡片、数字等宽、主题衬线、SVG 指针、皮影戏台与 40×24 图文电视' },
      { label: '显示选项', value: '12/24 小时制、秒数、日期星期、周数、铜锣音效、Fastext 切页与自定义标语' },
      { label: '屏幕常亮', value: '全屏自动申请 Screen Wake Lock，防止副屏或平板息屏' },
      { label: '主题联动', value: '全屏状态下也可按 Alt+T / Alt+D 切换浮世版画、同人目录或夜猫终端' },
    ],
    note: '全屏状态下移动鼠标会浮现顶部快捷栏，静止数秒后自动隐藏，实现无干扰展示。',
  },
  ja: {
    summary:
      'フリップ・デジタル・書体・アナログ・皮影戯・40×24 テレテキストの 6 スタイルを備えたフルスクリーン時計。スリープ防止とテーマ連動に対応します。',
    specs: [
      { label: '文字盤', value: 'フリップ・デジタル・書体・アナログ・皮影戯・テレテキスト（文字放送）' },
      { label: '表示設定', value: '12/24時間制、秒・日付・週番号、銅鑼の秒音、Fastext 切替、任意キャプション' },
      { label: 'スリープ防止', value: '全画面中に Wake Lock で画面消灯を防止' },
      { label: 'テーマ連動', value: '全画面のまま Alt+T / Alt+D で 3 テーマと明暗を切替可能' },
    ],
    note: '全画面表示中はマウス操作時のみ上部コントロールバーが表示され、数秒後に自動非表示になります。',
  },
}

export default guide
