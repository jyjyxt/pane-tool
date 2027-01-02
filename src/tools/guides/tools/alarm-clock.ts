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
    steps: [
      'Drag the 24-hour dial handle or type an exact hour and minute to schedule your alarm.',
      'Add an optional label, pick one of 5 synthesized Web Audio ringtones, and preview the volume.',
      'Keep the browser tab open (or toggle fullscreen bedside mode); snooze for 5 or 10 minutes when it rings.',
    ],
    faq: [
      {
        question: 'Will this online alarm clock still ring if I switch to another browser tab?',
        answer:
          'Yes, as long as the tab remains open and your device is awake with audio unmuted. For overnight use, keep the browser window awake or enable fullscreen mode.',
      },
      {
        question: 'Does the browser alarm clock work offline without installing an app?',
        answer:
          'Yes. All 5 ringtones are synthesized locally via the Web Audio API and your alarms are saved in localStorage—no audio downloads, accounts, or extensions required.',
      },
      {
        question: 'Can I set multiple alarms with custom labels and snooze?',
        answer:
          'Yes. You can schedule multiple independent alarms, toggle each on or off, enable optional desktop notifications, and trigger 5- or 10-minute snooze when ringing.',
      },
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
    steps: [
      '拖动 24 小时表盘指针或直接输入具体时分，快速设定提醒时间。',
      '可填写提醒备注、选择 5 种本地合成铃声并试听调节音量。',
      '保持标签页开启（或开启床头全屏模式），响铃时支持一键小睡 5/10 分钟。',
    ],
    faq: [
      {
        question: '切到别的网页标签页后，在线闹钟还会按时响吗？',
        answer:
          '只要保持当前标签页未关闭、系统未休眠且未静音，闹钟会照常在后台按点响铃并可弹出桌面提醒。',
      },
      {
        question: '断网或无音频文件时闹钟能响吗？',
        answer:
          '可以。5 种铃声均通过浏览器本地 Web Audio 实时合成，配置存于 localStorage，不依赖外部音频服务器。',
      },
      {
        question: '可以同时设置多个闹钟并延迟小睡吗？',
        answer:
          '可以。支持添加多组独立闹钟并随时开关，响铃时可一键延迟 5 分钟或 10 分钟再次提醒。',
      },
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
    steps: [
      '24時間ダイヤルをドラッグするか、時刻を入力してアラームを追加します。',
      'ラベルと 5 種類の合成アラーム音を選び、音量と試聴を確認します。',
      'タブを開いたまま待機（または全画面表示）し、鳴動時は 5分／10分スヌーズを使えます。',
    ],
    faq: [
      {
        question: '別タブを開いている状態でもオンライン目覚ましは鳴りますか？',
        answer:
          'はい。このタブを閉じず、端末がスリープ・ミュートになっていなければ指定時刻に鳴動します。',
      },
      {
        question: 'アプリやログインなしでアラーム設定は保存されますか？',
        answer:
          'はい。アラーム一覧はブラウザの localStorage に保存され、サウンドも Web Audio API でローカル生成されます。',
      },
    ],
    note: '設定時刻に確実に鳴らすため、このタブを開いた状態でお使いください。',
  },
}

export default guide
