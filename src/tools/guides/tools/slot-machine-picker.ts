import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'CSPRNG-powered 3-reel slot machine raffle and combo picker for giveaways, standups, lunch votes, and creative brainstorming. Spin weighted participant lists with left-to-right suspense deceleration to a triple jackpot, or switch to 3-Column Combo Mode with per-reel Hold/Lock switches, Web Audio mechanical chimes, batch draws, and CSV export.',
    specs: [
      {
        label: 'CSPRNG Weighted Raffle Mode',
        value: 'Uses Web Crypto getRandomValues() with optional Name *3 weight syntax and left-to-right reel deceleration ending in a triple-match jackpot',
      },
      {
        label: '3-Column Combo & Per-Reel Hold',
        value: 'Spin 3 independent customizable reels (Who × Action × Place, Cuisine × Method × Side, Feature × Audience × Twist) and lock individual reels between spins',
      },
      {
        label: 'Elimination, Batch & Audio Controls',
        value: 'Toggle no-repeat winner removal, instant vs. animated spins, 5x batch draws, and synthesized Web Audio ratchet clicks and jackpot fanfare',
      },
      {
        label: '100% Local Privacy & CSV Export',
        value: 'All participant lists, random draws, and timestamped audit logs stay strictly in browser memory with one-click copy and CSV download',
      },
    ],
  },
  'zh-CN': {
    summary:
      '基于浏览器加密随机数（CSPRNG）的三滚轮老虎机抽奖与组合选择器，适用于活动抽奖、团队破冰、聚餐决策与创意灵感碰撞。支持带权重名单从左到右逐列减速定格的三连大奖模式，以及可逐列锁定的三列自由组合模式，内置合成音效、批量 5 连抽与 CSV 导出。',
    specs: [
      {
        label: 'CSPRNG 加权抽奖与三连大奖',
        value: '使用 Web Crypto 加密随机数并支持「名称 *3」权重语法，三列滚轮从左到右悬念减速停转并定格同一中奖项',
      },
      {
        label: '三列组合模式与单列锁定',
        value: '独立配置三列滚轮（角色×动作×地点、菜系×做法×配菜、功能×人群×脑洞），支持逐列 Hold 锁定后仅重摇未锁定列',
      },
      {
        label: '去重淘汰、批量连抽与音效开关',
        value: '支持抽中后自动移出防重复、极速直出与动画悬念切换、一键 5 连抽及 Web Audio 合成机械棘轮与中奖音效',
      },
      {
        label: '纯本地运行与 CSV 记录导出',
        value: '所有名单与带时间戳的抽奖历史均保留在当前浏览器内存中，零网络上传，支持一键复制与 CSV 下载归档',
      },
    ],
  },
  ja: {
    summary:
      'CSPRNG 駆動の 3 リールスロット抽選＆コンボピッカー。景品抽選・ランチ決め・アイスブレイク・アイデア発想に対応し、重み付きリストの左から右への減速ジャックポット演出に加え、リール別ホールド機能付き 3 列コンボモード、Web Audio 効果音、5 連抽選、CSV エクスポートを備えます。',
    specs: [
      {
        label: 'CSPRNG 重み付きジャックポット抽選',
        value: 'Web Crypto の getRandomValues() と「項目 *3」重み構文に対応し、3 リールが左から順に減速停止して当選項目で揃います',
      },
      {
        label: '3 列コンボ＆リール個別ホールド',
        value: '3 つの独立リール（誰×行動×場所、料理×調理法×副菜、機能×対象×ひねり）を自由に編集し、好みの列をロックして再回転可能',
      },
      {
        label: '重複除外・5 連抽選・効果音制御',
        value: '当選後の自動除外、即時結果／アニメーション切替、5 回まとめて抽選、Web Audio 合成のクリック音とファンファーレを搭載',
      },
      {
        label: '完全ローカル動作＆CSV エクスポート',
        value: '参加者リストや時刻付き抽選履歴はすべてブラウザ内で完結し、外部送信なしでコピーや CSV ダウンロードが可能です',
      },
    ],
  },
}

export default guide
