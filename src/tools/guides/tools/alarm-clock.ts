import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Browser-based alarm clock supporting multiple scheduled alerts, weekday recurrence, synthesized Web Audio ringtones, 5/10-minute snooze, and optional desktop notifications.',
    specs: [
      { label: 'Scheduling', value: 'Multiple alarms with one-time or custom weekday repeats' },
      { label: 'Ringtones', value: '5 built-in Web Audio ringtones with volume & preview' },
      { label: 'Snooze', value: 'One-click 5-minute or 10-minute snooze when ringing' },
      { label: 'Storage', value: 'Alarms persist locally in browser storage with zero account' },
    ],
    note: 'Keep the browser tab open so scheduled alarms trigger reliably at the exact minute.',
  },
  'zh-CN': {
    summary:
      '纯本地网页端在线闹钟，支持同时管理多组定点提醒、自定义重复星期、5 种本地合成铃声试听、5/10 分钟小睡与系统桌面通知。',
    specs: [
      { label: '多组闹钟', value: '支持单次或按周一至周日自定义重复周期' },
      { label: '合成铃声', value: '内置 5 种 Web Audio 铃声，支持音量调节与试听' },
      { label: '小睡功能', value: '响铃时可一键延迟 5 分钟或 10 分钟再次提醒' },
      { label: '本地持久', value: '所有闹钟配置仅保存在本地浏览器，无需登录' },
    ],
    note: '网页闹钟需保持当前浏览器标签页开启，建议搭配防熄屏开关使用。',
  },
  ja: {
    summary:
      '複数アラーム登録、曜日ごとの繰り返し、ローカル合成アラーム音、5分／10分スヌーズ、デスクトップ通知を備えたオンライン目覚まし時計です。',
    specs: [
      { label: 'スケジュール', value: '1回のみ、または任意の曜日繰り返しに対応' },
      { label: 'サウンド', value: '5種類の Web Audio アラーム音・音量調整・試聴付き' },
      { label: 'スヌーズ', value: '鳴動時にワンクリックで 5分／10分スヌーズ設定可能' },
      { label: 'データ保存', value: '登録内容はブラウザの localStorage に自動保存' },
    ],
    note: '設定時刻に確実に鳴らすため、このタブを開いた状態でお使いください。',
  },
}

export default guide
