import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Browser-based alarm clock with an interactive 24-hour solar dial, multiple scheduled alerts, synthesized Web Audio ringtones, 5/10-minute snooze, fullscreen bedside mode, and optional desktop notifications.',
    specs: [
      { label: '24h Dial', value: 'Drag the 24-hour ring to set alarms with live countdown feedback' },
      { label: 'Ringtones', value: '5 built-in Web Audio ringtones with volume & preview' },
      { label: 'Snooze', value: 'One-click 5-minute or 10-minute snooze when ringing' },
      { label: 'Storage', value: 'Alarms persist locally in browser storage with zero account' },
    ],
    note: 'Keep the browser tab open so scheduled alarms trigger reliably at the exact minute.',
  },
  'zh-CN': {
    summary:
      '纯本地网页端在线闹钟，内置 24 小时可拖拽表盘与床头全屏模式，支持多组定点提醒、5 种本地合成铃声试听、5/10 分钟小睡与系统桌面通知。',
    specs: [
      { label: '24h 表盘', value: '拖动圆环即可设定响铃时刻，实时预览剩余倒计时' },
      { label: '合成铃声', value: '内置 5 种 Web Audio 铃声，支持音量调节与试听' },
      { label: '小睡功能', value: '响铃时可一键延迟 5 分钟或 10 分钟再次提醒' },
      { label: '本地持久', value: '所有闹钟配置仅保存在本地浏览器，无需登录' },
    ],
    note: '网页闹钟需保持当前浏览器标签页开启，建议搭配防熄屏开关使用。',
  },
  ja: {
    summary:
      '24時間ドラッグダイヤルとベッドサイド全画面に対応したオンライン目覚まし時計。複数アラーム登録、ローカル合成アラーム音、5分／10分スヌーズ、デスクトップ通知を備えています。',
    specs: [
      { label: '24時間ダイヤル', value: 'リングをドラッグして直感的に設定、残り時間をリアルタイム表示' },
      { label: 'サウンド', value: '5種類の Web Audio アラーム音・音量調整・試聴付き' },
      { label: 'スヌーズ', value: '鳴動時にワンクリックで 5分／10分スヌーズ設定可能' },
      { label: 'データ保存', value: '登録内容はブラウザの localStorage に自動保存' },
    ],
    note: '設定時刻に確実に鳴らすため、このタブを開いた状態でお使いください。',
  },
}

export default guide
