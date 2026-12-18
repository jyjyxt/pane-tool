import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Measure real USB/wireless mouse polling rates from 125Hz up to 8000Hz using raw PointerEvent.getCoalescedEvents(), diagnose failing micro-switches across all 5 mouse buttons (LMB, RMB, MMB, X1, X2), and catch worn scroll wheel encoder reverse-bounce glitches entirely offline in your browser.',
    specs: [
      {
        label: '125Hz–8000Hz Polling Rate & Oscilloscope',
        value: 'Captures coalesced raw hardware pointer events (with automatic fallback and toggleable frame-synced comparison) to plot a 60fps Canvas Hz waveform, peak & rolling 1s average Hz, average frame interval, jitter (σ ms), stability histogram, and hardware tier badge',
      },
      {
        label: '5-Button Micro-Switch Chatter Detector',
        value: 'Interactive SVG mouse silhouette & click test arena for LMB, RMB (context menu blocked), MMB (autoscroll blocked), X1 Back, and X2 Forward with a configurable 40ms–150ms chatter threshold, hold duration tracking, health grades (PASS/SUSPECT/FAULT), and chronological fault log',
      },
      {
        label: 'Scroll Wheel Encoder Reverse-Bounce Test',
        value: 'Page-scroll-locked rotary encoder test zone that counts Up/Down/Total notches, animates scroll direction, and flags reverse-bounce glitch spikes (<120ms opposite ticks during continuous one-way scrolling)',
      },
      {
        label: '1-Click Hardware Diagnostic Report Export',
        value: 'Copy or download a structured Markdown (.md) or JSON (.json) hardware health snapshot summarizing polling tier, jitter, per-button micro-switch audit results, and scroll encoder integrity with zero network requests',
      },
    ],
  },
  'zh-CN': {
    summary:
      '纯浏览器本地运行的鼠标硬件综合检测仪。基于 PointerEvent.getCoalescedEvents() 真实捕获 125Hz 至 8000Hz 有线/无线鼠标回报率并绘制实时示波器，同步排查五键微动双击（连击/Chatter）故障与滚轮编码器反向回滚跳帧，一键导出完整 Markdown / JSON 体检报告。',
    specs: [
      {
        label: '125Hz–8000Hz 真实回报率与示波器',
        value: '优先读取原始合并指针事件（getCoalescedEvents）并支持一键切换帧同步对比，60fps Canvas 实时绘制 Hz 波形、峰值/1秒均值、平均间隔、抖动标准差 (σ ms)、稳定性分布条与硬件档位徽章',
      },
      {
        label: '5 键微动双击（Chatter）故障检测',
        value: '内置交互式 SVG 鼠标结构图与安全点击区（拦截右键菜单与中键滚屏），覆盖左键、右键、中键、后退 X1 与前进 X2，支持 40ms–150ms 双击阈值调节、按住时长测量、健康评级及时间轴异常日志',
      },
      {
        label: '滚轮机械编码器回滚 / 跳帧体检',
        value: '区内锁定网页滚动，实时统计向上/向下/总格数与脉冲波形条，精准识别单向连续滚动时 120ms 内出现的反向跳动尖峰（经典编码器老化回滚症状）',
      },
      {
        label: '一键复制 / 下载硬件诊断报告',
        value: '支持导出结构化 Markdown (.md) 或 JSON (.json) 报告，完整汇总回报率档位、帧抖动、五键微动防抖状态与滚轮编码器结论，全程零上传离线可用',
      },
    ],
  },
  ja: {
    summary:
      'PointerEvent.getCoalescedEvents() により 125Hz〜8000Hz の実測マウス ポーリングレートをオシロスコープ表示し、5ボタン（左・右・中央・戻るX1・進むX2）のチャタリング（二重クリック）とホイールエンコーダーの逆戻り異常をブラウザ単体で精密診断できるローカルツールです。',
    specs: [
      {
        label: '125Hz〜8000Hz ポーリングレート＆波形表示',
        value: 'Coalesced Events の生ハードウェア入力（フレーム同期との比較トグル付）を取得し、60fps Canvas 波形・ピーク/1秒平均 Hz・平均間隔・ジッター (σ ms)・安定性分布・ハードウェア帯域バッジをリアルタイム表示',
      },
      {
        label: '5ボタン マイクロスイッチ チャタリング検査',
        value: '右クリックメニューと中クリック自動スクロールを抑止したテストエリアと連動 SVG マウス図で、LMB/RMB/MMB/X1/X2 のチャタリング（閾値 40〜150ms 調整可）・押下時間・PASS/SUSPECT/FAULT 判定・時系列ログを記録',
      },
      {
        label: 'ホイールエンコーダー 逆戻りスパイク検出',
        value: 'ページスクロールを固定した専用ゾーンで上下・合計ノッチ数を計測し、一方向への連続スクロール中に 120ms 以内で発生する逆方向スパイク異常を自動検出',
      },
      {
        label: 'Markdown / JSON 診断レポート出力',
        value: 'ポーリング帯域・ジッター・各ボタンのチャタリング検査結果・ホイール健全性をまとめた診断レポートを、完全オフラインでワンクリックコピーまたはダウンロード可能',
      },
    ],
  },
}

export default guide
