import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Purpose-built local privacy studio for WeChat, LINE, and Telegram chat screenshots. Runs instant pixel-level structure analysis to locate avatars, top contact/group headers, group nicknames, and phone status bars in milliseconds — clustering identical avatars by speaker so anonymous Role Badges or Emoji stickers keep multi-person conversations readable, plus optional local OCR & QR deep scan, interactive split-curtain comparison, one-click clipboard copy, and automatic EXIF stripping.',
    specs: [
      {
        label: 'Instant Chat Structure Detection (WeChat · LINE · Telegram)',
        value:
          'Automatically locates left/right avatar columns, top contact or group titles, group sender nicknames, and optional phone status bars across light/dark modes and long scrolling screenshots',
      },
      {
        label: 'Per-Speaker Avatar Clustering & Role Stickers',
        value:
          'Groups identical avatars into consistent speakers (Me, Speaker A, B, C...) so replacing avatars with Role Badges or Emoji stickers keeps conversations easy to follow',
      },
      {
        label: 'Interactive Split Curtain & Direct Manipulation',
        value:
          'Drag the live Before/After split curtain to verify zero leaks, click any box to toggle, drag to reposition or resize corners, or draw custom privacy boxes freely',
      },
      {
        label: 'Progressive Local OCR, QR Scan & Clean Export',
        value:
          'Optional in-browser OCR + QR scan catches phones, @handles, transfer amounts, emails, cards, and custom keywords; exports and copies clean EXIF-free PNG, JPEG, or WebP locally',
      },
    ],
  },
  'zh-CN': {
    summary:
      '专为微信、LINE、Telegram 聊天截图打造的纯本地隐私自动打码工作室：无需等待重型模型，毫秒级完成头像列、顶部联系人/群名、群成员昵称与状态栏的结构定位，并自动将相同头像归类为同一发言人，一键替换为统一「角色字母标徽」或「Emoji 贴纸」；同时支持前后拉帘实时对比、点选/拖拽/缩放微调、本地 OCR + 二维码深度扫敏感词、一键复制图片与导出自动剥离 EXIF。',
    specs: [
      {
        label: '微信 / LINE / Telegram 毫秒级结构识别',
        value:
          '自动适配浅色、暗黑主题及长截图，精准框出左右头像列、顶部联系人/群名、群聊昵称与手机顶部状态栏',
      },
      {
        label: '同发言人自动归类与匿名角色头像',
        value:
          '按头像视觉指纹自动合并同一位群成员（Me / A / B / C…），换上角色标徽或 Emoji 贴纸后发帖分享依然分得清谁在说话',
      },
      {
        label: '前后拉帘对比 + 画布直接操控',
        value:
          '支持拖动中间拉帘逐行核对打码效果、按住偷看原图、轻点开关任意框、拖动移动与拉角缩放，以及自由补框与 Cmd/Ctrl+Z 撤销',
      },
      {
        label: '本地 OCR 敏感词扫描 + 无痕复制导出',
        value:
          '按需启用本地 OCR 与二维码检测捕获手机号、@账号、转账金额、邮箱与自定义黑名单词，一键复制或导出已剥离 EXIF 的高清图片',
      },
    ],
  },
  ja: {
    summary:
      'LINE・WeChat・Telegram のトーク画面スクショに特化した完全ローカル自動プライバシー加工スタジオ。アイコン列・上部タイトル・グループ送信者名・ステータスバーをミリ秒単位で自動検出し、同じアイコンを発言者ごとにグルーピングしてロール記号や絵文字スタンプへ差し替え可能。分割比較スライダー・直接ドラッグ調整・ローカルOCR＆QRスキャン・クリップボードコピー・EXIF自動削除に対応します。',
    specs: [
      {
        label: 'LINE・WeChat・Telegram 構造の高速自動検出',
        value:
          'ライト／ダークモードや縦長スクショにも対応し、アイコン・上部タイトル・送信者名・ステータスバーを即座に自動特定',
      },
      {
        label: '同一発言者グルーピング＆匿名アイコン置換',
        value:
          '同じアイコンを自動判別して統一ロール記号や絵文字スタンプに差し替えるため、匿名化しても会話の流れが分かりやすいまま',
      },
      {
        label: '分割比較カーテン＆直感的な直接編集',
        value:
          'ビフォー／アフターの分割スライダーで漏れを確認でき、クリック切替・位置移動・角ドラッグリサイズ・自由枠追加・Undo に対応',
      },
      {
        label: 'ローカルOCR／QR検出＆EXIF自動除去書き出し',
        value:
          '必要に応じてローカルOCRとQR検出で電話番号・@ID・金額・メール・NGワードも自動マスクし、EXIF無しの画像をコピーまたは保存',
      },
    ],
  },
}

export default guide
