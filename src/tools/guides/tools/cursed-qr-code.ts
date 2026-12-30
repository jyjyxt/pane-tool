import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Interactive 40C3-inspired Cursed QR Code Lab: build Dual-Scan Left/Right Split QR codes that decode two different URLs from one image, generate dot-free monochrome hand-drawn Doodle & Handwritten Text QR art, inspect exact ISO/IEC 18004 Reed-Solomon error-correction blocks to place logos safely (or see 9 pixels kill 30% EC), and draw lossless Padding Pixel Art with 0% error budget consumed.',
    specs: [
      {
        label: 'Dual-Scan Split QR',
        value: 'Splits differing modules left/right (or top/bottom) while optimizing a shared QR mask for maximum identical modules and camera lock-on',
      },
      {
        label: 'Monochrome Doodle & Text QR',
        value: 'Packs hand-drawn ink doodles, optional handwritten words, and 1×1 silhouette micro-doodles with zero plain dots while enforcing RS-block scan budgets',
      },
      {
        label: 'Reed-Solomon Block X-Ray',
        value: 'Exact ISO/IEC 18004 codeword zigzag & RS block mapping, live per-block damage meters, 9-pixel kill experiment, and auto-safest Logo finder',
      },
      {
        label: 'Padding Pixel Art',
        value: 'Draws directly inside unused 0xEC/0x11 padding bytes and re-encodes GF(256) Reed-Solomon parity so 0% EC capacity is spent',
      },
      {
        label: 'Riddle QR',
        value: 'Writes a short riddle right inside the QR code in hand-drawn ink while hiding the answer in the scannable payload, complete with built-in riddles and an anti-spoiler toggle',
      },
    ],
    steps: [
      'Choose one of the 5 lab modes: Dual-Scan Split, Doodle & Text, ECC Block X-Ray, Padding Pixel Art, or Riddle QR.',
      'Interact directly on the QR stage (test the angle simulator, draw with mouse/touch, drag the Logo box, or paint padding pixels).',
      'Watch the live local jsQR scanner verify scannability in real time, then copy PNG or download crisp HD PNG / Vector SVG.',
    ],
    note: 'Every mode runs 100% locally in your browser with real ISO/IEC 18004 math and live jsQR decoding.',
    credit: {
      label: 'Inspired by',
      name: '@rebane2001',
      href: 'https://x.com/rebane2001/status/2137634239978033525',
    },
    faq: [
      {
        question: 'How does one QR code scan two completely different links?',
        answer:
          'Both payloads are encoded at the same QR version and optimal shared mask so all finder, timing, alignment, and format modules are identical. Every differing data cell is split vertically (left half = Link A, right half = Link B). Slight left/right angle or horizontal offset causes phone cameras to sample one half consistently across the grid.',
      },
      {
        question: 'Why can just 9 damaged pixels break a 30% error-correction QR code?',
        answer:
          'Larger QR codes split data into multiple independent Reed-Solomon blocks. If all damaged codewords land in the same block and exceed floor(EC_bytes / 2), that single block fails and the whole QR becomes unreadable—even if total damaged area is under 1%. Spreading the exact same damage across blocks keeps it 100% scannable.',
      },
      {
        question: 'How does Padding Pixel Art use 0% error correction?',
        answer:
          'When a URL is shorter than the QR version capacity, the remaining bytes after the 0000 terminator are filler padding bytes ignored by decoders. Modifying those padding pixels and recomputing fresh Reed-Solomon parity codewords makes your pixel art a mathematically valid part of the QR code.',
      },
    ],
  },
  'zh-CN': {
    summary:
      '灵感源自 40C3 演讲的硬核「邪门二维码实验室」：支持制作同一张码左偏/右偏扫出两个不同链接的「左右双面码」、全码零普通黑点的纯黑白「手绘涂鸦与手写文字码」、基于精确 ISO/IEC 18004 规范的「Reed-Solomon 纠错块透视 + 安全放 Logo 定位器」，以及 0% 容错消耗的「Padding 区无损像素画」，全程纯前端运行并附实时 jsQR 解码校验。',
    specs: [
      {
        label: '左右双面码',
        value: '自动搜索最优共享掩码最大化重叠像素，仅劈分差异码元，内置左右视角模拟器与双面实时解码校验',
      },
      {
        label: '手绘涂鸦 / 手写文字码',
        value: '用大/中号黑白手绘线稿、可选手写粗体词与 1×1 迷你剪影拼满全码，彻底零黑点并按 RS 纠错块预算护航秒扫',
      },
      {
        label: 'RS 纠错块透视',
        value: '精确映射每个字节与 Reed-Solomon 纠错块归属，内置「9 像素干废 30% 容错」实验与一键寻找最安全 Logo 位置',
      },
      {
        label: 'Padding 无损画图',
        value: '直接在末尾填充字节画 1-bit 像素画并实时 GF(256) 重算纠错码，图案合法编码、0% 容错消耗',
      },
      {
        label: '谜语码',
        value: '把简短谜面直接手写进二维码图案中，扫码瞬间弹出谜底；内置精选谜语库与防剧透隐藏开关',
      },
    ],
    steps: [
      '在顶部切换五大实验模式：手绘涂鸦码、左右双面码、纠错块透视、Padding 无损画图或谜语码。',
      '直接在二维码画布上互动：拖动视角模拟器、用鼠标/手指涂鸦、拖拽 Logo 框观察各块剩余容错，或在绿色 Padding 区画像素画。',
      '确认顶部的实时 jsQR 解码校验通过后，一键复制图片或导出超清 PNG / 矢量 SVG。',
    ],
    note: '所有 Reed-Solomon 纠错重算、字节坐标映射与 jsQR 实时验证均在浏览器本地完成，零上传、无短链劫持。',
    credit: {
      label: '灵感源自',
      name: '@rebane2001',
      href: 'https://x.com/rebane2001/status/2137634239978033525',
    },
    faq: [
      {
        question: '同一张二维码是怎么做到左边扫出 A、右边扫出 B 的？',
        answer:
          '先把两个链接编码成相同版本与相同最优掩码，让定位角、时序线与格式信息 100% 重合；再把左右不同的数据码元竖着劈两半（左半边属 A、右半边属 B）。手机扫码时稍微偏左或偏右，采样网格就会统一落进左半边或右半边，从而扫出不同链接。',
      },
      {
        question: '为什么 30% 容错的二维码，破坏不到 1% 面积（9 个像素）就会报废？',
        answer:
          'QR 码将数据拆成多个独立的 Reed-Solomon 纠错块。只要破坏集中在同一个块里并超过该块的纠错上限（⌊纠错字节数/2⌋），哪怕其他块完好无损，整张码也会解码失败。用「纠错块透视」挪动 Logo 两格把损耗均摊到不同块，就能立刻恢复秒扫。',
      },
      {
        question: 'Padding 无损画图为什么完全不消耗容错率？',
        answer:
          '网址较短时，结束符（0000）之后存在大量解码器会直接忽略的填充字节。我们在这些填充字节里绘制像素画后，立刻用 GF(256) Reed-Solomon 算法重新计算合法的纠错码，所以图案本身成了完全合规的数据位，容错率 100% 完整保留。',
      },
    ],
  },
  ja: {
    summary:
      '40C3 講演に着想を得たハードコア QR 実験室。1枚で左右から別々の URL を読み取れる「左右デュアルQR」、通常ドットゼロのモノクロ「手描き落書き＆手書き文字QR」、ISO/IEC 18004 準拠の「Reed-Solomon 誤り訂正ブロック透視＆安全なロゴ配置」、そして誤り訂正を一切消費しない「Padding 無劣化ドット絵」をブラウザ内で完結生成できます。',
    specs: [
      {
        label: '左右デュアル QR',
        value: '最適な共通マスクを自動探索して共通セルを最大化し、差分セルのみ左右/上下に分割',
      },
      {
        label: 'モノクロ手描き・文字 QR',
        value: '大小のモノクロ手描きイラストと任意の手書き文字、1×1 シルエットで構成し、通常ドットなしで RS 訂正予算内の読取精度を確保',
      },
      {
        label: 'RS ブロック透視',
        value: '各コードワードの RS ブロック所属を正確に可視化、9px 破壊実験や最適ロゴ位置の自動探索に対応',
      },
      {
        label: 'Padding 無劣化ドット絵',
        value: '未使用パディング領域にドット絵を描き GF(256) で ECC を再計算 — 誤り訂正消費 0%',
      },
      {
        label: 'なぞなぞ QR',
        value: '問題文を QR コード内に手描きし、スマホでスキャンすると答えが現れるなぞなぞ QR を生成（ネタバレ防止トグル付き）',
      },
    ],
    steps: [
      '上部タブから 5 つのモード（手描き落書き・左右デュアル・RS ブロック透視・Padding ドット絵・なぞなぞ QR）を選択します。',
      'QR キャンバス上で直接操作（角度シミュレーター、手描きペン、ロゴ枠ドラッグ、パディング描画）します。',
      '上部のリアルタイム jsQR 読取検証が OK なのを確認し、PNG コピーまたは PNG / SVG で保存します。',
    ],
    note: 'すべてのエンコード・Reed-Solomon 再計算・jsQR 検証はブラウザ内ローカルで完結し、外部送信は一切行いません。',
    credit: {
      label: '着想元:',
      name: '@rebane2001',
      href: 'https://x.com/rebane2001/status/2137634239978033525',
    },
    faq: [
      {
        question: '1枚の QR コードでなぜ左右から違う URL が読み取れるのですか？',
        answer:
          '2つの URL を同じバージョン・共通マスクで生成して機能パターンを完全一致させ、差分セルだけ左右に分割しています。カメラのわずかな左右角度やオフセットでサンプリング点が左半分または右半分に揃うことで別々の結果になります。',
      },
      {
        question: '30% の誤り訂正があるのに 9 ピクセルだけで壊れるのはなぜですか？',
        answer:
          'QR コードは複数の独立した Reed-Solomon ブロックに分割されます。損傷が 1 つのブロックに集中して訂正上限を超えると、全体の面積が 1% 未満でも復号に失敗します。ロゴを数セルずらして複数ブロックへ分散させると安全に読み取れます。',
      },
      {
        question: 'Padding ドット絵が誤り訂正を 0% しか消費しない理由は？',
        answer:
          'URL が短い場合に末尾へ追加されるパディング領域はデコーダに無視されます。そこへ絵を描いた後に GF(256) Reed-Solomon 符号を再計算するため、仕様上完全に正当な QR コードになり訂正能力を消費しません。',
      },
    ],
  },
}

export default guide
