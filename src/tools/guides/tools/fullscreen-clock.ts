import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Minimalist fullscreen desk and presentation clock with Flip Card, Digital Mono, Editorial Display, and SVG Analog styles that adapt automatically to PaneTool themes.',
    specs: [
      { label: 'Clock Faces', value: 'Flip Card, Digital Mono, Editorial Display & Analog Dial' },
      { label: 'Customization', value: '12h/24h, seconds, date, timezone, week #, and custom banner' },
      { label: 'Wake Lock', value: 'Keeps monitors and tablets awake during fullscreen display' },
      { label: 'Theme Sync', value: 'Press Alt+T / Alt+D to switch Ukiyo-e, Doujin, or ANSI BBS CRT' },
    ],
    note: 'Move your pointer in fullscreen mode to reveal the floating quick bar; it auto-hides while idle.',
  },
  'zh-CN': {
    summary:
      '极简沉浸式全屏时钟，提供翻页时钟、数字等宽、主题衬线与矢量模拟表盘四种风格，自动继承 PaneTool 三套视觉主题并支持防熄屏。',
    specs: [
      { label: '表盘风格', value: '翻页卡片、数字等宽、主题衬线与 SVG 模拟指针' },
      { label: '显示选项', value: '12/24 小时制、秒数、日期星期、周数与自定义顶部标语' },
      { label: '屏幕常亮', value: '全屏自动申请 Screen Wake Lock，防止副屏或平板息屏' },
      { label: '主题联动', value: '全屏状态下也可按 Alt+T / Alt+D 切换浮世版画、同人目录或夜猫终端' },
    ],
    note: '全屏状态下移动鼠标会浮现顶部快捷栏，静止数秒后自动隐藏，实现无干扰展示。',
  },
  ja: {
    summary:
      'フリップ・デジタル・書体・アナログの 4 スタイルを備えたフルスクリーン時計。PaneTool の 3 テーマ＆ダークモードと連動し、画面スリープ防止にも対応します。',
    specs: [
      { label: '文字盤', value: 'フリップカード・デジタル等幅・テーマ書体・SVG アナログ' },
      { label: '表示設定', value: '12/24時間制、秒・日付・週番号、任意キャプション表示' },
      { label: 'スリープ防止', value: '全画面中に Wake Lock で画面消灯を防止' },
      { label: 'テーマ連動', value: '全画面のまま Alt+T / Alt+D で 3 テーマと明暗を切替可能' },
    ],
    note: '全画面表示中はマウス操作時のみ上部コントロールバーが表示され、数秒後に自動非表示になります。',
  },
}

export default guide
