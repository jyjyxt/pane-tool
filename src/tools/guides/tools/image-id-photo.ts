import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Creates compliant 300 DPI passport, visa, and ID photos for US (2×2"), UK, EU/Schengen, Japan, Canada, and China specs—with local AI background swap, light dashed cut lines, and exact-scale 4×6" (or Japan L-size) sheets so you can print at CVS/Walgreens/Walmart for ~$0.35 instead of $17.',
    specs: [
      {
        label: 'International 300 DPI Presets',
        value:
          'US 2×2" (600×600 px, 6-up), UK / EU / Schengen / Japan 35×45 mm (8-up), Japan Resume 30×40 mm, Canada 50×70 mm (4-up), CN 1-Inch / Passport / 2-Inch',
      },
      {
        label: 'Background Swap',
        value:
          'One-click official background matching (White, UK Light Gray, ID Blue, ID Red, or custom) via local AI cutout or offline Fast Corner Key',
      },
      {
        label: '4×6" & L-Size Print Sheets',
        value:
          'Exact 300 DPI tiling (1800×1200 px 4×6" or 1500×1051 px Japan L-size) with light dashed scissors cut lines and corner crop ticks',
      },
    ],
    steps: [
      'Choose your passport or visa specification (US 2×2", UK, EU/Schengen, JP, CA, or CN) and upload a front-facing portrait.',
      'Optionally run AI Auto Cutout or Fast Corner Key to match the official background color, then align your eyes and head inside the compliance guide.',
      'Download the 4×6" (or L-size) sheet with light dashed cut lines and print at 100% / Actual Size (disable "Fit to Page" or kiosk "Auto-Crop").',
    ],
    note: 'CRITICAL FOR PHOTO KIOSKS: Always print your 4×6" sheet at 100% / Actual Size and turn off "Fit to Page" or "Auto-Crop" at CVS, Walgreens, Walmart, Boots, or home printers so every photo stays true-to-millimeter.',
    faq: [
      {
        question: 'How do I print US 2×2" passport photos for ~$0.35 at CVS or Walgreens?',
        answer:
          'Select the US 2×2" preset to generate a 1800×1200 px (4×6" @ 300 DPI) sheet with 6 exact 2×2" copies and light dashed cut lines. Order a standard 4×6" glossy/matte print (not a "Passport Photo" package), turn off auto-crop/scaling, and trim along the faint lines.',
      },
      {
        question: 'Is my portrait photo uploaded to any cloud server?',
        answer:
          'Never. Both cropping, AI background removal, and 4×6" sheet generation execute 100% locally inside your browser.',
      },
    ],
  },
  'zh-CN': {
    summary:
      '纯本地 300 DPI 国际标准证件照工作台，完整覆盖美国 2×2"、英国/欧盟申根/日本 35×45mm、加拿大 50×70mm 与一寸/小二寸/二寸规格，内置 AI 换底、淡色虚线裁切线与 4×6 六寸（及日本 L 判）等比冲印排版，自带「100% 勿缩放」防拒收打印提醒。',
    specs: [
      {
        label: '国际 300 DPI 规格',
        value:
          '美国 2×2"（六寸排 6 张）、英国 / 申根 / 日本护照 35×45mm（排 8 张）、日本履历书 30×40mm、加拿大 50×70mm（排 4 张）、中国一寸 / 小二寸 / 二寸',
      },
      {
        label: '智能换底色',
        value: '一键套用官方底色（纯白、英签浅灰、证件蓝、证件红或自定义），支持本地 AI 抠图与离线纯色换底',
      },
      {
        label: '六寸 / L 判排版与裁切线',
        value: '严格锁定 300 DPI 实体毫米尺寸（1800×1200 px / 1500×1051 px），内置淡色虚线裁切线与四角对位标记，白底照也能轻松剪齐',
      },
    ],
    steps: [
      '在顶部快速规格条选择美国 2×2"、英国、申根、日本、加拿大或国内一寸/二寸规格，并上传正面人像照。',
      '按需点击「AI 智能抠图换底」或「纯色背景快速换底」匹配官方底色，配合双色参考线微调头肩比例。',
      '下载 4×6 六寸或日本 L 判排版照，冲印或打印时务必选择「100% 原始尺寸 / 勿缩放」，沿浅灰虚线裁切即可。',
    ],
    note: '冲印防踩坑提醒：无论是在海外 CVS / Walgreens / 便利店自助机，还是国内照相馆/家用打印机，请务必关闭「适应页面」与「自动裁边」，锁定 100% 原尺寸打印。',
    faq: [
      {
        question: '为什么在 CVS / Walgreens 用 4×6 排版照只要 $0.35 而不是 $17？',
        answer:
          '海外药店把“拍护照照服务”定价约 $17，但自助冲印一张标准 4×6 英寸相片仅需约 $0.35。用本工具按 300 DPI 拼好 6 张美国 2×2" 或 8 张 35×45mm 照片并选择原尺寸冲印，即可低成本获得同等合规照片。',
      },
      {
        question: '人像照片和证件照会上传到服务器吗？',
        answer:
          '绝不上传。AI 抠图、裁切与六寸排版全部在您的浏览器本地完成。',
      },
    ],
  },
  ja: {
    summary:
      '米国 2×2インチ・英国/EU/日本パスポート（35×45mm）・履歴書（30×40mm）・カナダ規格に対応した 300 DPI ローカル証明写真メーカー。AI背景変更、白背景でも切りやすい薄い破線カットライン、L判・4×6 実寸面付けに対応します。',
    specs: [
      {
        label: '300 DPI 国際規格',
        value:
          '日本パスポート/マイナンバー（35×45mm）・履歴書（30×40mm）・米国ビザ（2×2インチ）・英国/EUシェンゲン・カナダ（50×70mm）ほか',
      },
      {
        label: '背景変更',
        value: '白・薄グレー・証明青・証明赤・カスタム色（AI切り抜き／オフライン単色置換）',
      },
      {
        label: 'L判・4×6 プリント配置',
        value: 'L判（89×127mm）および 4×6インチ（1800×1200 px）へ実寸最大面数を配置、薄い破線カット線＋角トンボ付き',
      },
    ],
    steps: [
      '上部のクイック規格バーからパスポート・ビザ・履歴書サイズを選び、正面写真をアップロードします。',
      '必要に応じてAI切り抜きで推奨背景色に合わせ、顔位置・目線ガイドに合わせて拡大率と位置を微調整します。',
      'L判または 4×6 シートを保存し、必ず「100%（実寸・拡大縮小なし）」設定で印刷してください。',
    ],
    note: '印刷時の注意：コンビニコピー機や自宅プリンタで「用紙に合わせる」「自動トリミング」がオンだと縮小されて規定外になります。必ず「100% 実寸」で印刷してください。',
  },
}

export default guide
