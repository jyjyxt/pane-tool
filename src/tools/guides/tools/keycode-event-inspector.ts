import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Inspect real-time browser KeyboardEvent properties by pressing any key or shortcut combo. View event.key, physical event.code, legacy keyCode, location, modifier flags, live keydown/keyup history, and copy ready-to-use JavaScript/TypeScript shortcut handler code.',
    specs: [
      {
        label: 'Complete KeyboardEvent Readout',
        value: 'Displays event.key, event.code, legacy event.keyCode, event.location (Standard / Left / Right / Numpad), and repeat/IME composing flags',
      },
      {
        label: 'Modifier & Shortcut Detection',
        value: 'Highlights Meta (⌘), Ctrl, Alt (⌥), and Shift states with an optional toggle to prevent default browser shortcuts like Tab or Space',
      },
      {
        label: 'Live Code Generator',
        value: 'Automatically builds a copy-ready JavaScript/TypeScript keydown listener matching the exact key and modifier combination you pressed',
      },
      {
        label: 'Event Stream & Quick Simulator',
        value: 'Logs the latest 24 keydown/keyup events and offers clickable common keys (Esc, Tab, Enter, Arrows, ⌘K) for quick reference',
      },
    ],
  },
  'zh-CN': {
    summary:
      '实时探测浏览器 KeyboardEvent 按键事件。按下任意按键或组合快捷键即可查看 event.key、物理键位 event.code、历史兼容 keyCode、按键位置（左右修饰键/小键盘）、事件流日志，并自动生成可直接粘贴的 JS/TS 快捷键监听代码。',
    specs: [
      {
        label: '完整 KeyboardEvent 字段读取',
        value: '实时展示 event.key、event.code、keyCode、location（标准区/左/右/小键盘）以及 repeat、isComposing 输入法状态',
      },
      {
        label: '快捷键组合与默认行为拦截',
        value: '高亮显示 Ctrl、Shift、Alt、Meta（⌘）修饰键状态，可一键开启拦截浏览器 Tab/空格/方向键默认滚动行为',
      },
      {
        label: 'JS / TS 监听代码自动生成',
        value: '根据刚刚按下的按键组合自动生成可直接复制到项目中的 keydown 事件判断片段',
      },
      {
        label: '事件流日志与常用键速查',
        value: '记录最近 24 条 keydown/keyup 时序日志，并提供常用特殊键一键点击模拟查看',
      },
    ],
  },
  ja: {
    summary:
      'キーボードを押すだけでブラウザの KeyboardEvent プロパティをリアルタイム解析。event.key・物理キーコード event.code・旧 keyCode・location・修飾キー状態・履歴ログを確認でき、JS/TS のショートカット実装コードも自動生成します。',
    specs: [
      {
        label: '全プロパティを即座に表示',
        value: 'event.key・event.code・keyCode・location（標準/左/右/テンキー）・repeat・isComposing 状態を可視化',
      },
      {
        label: '修飾キー＆既定動作の抑止',
        value: 'Meta (⌘)・Ctrl・Alt・Shift の同時押しを検出し、Tab や Space のブラウザ既定動作を抑止する切替も搭載',
      },
      {
        label: 'JS / TS コード自動生成',
        value: '押下したキーと修飾キーに一致する keydown リスナーコードをワンクリックコピー可能',
      },
      {
        label: 'イベント履歴＆クイック参照',
        value: '直近 24 件の keydown/keyup ストリーム記録と、主要キーのクリックシミュレーションに対応',
      },
    ],
  },
}

export default guide
