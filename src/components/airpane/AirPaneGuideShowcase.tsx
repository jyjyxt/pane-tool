import {
  ClipboardCheck,
  FolderTree,
  Globe,
  HardDrive,
  PenTool,
  Radio,
  ShieldCheck,
  Sparkles,
  Wifi,
  Zap,
} from 'lucide-react'
import { ToolBadge, ToolPanel } from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

interface GuideCopy {
  quickstartEyebrow: string
  quickstartTitle: string
  quickstartBadge: string
  steps: ReadonlyArray<{
    num: string
    tag: string
    title: string
    desc: string
  }>
  highlightsEyebrow: string
  highlightsTitle: string
  highlightsBadge: string
  highlights: ReadonlyArray<{
    icon: 'radar' | 'globe' | 'folder' | 'shield' | 'pipeline' | 'peripheral'
    tag: string
    title: string
    desc: string
  }>
  recipesEyebrow: string
  recipesTitle: string
  recipes: ReadonlyArray<{
    scenario: string
    how: string
  }>
}

const GUIDE_SHOWCASE_COPY: Record<LocaleId, GuideCopy> = {
  en: {
    quickstartEyebrow: '10-Second Quick Start',
    quickstartTitle: '3 Ways to Connect & Transfer at Full Speed',
    quickstartBadge: 'ZERO INSTALL',
    steps: [
      {
        num: '01',
        tag: 'SAME WI-FI · ZERO QR',
        title: 'Open on Both Devices → Tap Avatar or Drop Directly',
        desc: 'Open panetool.com/airpane on both devices on the same Wi-Fi. They appear automatically in the Nearby Radar above — click to pair in 1 tap, or drag files/folders straight onto the peer card to auto-connect and beam in one motion.',
      },
      {
        num: '02',
        tag: 'DIFFERENT NETWORK · 4G/5G',
        title: 'Scan QR or Type 6-Char Code Across Networks',
        desc: 'Not on the same Wi-Fi? Scan the QR code with your phone camera (or type the 6-character code). AirPane punches a direct encrypted WebRTC P2P tunnel across Wi-Fi and 4G/5G with 0 bytes stored on any server.',
      },
      {
        num: '03',
        tag: '100× POWER WORKFLOW',
        title: 'Turn On Direct Save, Trust Device, or 1-Tap Tool Lanes',
        desc: 'Grant a local Direct Save Folder (Chrome/Edge) to stream multi-GB folders straight to disk, click Trust Device for zero-prompt auto-accept, press Cmd/Ctrl+V anywhere to paste-beam, or route phone photos straight into OCR / AI Cutout.',
      },
    ],
    highlightsEyebrow: 'Free AirDrop, Snapdrop & LocalSend Alternative',
    highlightsTitle: '6 Built-In Superpowers (Nothing to Install)',
    highlightsBadge: 'AIRDROP + PAIRDROP + LOCALSEND ALT',
    highlights: [
      {
        icon: 'radar',
        tag: 'ZERO-QR RADAR',
        title: 'Same-Wi-Fi Auto-Discovery & Drop-on-Avatar',
        desc: 'Devices on the same Wi-Fi find each other automatically with editable nicknames (raw IPs are never stored). Drop files or folders onto a peer card to connect and send in one gesture.',
      },
      {
        icon: 'globe',
        tag: 'IPHONE · ANDROID · PC',
        title: 'Send Full-Quality Photos & Files Across Any OS',
        desc: 'Send files from iPhone or Android to Windows, Mac, or Linux in any browser — no app install and no photo/video compression. Same Wi-Fi runs at full LAN speed; different networks connect directly via STUN.',
      },
      {
        icon: 'folder',
        tag: 'FOLDERS & BIG FILES',
        title: 'Folder Tree Transfer, Direct Disk Stream & 1-Click ZIP',
        desc: 'Drag or pick entire nested folders with relative paths preserved. Desktop Chrome/Edge can stream directly to a chosen local folder with near-zero RAM; multi-file batches also download as a structured .zip.',
      },
      {
        icon: 'shield',
        tag: 'CONTROL & SPEED',
        title: 'Accept/Decline Gate, Trusted Devices & Auto-Copy',
        desc: 'Review incoming file lists and sizes before accepting, or star frequent devices for instant auto-accept. Toggle Quick Save for automatic download and Auto-Copy so incoming text goes straight to Cmd/Ctrl+V.',
      },
      {
        icon: 'pipeline',
        tag: '100× PIPELINE',
        title: 'Send Straight Into OCR, AI Cutout, Privacy Mask & PDF Tools',
        desc: 'Transferring is just step one: pick a 1-tap target lane when shooting on phone so documents fly straight into Desktop OCR, Background Remover, AI Privacy Airlock, or PDF Signer without manual save/re-upload.',
      },
      {
        icon: 'peripheral',
        tag: 'HARDWARE + RESUME',
        title: 'Live Phone Signature Pad, Wireless Scanner & Auto-Resume',
        desc: 'Switch modes to sign PDFs smoothly with your finger or scan barcodes into your PC continuously. 15-minute auto-reconnect and 24-hour IndexedDB checkpoints resume interrupted transfers automatically.',
      },
    ],
    recipesEyebrow: 'Power-User Recipes',
    recipesTitle: 'High-Efficiency Everyday Shortcuts',
    recipes: [
      {
        scenario: 'Snap a paper receipt or slide on phone → editable text on PC',
        how: 'Select the "OCR" lane on phone → tap "Snap Document / Photo" → desktop automatically opens Local OCR with extracted text ready to copy.',
      },
      {
        scenario: 'Send a 2 GB video or whole project folder without memory spikes',
        how: 'On desktop Chrome/Edge, click "Direct Save Folder" once → drop the folder on the sender → chunks stream directly to disk with nested subfolders recreated.',
      },
      {
        scenario: 'Share links, 2FA codes, or screenshots between phone & PC in 1 second',
        how: 'Enable "Auto-copy text" on the receiving PC, or press Cmd/Ctrl+V anywhere on this page to beam clipboard screenshots and text instantly.',
      },
      {
        scenario: 'Keep transferring while using other PaneTool utilities',
        how: 'Navigate anywhere in PaneTool while connected — your P2P tunnel stays alive in the bottom-right floating pill, which also accepts drag-and-drop files and folders.',
      },
    ],
  },
  'zh-CN': {
    quickstartEyebrow: '10 秒极速上手',
    quickstartTitle: '3 种方式秒连互传 · 越用越顺手',
    quickstartBadge: '零安装即开即用',
    steps: [
      {
        num: '01',
        tag: '同 Wi-Fi · 免扫码',
        title: '两端打开本页 → 点头像秒连，或把文件直接拖到头像上',
        desc: '手机和电脑连同一 Wi-Fi 打开 panetool.com/airpane，上方「附近设备雷达」会自动互相发现。点一下对方卡片即连，甚至可以把文件/整个文件夹直接拖到头像上松手——自动建连并开始发送！',
      },
      {
        num: '02',
        tag: '不同网络 · 4G/5G 跨网',
        title: '扫码或输入 6 位码 · 跨网也能端到端直传',
        desc: '不在同一 Wi-Fi 也没关系：手机相机扫二维码或输入 6 位码即可建立端到端加密 WebRTC 通道，同网走局域网满速、跨网自动 STUN 打洞直传，文件 0 字节经过服务器。',
      },
      {
        num: '03',
        tag: '100× 效率全开',
        title: '开启流式落盘 / 信任设备 / 一键直达工具流水线',
        desc: '桌面 Chrome/Edge 可选定「直写本地文件夹」流式落盘多 GB 大文件；星标「信任此设备」以后免确认直收；随时按 Cmd/Ctrl+V 粘贴秒传截图；手机拍照还能 1 秒直达电脑 OCR / AI 抠图。',
      },
    ],
    highlightsEyebrow: '为什么比传统快传工具更顺手',
    highlightsTitle: 'AirPane 6 大核心优势（免装 App · 不止于传文件）',
    highlightsBadge: '融合 PairDrop + LocalSend + 工具链',
    highlights: [
      {
        icon: 'radar',
        tag: '同网雷达 · 免扫码',
        title: '附近设备自动发现 & 拖到头像一步直传',
        desc: '同 Wi-Fi 下自动发现彼此，支持自定义友好昵称（服务端绝不保存原始 IP）；直接把文件或文件夹拖到对方头像卡片上，自动连接并立刻开传。',
      },
      {
        icon: 'globe',
        tag: '零安装 · 可跨网',
        title: '全平台浏览器打开即用 · 局域网满速 + 跨网直连',
        desc: 'Mac / Windows / Linux / iOS / Android 通吃，借用别人电脑或公司受限电脑无需装客户端。同 Wi-Fi 跑局域网直连，不同 Wi-Fi 与 4G/5G 也能直接打洞互传。',
      },
      {
        icon: 'folder',
        tag: '整文件夹 · 大文件',
        title: '保留目录树直传 · 桌面流式落盘 & 一键打包 ZIP',
        desc: '支持拖放或选择整个嵌套文件夹并还原目录结构。桌面 Chrome/Edge 开启「直写本地文件夹」后边收边写硬盘、几乎不吃内存；多文件/文件夹也支持一键打包 .zip 下载。',
      },
      {
        icon: 'shield',
        tag: '安全可控 · 极速收发',
        title: '接收前先确认 · 信任设备 · Quick Save · 自动复制',
        desc: '对方发文件前可先看文件名与大小选择接收/拒收；信任常用设备后自动免确认直收；开启 Quick Save 自动保存、开启「收到文字自动复制」直接 Cmd/Ctrl+V 粘贴。',
      },
      {
        icon: 'pipeline',
        tag: '100× 工具闭环',
        title: '传完无需再上传：直通 OCR / AI 抠图 / 隐私打码 / PDF 签名',
        desc: '手机发送前点一下捷径标签，拍完发票/合同/商品图后，电脑端自动打开本地 OCR、AI 抠图、隐私气闸舱或 PDF 签名——省去「保存→找文件→打开网站→再上传」全套步骤。',
      },
      {
        icon: 'peripheral',
        tag: '硬件副屏 · 断点续传',
        title: '手机变身实时手写签名板 & 无线扫码枪 · 断网自动续传',
        desc: '切到对应模式即可用手机屏幕流畅签字实时同步电脑，或连续扫描条码/二维码传回表格；锁屏/切网 15 分钟内免扫码自动重连，未传完文件 24 小时内自动断点续传。',
      },
    ],
    recipesEyebrow: '高手效率秘籍',
    recipesTitle: '4 个立刻省下 90% 时间的真实玩法',
    recipes: [
      {
        scenario: '手机拍纸质合同 / PPT → 电脑直接拿到可编辑文字',
        how: '手机端选中「本地 OCR」捷径 → 点「拍照扫描发送」→ 电脑端自动弹出 OCR 识别结果，直接复制使用。',
      },
      {
        scenario: '互传几 GB 视频或整个素材文件夹，担心浏览器内存爆掉',
        how: '电脑 Chrome/Edge 先点一次「直写本地文件夹」授权目录 → 发送方拖入整个文件夹 → 分片直接流式写入硬盘并自动建好子目录。',
      },
      {
        scenario: '手机电脑之间 1 秒同步验证码、链接、提示词和截图',
        how: '接收端打开「收到文字自动复制」；发送端在本页任意位置按 Cmd/Ctrl+V 直接粘贴截图或文字即可秒发。',
      },
      {
        scenario: '边用 PaneTool 里的其他工具边随时传文件',
        how: '连上虫洞后随意切换站内任意工具，连接会保存在右下角悬浮胶囊中——把任意文件或文件夹拖到胶囊上即可直接发给手机。',
      },
    ],
  },
  ja: {
    quickstartEyebrow: '10 秒クイックスタート',
    quickstartTitle: '3 ステップで最速接続＆フル活用',
    quickstartBadge: 'インストール不要',
    steps: [
      {
        num: '01',
        tag: '同一 Wi-Fi · QR 不要',
        title: '両端末で開くだけ → タップ接続／アイコンへ直接ドロップ',
        desc: '同じ Wi-Fi で panetool.com/airpane を開くと上のレーダーに自動表示。ワンタップ接続に加え、ファイルやフォルダを相手カードへ直接ドロップすれば自動接続して即送信します。',
      },
      {
        num: '02',
        tag: '別ネットワーク · 4G/5G',
        title: 'QR スキャンまたは 6 桁コードで回線を超えて直結',
        desc: '別 Wi-Fi や 4G/5G 間でも QR または 6 桁コードで暗号化 WebRTC P2P を確立。ファイル本体はサーバーに 0 バイトも保存されません。',
      },
      {
        num: '03',
        tag: '100× パワーワークフロー',
        title: '直接保存フォルダ・端末信頼・ツール直行パイプラインを活用',
        desc: 'PC 版 Chrome/Edge なら「直接保存フォルダ」で大容量フォルダを低メモリ直書込。「端末を信頼」で自動承認、Cmd/Ctrl+V でスクショ即送信、スマホ撮影から PC の OCR へ直行できます。',
      },
    ],
    highlightsEyebrow: '従来の転送ツールとの違い',
    highlightsTitle: 'AirPane 6 つの強み（アプリ不要・転送のその先まで）',
    highlightsBadge: 'PAIRDROP + LOCALSEND + ツール連携',
    highlights: [
      {
        icon: 'radar',
        tag: 'QR 不要レーダー',
        title: '同一 Wi-Fi 自動検出＆アバター直接ドロップ送信',
        desc: '同じ Wi-Fi の端末を自動検出し、自由に端末名を設定可能（生 IP は非保存）。相手カードにファイルやフォルダを落とすだけで接続から送信まで完了します。',
      },
      {
        icon: 'globe',
        tag: 'アプリ不要 · 越境直結',
        title: '全 OS ブラウザ対応・LAN 最速＆別回線 P2P 直結',
        desc: 'Mac / Windows / Linux / iOS / Android でソフト不要。同一 Wi-Fi はローカル最速、別回線や 4G/5G でも STUN で直接接続します。',
      },
      {
        icon: 'folder',
        tag: 'フォルダ＆大容量',
        title: '階層保持フォルダ転送・直接ディスク書込＆一括 ZIP',
        desc: 'フォルダ丸ごとのドラッグ＆選択に対応。Chrome/Edge では選んだフォルダへ直接ストリーミング書込でき、複数ファイルは階層付き .zip で一括保存できます。',
      },
      {
        icon: 'shield',
        tag: '安心承認＆自動化',
        title: '受信前の承認／拒否・信頼端末・Quick Save・自動コピー',
        desc: '受信前にファイル一覧とサイズを確認可能。よく使う端末を信頼登録すれば自動承認、Quick Save で自動保存、テキスト受信時の自動コピーにも対応します。',
      },
      {
        icon: 'pipeline',
        tag: '100× ツール直結',
        title: '保存・再アップロード不要：OCR / AI 切抜 / 黒塗り / PDF 署名へ直行',
        desc: '送信時にワンタップで送り先ツールを指定すれば、スマホで撮った書類や商品画像が PC 側のローカル OCR や AI 背景切抜きで即開きます。',
      },
      {
        icon: 'peripheral',
        tag: '周辺機器化＆再開',
        title: '手書き署名パッド・無線スキャナー＆15 分自動再接続',
        desc: 'スマホを PDF 手書き署名パッドや連続バーコードスキャナーとして利用可能。スリープや回線断でも自動再接続し、未完了転送は途中から自動再開します。',
      },
    ],
    recipesEyebrow: '時短テクニック',
    recipesTitle: '今すぐ使える 4 つの実践ワザ',
    recipes: [
      {
        scenario: '紙の書類やスライドをスマホ撮影 → PC で即テキスト化',
        how: 'スマホ側で「OCR」を選択して撮影送信するだけで、PC のローカル OCR が自動で開きます。',
      },
      {
        scenario: '数 GB の動画や制作フォルダをメモリ圧迫なしで転送',
        how: 'PC 版 Chrome/Edge で「直接保存フォルダ」を指定してから受信すると、サブフォルダごとディスクへ直接書き込まれます。',
      },
      {
        scenario: 'URL・認証コード・スクショを 1 秒で PC へ送る',
        how: '受信側で「テキスト自動コピー」をオンにし、送信側では画面どこでも Cmd/Ctrl+V で即送信できます。',
      },
      {
        scenario: 'PaneTool の他ツールを使いながらバックグラウンド転送',
        how: '接続中は画面右下のフローティングピルが常駐。どのページからでもファイルやフォルダをピルへドロップ送信できます。',
      },
    ],
  },
}

