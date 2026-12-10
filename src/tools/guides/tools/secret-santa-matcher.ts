import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Generate fair, constraint-aware Secret Santa gift exchanges offline. Add mutual or one-way exclusion pairs, enforce single giant gift loops with zero self-matches, and distribute private slip codes participants can decode locally without organizers peeking.',
    specs: [
      {
        label: 'Constraint-Aware Derangement',
        value: 'Solves valid random matchings with zero self-assignments and arbitrary mutual or one-way exclusion rules',
      },
      {
        label: 'Single-Loop Option',
        value: 'Optional single Hamiltonian cycle mode prevents awkward 2-person direct swaps',
      },
      {
        label: 'Confidential Slip Codes',
        value: 'Generates individual ss1-... tokens so organizers can distribute assignments without viewing recipients',
      },
      {
        label: 'Built-In Local Decoder',
        value: 'Participants paste their personal slip code into the decoder box to reveal their match privately',
      },
    ],
  },
  'zh-CN': {
    summary:
      '纯本地秘密圣诞老人 / 匿名交换礼物配对器。支持设定情侣或同组「禁止互抽」规则、强制单一大循环（避免两人互抽），并为每位参与者生成独立加密口令码，组织者全程无需偷看即可分发结果。',
    specs: [
      {
        label: '支持任意排除规则',
        value: '自由添加双向或单向禁止互抽规则（如伴侣、直系同事或去年已抽中组合），自动求解无自环错排',
      },
      {
        label: '单一大循环防互换',
        value: '默认开启单一大环模式，确保所有礼物形成完整闭环，杜绝 A 抽 B 且 B 抽 A 的尴尬',
      },
      {
        label: '组织者盲发加密口令',
        value: '每位成员自动生成独立 ss1-... 口令码，组织者可直接复制发送，无需点开查看真实对象',
      },
      {
        label: '参与者自助解码台',
        value: '成员将个人口令粘贴到下方解码台即可本地揭晓送礼对象与预算，全程零服务器参与',
      },
    ],
  },
  ja: {
    summary:
      'カップルや同チームなどの除外ルールに対応したローカル完結のシークレットサンタ抽選ツール。自己当選なしの完全順列・単一サイクル強制に加え、主催者が中身を見ずに配布できる秘密コード機能を備えます。',
    specs: [
      {
        label: '除外ペア対応の公平抽選',
        value: '双方向・片方向の引き当て禁止ルールを守りつつ Web Crypto 乱数で完全順列を探索',
      },
      {
        label: '単一ループ強制モード',
        value: '2人同士の直接交換を防ぎ、全員が1つの大きな輪になるプレゼント交換を生成可能',
      },
      {
        label: '中身非公開の秘密コード',
        value: '各参加者向けの ss1-... トークンを生成し、主催者が相手を見ずに個別配布できます',
      },
      {
        label: '内蔵復号ボックス',
        value: '参加者は受け取った秘密コードを復号欄へ貼るだけで自分の担当相手を確認可能',
      },
    ],
  },
}

export default guide
