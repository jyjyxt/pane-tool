import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Plan optimal bedtimes and wake-up alarms aligned with complete 90-minute NREM/REM sleep cycles, visualize sleep architecture on a 5-cycle hypnogram, calculate NASA 20-min / 90-min power naps, model caffeine half-life decay at bedtime, and export .ics reminders.',
    specs: [
      {
        label: 'Bidirectional Bedtime & Wake-Up Planner',
        value: 'Calculate ideal 3–6 cycle bedtimes from a target alarm, or alarm times from your bedtime / right now, with adjustable onset latency (5–45 min) and cycle length',
      },
      {
        label: '5-Cycle Sleep Architecture Hypnogram',
        value: 'Interactive SVG diagram illustrating Light (N1/N2), Deep (N3), and REM phases so you wake cleanly between cycles',
      },
      {
        label: 'Power Nap & Caffeine Half-Life Calculator',
        value: 'Computes 20/60/90-minute nap wake windows plus remaining caffeine mg at bedtime and safe last-coffee cutoff times',
      },
      {
        label: 'One-Click .ics Calendar Reminder',
        value: 'Downloads a bedtime calendar event with a 15-minute wind-down alert ready for Apple Calendar, Google Calendar, or Outlook',
      },
    ],
  },
  'zh-CN': {
    summary:
      '科学睡眠周期、起床闹钟与咖啡因代谢计算器：按完整 90 分钟睡眠周期双向推算最佳入睡与起床时刻，附 5 周期睡眠阶段脑电图、NASA 20 分钟/90 分钟小睡窗口、咖啡因半衰期睡前残留估算与 .ics 日历提醒导出。',
    specs: [
      {
        label: '双向入睡与起床周期推算',
        value: '支持「几点起床反推几点睡」与「现在/指定时刻入睡推算闹钟」，可自由调节入睡延迟（5–45 分钟）与周期时长',
      },
      {
        label: '5 周期睡眠阶段图（Hypnogram）',
        value: '直观展示浅睡、深睡（N3）与 REM 快速眼动交替曲线，帮助避开深睡期醒来的昏沉感',
      },
      {
        label: '科学午睡与咖啡因半衰期计算',
        value: '内置 20/60/90 分钟小睡窗口，并按指数半衰期模型估算睡前咖啡因残留毫克数与最晚安全饮用时间',
      },
      {
        label: '一键导出 .ics 睡前提醒',
        value: '直接生成附带提前 15 分钟提醒的日历文件，兼容苹果日历、Google 日历与 Outlook',
      },
    ],
  },
  ja: {
    summary:
      '90 分睡眠サイクルに沿った最適な就寝・起床時刻を双方向計算。5 サイクル睡眠段階ヒプノグラム、NASA 20 分／90 分パワーナップ計算、就寝時カフェイン残存量と最終摂取カットオフ算出、.ics リマインダー書き出しに対応します。',
    specs: [
      {
        label: '就寝・起床の双方向サイクル計算',
        value: '起床時刻からの逆算・今すぐ寝る場合の最適アラーム時刻を、入眠潜時（5〜45 分）とサイクル長カスタマイズ付きで算出',
      },
      {
        label: '5 サイクル睡眠段階ヒプノグラム',
        value: '浅い睡眠・深い睡眠 (N3)・REM 睡眠の推移を視覚化し、目覚めやすい切れ目をひと目で把握',
      },
      {
        label: 'パワーナップ＆カフェイン半減期モデル',
        value: '20 / 60 / 90 分の仮眠アラーム目安と、飲料プリセット別の就寝時残存カフェイン量・安全カットオフ時刻を計算',
      },
      {
        label: 'ワンクリック .ics 就寝リマインダー',
        value: '就寝 15 分前通知付きのカレンダーイベントを即ダウンロード可能',
      },
    ],
  },
}

export default guide