function HighlightIcon({ kind }: { kind: GuideCopy['highlights'][number]['icon'] }) {
  switch (kind) {
    case 'radar':
      return <Wifi className="h-4 w-4" />
    case 'globe':
      return <Globe className="h-4 w-4" />
    case 'folder':
      return <FolderTree className="h-4 w-4" />
    case 'shield':
      return <ShieldCheck className="h-4 w-4" />
    case 'pipeline':
      return <Sparkles className="h-4 w-4" />
    case 'peripheral':
      return <PenTool className="h-4 w-4" />
  }
}

export function AirPaneGuideShowcase() {
  const copy = useLocalizedCopy(GUIDE_SHOWCASE_COPY)

  return (
    <div className="space-y-5">
      {/* 1. 3-Step Quick Start */}
      <ToolPanel
        eyebrow={copy.quickstartEyebrow}
        title={copy.quickstartTitle}
        actions={
          <ToolBadge tone="accent">
            <Zap className="h-3 w-3" />
            <span>{copy.quickstartBadge}</span>
          </ToolBadge>
        }
      >
        <div className="grid gap-3 md:grid-cols-3">
          {copy.steps.map((step) => (
            <div
              key={step.num}
              className="flex flex-col justify-between gap-2 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3.5"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="pt-mono text-lg font-extrabold text-[var(--pt-accent)]">
                    {step.num}
                  </span>
                  <span
                    className="border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-2 py-0.5 pt-mono text-[0.68rem] font-bold tracking-wider text-[var(--pt-ink-muted)] uppercase"
                    style={{ borderRadius: 'var(--pt-radius-pill)' }}
                  >
                    {step.tag}
                  </span>
                </div>
                <h3 className="pt-display text-sm font-bold leading-snug text-[var(--pt-ink)]">
                  {step.title}
                </h3>
                <p className="text-xs leading-relaxed text-[var(--pt-ink-soft)]">
                  {step.desc}
                </p>
              </div>
            </div>
          ))}
        </div>
      </ToolPanel>

      {/* 2. 6 Core Superpowers */}
      <ToolPanel
        eyebrow={copy.highlightsEyebrow}
        title={copy.highlightsTitle}
        actions={
          <ToolBadge tone="success">
            <Radio className="h-3 w-3" />
            <span>{copy.highlightsBadge}</span>
          </ToolBadge>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {copy.highlights.map((item) => (
            <div
              key={item.title}
              className="space-y-2 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] p-3.5 transition-colors hover:border-[var(--pt-accent)]"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="pt-mono text-[0.68rem] font-bold tracking-wider text-[var(--pt-accent)] uppercase">
                  {item.tag}
                </span>
                <div className="flex h-7 w-7 shrink-0 items-center justify-center border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] text-[var(--pt-accent)]">
                  <HighlightIcon kind={item.icon} />
                </div>
              </div>
              <h3 className="pt-display text-sm font-bold leading-snug text-[var(--pt-ink)]">
                {item.title}
              </h3>
              <p className="text-xs leading-relaxed text-[var(--pt-ink-soft)]">
                {item.desc}
              </p>
            </div>
          ))}
        </div>
      </ToolPanel>

      {/* 3. Everyday High-Efficiency Recipes */}
      <ToolPanel
        eyebrow={copy.recipesEyebrow}
        title={copy.recipesTitle}
        actions={
          <div className="hidden items-center gap-1.5 sm:flex">
            <ToolBadge tone="neutral">
              <HardDrive className="h-3 w-3" />
              <span>FS Stream</span>
            </ToolBadge>
            <ToolBadge tone="neutral">
              <ClipboardCheck className="h-3 w-3" />
              <span>Cmd+V</span>
            </ToolBadge>
          </div>
        }
      >
        <div className="grid gap-2.5 md:grid-cols-2">
          {copy.recipes.map((recipe, idx) => (
            <div
              key={recipe.scenario}
              className="flex items-start gap-3 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-3.5 py-3"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              <span className="mt-0.5 shrink-0 pt-mono text-xs font-bold text-[var(--pt-accent)]">
                #{idx + 1}
              </span>
              <div className="min-w-0 space-y-1">
                <div className="text-xs font-bold text-[var(--pt-ink)]">{recipe.scenario}</div>
                <p className="text-xs leading-relaxed text-[var(--pt-ink-soft)]">{recipe.how}</p>
              </div>
            </div>
          ))}
        </div>
      </ToolPanel>
    </div>
  )
}
