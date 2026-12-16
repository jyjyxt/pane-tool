import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Interactive CSPRNG blind box, golden egg, treasure chest, and lucky envelope raffle board. Configure 6 to 25 numbered boxes with custom prize counts and Grand Prize tiers, enable optional host peek, play Web Audio reveal sounds, and export timestamped CSV or Markdown audit logs.',
    specs: [
      {
        label: 'CSPRNG Fisher-Yates Grid Shuffle',
        value: 'Distributes prizes and empty slots fairly across 6, 9, 12, 16, 20, or 25 numbered boxes using crypto.getRandomValues()',
      },
      {
        label: '4 Event Themes & Grand Prize Tiers',
        value: 'Switch instantly between Blind Box, Golden Egg, Treasure Chest, and Lucky Envelope with ! Grand Prize highlights and remaining counters',
      },
      {
        label: 'Host Peek & Reveal-All Controls',
        value: 'Toggle discreet host preview before clicks or reveal the entire grid at once after an event wraps up',
      },
      {
        label: 'Web Audio Chimes & Audit Log',
        value: 'Synthesizes distinct grand-prize fanfares locally and records every box reveal for CSV or Markdown export',
      },
    ],
  },
  'zh-CN': {
    summary:
      '基于加密随机洗牌的互动盲盒、砸金蛋、神秘宝箱与新春红包抽奖板：支持 6–25 格自定义数量、奖品份数（奖品 * 3）与 ! 特等奖标注、主持人透视开关、本地合成开奖音效以及 CSV/Markdown 审计榜单导出。',
    specs: [
      {
        label: 'CSPRNG 加密洗牌布局',
        value: '使用 crypto.getRandomValues() 执行 Fisher-Yates 洗牌，公平分配 6/9/12/16/20/25 个编号格子与空盒',
      },
      {
        label: '4 套主题容器与特等奖分级',
        value: '支持潮玩盲盒、幸运金蛋、神秘宝箱与新春红包切换，行首加 ! 自动高亮特等奖并实时统计剩余大奖数',
      },
      {
        label: '主持人透视与一键全开',
        value: '支持主持人预览底牌及活动结束时一键揭晓全部格子，适配年会、课堂与直播互动场景',
      },
      {
        label: '开奖音效与流水导出',
        value: '本地 Web Audio 区分大奖/普通/空盒提示音，完整记录开盒顺序与时间，支持复制 Markdown 或导出 CSV',
      },
    ],
  },
  ja: {
    summary:
      '暗号乱数シャッフルで動くブラインドボックス・金の卵・宝箱・お年玉袋の抽選ボード。6〜25枠のグリッド設定、景品個数や特賞 (!) マーク、司会者プレビュー、Web Audio 効果音、CSV／Markdown 履歴書き出しに対応します。',
    specs: [
      {
        label: 'CSPRNG Fisher-Yates シャッフル',
        value: 'crypto.getRandomValues() により6〜25個の番号枠へ景品とハズレ枠を公平にランダム配置',
      },
      {
        label: '4種のデザイン＆特賞カウンター',
        value: 'ブラインドボックス・金の卵・宝箱・お年玉袋を即時切替し、残り特賞数と開封状況をリアルタイム表示',
      },
      {
        label: '司会者プレビュー＆一括開封',
        value: '進行役だけ中身を確認できるプレビュー切替や、終了時の全オープンボタンを搭載',
      },
      {
        label: 'ローカル効果音＆抽選ログ出力',
        value: '特賞ファンファーレを含む Web Audio 効果音に加え、開封順ログを Markdown コピー・CSV 出力可能',
      },
    ],
  },
}

export default guide
