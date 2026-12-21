import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Convert bank statement and invoice PDFs into clean, Excel-safe UTF-8 BOM CSV, TSV, or JSON 100% locally in your browser. Automatically detects Date, Description, Debit, Credit, and Balance columns, merges wrapped descriptions, and audits running balance continuity row by row with zero server uploads.',
    specs: [
      {
        label: 'Zero Financial Data Upload',
        value: 'Runs 100% offline in browser memory via PDF.js — verify zero outgoing requests in DevTools Network tab',
      },
      {
        label: 'Running Balance Continuity Audit',
        value: 'Checks prevBalance + credit - debit = currentBalance on every row and flags discrepancies before bookkeeping import',
      },
      {
        label: 'Visual Column Dividers & Inline Edit',
        value: 'Adjust vertical column split lines visually over Page 1 for unusual bank formats and edit or delete rows inline',
      },
      {
        label: 'Excel & Accounting Ready Export',
        value: 'Download UTF-8 BOM CSV (fixes Excel garbled text), standard CSV for QuickBooks/Xero, JSON, or copy TSV straight to Sheets',
      },
    ],
    steps: [
      'Drop your digital bank statement or invoice PDF (or click Load 2-Page Sample Bank Statement to test immediately).',
      'Review the summary totals (Credits, Debits, Net Cashflow) and check the Balance Audit column for any mismatch warnings.',
      'If your bank uses an unusual layout, toggle Manual visual column dividers to align Date, Description, Debit, Credit, and Balance over Page 1.',
      'Click any cell to fix typos or delete non-transaction rows, then export Excel CSV (UTF-8 BOM), Standard CSV, JSON, or relay to CSV Table Editor.',
    ],
    faq: [
      {
        question: 'Can I really verify that my bank statement is never uploaded to a server?',
        answer: 'Yes. Open your browser DevTools (F12) → Network tab before dropping your PDF, or disconnect Wi-Fi completely after opening this page. Zero bytes of your PDF leave your computer.',
      },
      {
        question: 'How does the Running Balance Audit catch parsing errors?',
        answer: 'Whenever your statement includes a running balance column, the engine checks whether each row’s previous balance plus credit minus debit matches the printed balance within 0.02. Any mismatch is flagged with an amber warning icon showing the expected balance.',
      },
      {
        question: 'Why are there two CSV download buttons (Excel UTF-8 BOM vs Standard CSV)?',
        answer: 'Microsoft Excel often mangles accented, Chinese, or Japanese characters when opening plain UTF-8 CSV files. The Excel CSV button prepends a UTF-8 BOM header so Excel opens every character cleanly on the first click.',
      },
      {
        question: 'What if my bank statement is a scanned image PDF with no selectable text?',
        answer: 'Coordinate-based extraction requires a digital text layer (like statements downloaded directly from online banking). If a scanned PDF has no text layer, the tool alerts you automatically.',
      },
    ],
  },
  'zh-CN': {
    summary:
      '100% 浏览器本地运行的银行对账单与发票 PDF 转 CSV / Excel 工具：绝不上传敏感财务流水。自动识别日期、摘要、支出、收入与余额列，智能合并跨行折行摘要，逐行核验余额连续性防错行，并一键导出 Excel 防乱码 UTF-8 BOM CSV。',
    specs: [
      {
        label: '财务隐私零上传（可断网验证）',
        value: '全部 PDF 坐标提取与表格重建均在浏览器本地内存完成，可开 F12 Network 面板核验零外发请求',
      },
      {
        label: '余额连续性逐行自动审计',
        value: '按「上期余额 + 收入 - 支出 = 当期余额」自动逐行核对，出现偏差立即标黄提醒，防止错行漏行入账',
      },
      {
        label: '可视化列分割线与表内直改',
        value: '遇到小众银行特殊排版时，可直接在第 1 页预览图上拖动列边界线实时重解析，并支持点击单元格修改或删行',
      },
      {
        label: 'Excel 防乱码与多格式导出',
        value: '支持导出带 UTF-8 BOM 的 Excel 防乱码 CSV、标准记账 CSV、JSON、复制 TSV 粘贴到表格，或直接接力到 CSV 清洗器',
      },
    ],
    steps: [
      '拖入网银下载的电子版对账单 PDF（或点击「加载 2 页企业对账单示例」立即体验）。',
      '查看顶部总收入、总支出、净现金流与「余额连续性核验」通过数，排查标黄异常行。',
      '如果银行排版比较特殊，开启「手动可视化列分割线」，对照第 1 页 PDF 拖动 4 条彩色分界线对齐列宽。',
      '在表格中微调或删除多余行后，点击下载 Excel 防乱码 CSV 或直接接力送入数据透视分析。',
    ],
    faq: [
      {
        question: '怎么确认我的银行流水绝对没有被上传到服务器？',
        answer: '你可以在拖入 PDF 前打开浏览器 F12 开发者工具的 Network 面板，甚至直接断开电脑 Wi-Fi 后再拖入转换——全过程零网络请求，完全离线可用。',
      },
      {
        question: '「余额连续性核验」有什么作用？',
        answer: '银行对账单转换最怕漏掉一行或把借贷方向搞反。引擎会自动用上一笔余额加减本笔金额去比对打印余额，只要相差超过 0.02 就会标出预期余额，帮你导入财务软件前 100% 查漏。',
      },
      {
        question: '为什么专门提供「Excel 防乱码 CSV (UTF-8 BOM)」？',
        answer: 'Windows 版 Excel 双击打开普通 UTF-8 CSV 时经常把中文、日文或欧元符号显示成乱码。加上 UTF-8 BOM 头后，Excel 双击打开即可正常显示所有字符。',
      },
      {
        question: '拍照扫描件或图片型对账单能直接转吗？',
        answer: '本工具依赖电子版 PDF 的精确文字坐标（通常直接从网银/信用卡 App 导出的 PDF 均为电子版）。如遇到纯图片扫描件，界面会自动给出提示。',
      },
    ],
  },
  ja: {
    summary:
      '銀行の取引明細や請求書 PDF をブラウザ内だけで安全に CSV / Excel 形式へ変換。日付・摘要・出金・入金・残高列を座標から自動認識し、折り返し摘要を結合、残高の連続性を行ごとに自動検算します。機密財務データの外部送信は一切ありません。',
    specs: [
      {
        label: '完全オフライン・外部送信ゼロ',
        value: 'PDF.js による座標抽出から CSV 変換までブラウザ内で完結。F12 Network タブで通信ゼロを確認可能',
      },
      {
        label: '残高連続性の自動検算',
        value: '前行残高＋入金−出金＝現在残高を全行チェックし、読み取りズレや符号ミスを即座に警告',
      },
      {
        label: '視覚的な列区切りガイド＆直接編集',
        value: '特殊な銀行レイアウトでも 1 ページ目の画像上で列区切り線を調整し、表内でセル編集・行削除が可能',
      },
      {
        label: 'Excel 文字化け防止 CSV 出力',
        value: 'UTF-8 BOM 付き CSV、会計ソフト向け標準 CSV、JSON、スプレッドシート貼付用 TSV に対応',
      },
    ],
    steps: [
      'ネットバンキング等から取得した電子明細 PDF をドロップ（またはサンプル明細を読み込み）。',
      '入金合計・出金合計・残高整合性チェックの結果を確認します。',
      '列ズレが起きる場合は「手動の列区切りガイド」をオンにして 4 本の境界線を調整します。',
      '必要に応じて表内を修正し、Excel 用 UTF-8 BOM CSV または TSV で書き出します。',
    ],
    faq: [
      {
        question: '銀行明細 PDF が本当にサーバーへ送信されないか確認できますか？',
        answer: 'はい。ページを開いた後に Wi-Fi をオフにしても動作しますし、ブラウザの DevTools（Network タブ）で通信ゼロを確認できます。',
      },
      {
        question: '残高整合性チェックでは何を検証していますか？',
        answer: '直前の残高に入出金額を加減した計算値と明細記載の残高を比較し、0.02 以上の誤差がある行に警告アイコンを表示します。',
      },
      {
        question: 'Excel 用 CSV（UTF-8 BOM）と標準 CSV の違いは？',
        answer: 'Excel でそのままダブルクリックして開いた際に日本語や通貨記号が文字化けするのを防ぐため、Excel 用 CSV には先頭に UTF-8 BOM を付与しています。',
      },
      {
        question: 'スキャンした画像 PDF でも変換できますか？',
        answer: '本ツールは電子 PDF のテキスト座標を解析するため、テキスト層のない画像スキャン PDF の場合は自動で警告を表示します。',
      },
    ],
  },
}

export default guide
