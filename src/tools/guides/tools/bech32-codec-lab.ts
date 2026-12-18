import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Decode, validate, encode, and troubleshoot Bech32 (BIP-173) and Bech32m (BIP-350) strings locally—featuring color-coded HRP/data/checksum anatomy, automatic single-character BCH typo location, Bitcoin SegWit/Taproot address construction, and Nostr NIP-19 TLV inspection.',
    specs: [
      {
        label: 'BIP-173 (Bech32) & BIP-350 (Bech32m) Verification',
        value: 'Automatically identifies Bech32 (const 0x01) vs Bech32m (const 0x2bc830a3), extracts HRP, converts 5-bit groups to Hex/UTF-8, and checks BCH polymod',
      },
      {
        label: 'Single-Character BCH Typo Locator & Auto-Fix',
        value: 'Pinpoints the exact corrupted character index when a checksum fails and offers a one-click auto-repair suggestion',
      },
      {
        label: 'Bitcoin SegWit v0 & Taproot v1 Address Builder',
        value: 'Encodes 20-byte P2WPKH, 32-byte P2WSH (Bech32), and 32-byte Taproot P2TR (Bech32m) witness programs across mainnet, testnet, and regtest',
      },
      {
        label: 'Nostr NIP-19 & age Public Key Inspector',
        value: 'Inspects npub, nsec, note, age public keys, and parses structured TLV tags inside nprofile, nevent, and naddr payloads',
      },
    ],
  },
  'zh-CN': {
    summary:
      '纯本地 Bech32（BIP-173）与 Bech32m（BIP-350）编解码与排错实验室。提供 HRP/分隔符/数据/6位校验和字符着色解剖、BCH 单字拼写错误精准定位与一键修复、比特币 SegWit/Taproot 地址构造以及 Nostr NIP-19 TLV 解析。',
    specs: [
      {
        label: 'BIP-173 与 BIP-350 双标准自动识别校验',
        value: '精准区分 Bech32（常量 0x01）与 Bech32m（常量 0x2bc830a3），自动拆分 HRP 并还原 8-bit Hex 与可打印 UTF-8 载荷',
      },
      {
        label: 'BCH 校验和单字错位定位与一键修复',
        value: '当地址或密钥存在单字符误输时，自动扫描 BCH 伴随式、高亮标出错误字符下标并给出修复后的有效字符串',
      },
      {
        label: 'Bitcoin SegWit / Taproot 地址构造器',
        value: '支持主网/测试网/Regtest，将 20 字节 P2WPKH、32 字节 P2WSH（Bech32）或 Taproot v1（Bech32m）见证程序编码为标准地址',
      },
      {
        label: 'Nostr NIP-19 与 age 公钥深度解析',
        value: '原生支持 npub/nsec/note、age 加密公钥解码，并自动展开 nprofile、nevent、naddr 中的 TLV 结构化字段',
      },
    ],
  },
  ja: {
    summary:
      'BIP-173（Bech32）および BIP-350（Bech32m）文字列をブラウザ内で解析・エンコード。HRP・区切り・データ・6文字チェックサムの色分け表示、BCH 1文字誤字位置の自動特定、Bitcoin SegWit/Taproot 生成、Nostr NIP-19 TLV 展開に対応します。',
    specs: [
      {
        label: 'Bech32 / Bech32m 自動判別＆BCH 検証',
        value: '定数 0x01（Bech32）と 0x2bc830a3（Bech32m）を判別し、HRP 分離と 5bit→8bit Hex/UTF-8 復元を実行',
      },
      {
        label: '1文字誤入力ロケーター＆ワンクリック修復',
        value: 'チェックサム不一致時に誤った文字位置を赤色ハイライトで特定し、正しい候補文字列へ即座に修正',
      },
      {
        label: 'Bitcoin SegWit v0 / Taproot v1 生成',
        value: 'bc / tb / bcrt ネットワーク向けに P2WPKH・P2WSH（Bech32）および Taproot P2TR（Bech32m）アドレスを生成',
      },
      {
        label: 'Nostr NIP-19 ＆ age 公開鍵インスペクタ',
        value: 'npub / nsec / age 鍵のデコードに加え、nprofile / nevent / naddr の TLV タグを分かりやすく一覧化',
      },
    ],
  },
}

export default guide
