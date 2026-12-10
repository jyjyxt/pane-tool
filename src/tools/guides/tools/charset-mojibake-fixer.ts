import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Decode garbled text files across UTF-8, GB18030/GBK, Big5, Shift_JIS, EUC-JP, EUC-KR, Windows-1252, and UTF-16 side by side, rescue pasted mojibake strings, and export clean UTF-8 files with optional Excel BOM.',
    specs: [
      {
        label: 'Side-by-Side Charset Comparison',
        value: 'Inspect raw file bytes across 9 major encodings simultaneously with automatic BOM detection and readability scoring',
      },
      {
        label: 'Mojibake String Rescue',
        value: 'Reverse-encodes garbled text (UTF-8/GBK/Shift_JIS misread as Latin-1 or double-encoded UTF-8) and ranks valid recoveries',
      },
      {
        label: 'Clean UTF-8 Export with Optional BOM',
        value: 'Re-export fixed TXT, CSV, SRT, or LOG files as standard UTF-8, with one-click UTF-8 BOM for Excel CSV compatibility',
      },
      {
        label: '100% Local Byte Processing',
        value: 'Uses native browser TextDecoder on raw bytes directly in memory — sensitive logs and CSV files never leave your device',
      },
    ],
  },
  'zh-CN': {
    summary:
      '乱码恢复与文本字符集编码转换工具。支持将本地 TXT/CSV/SRT 等文件在 UTF-8、GB18030/GBK、Big5、Shift_JIS、EUC-KR、UTF-16 之间横向对比解码并导出标准 UTF-8，同时支持粘贴乱码文本逆向修复。',
    specs: [
      {
        label: '多字符集横向对比与自动评分',
        value: '一次性预览 9 种主流编码解码效果，自动识别 BOM 签名并标记非法字节，一眼选中正确编码',
      },
      {
        label: '已乱码文本逆向恢复',
        value: '针对 UTF-8/GBK/Shift_JIS 被按 Latin-1/Windows-1252 误读或双重 UTF-8 编码的乱码，自动枚举候选修复方案',
      },
      {
        label: 'Excel 友好的 UTF-8 BOM 导出',
        value: '一键下载清洗后的 UTF-8 文本，并可勾选附带 UTF-8 BOM 解决 Windows Excel 打开中文 CSV 乱码问题',
      },
      {
        label: '纯浏览器原生字节处理',
        value: '全程基于原生 TextDecoder 本地解析原始字节，无需上传任何私密文档或账单表格',
      },
    ],
  },
  ja: {
    summary:
      'UTF-8・Shift_JIS・EUC-JP・GBK・Big5・EUC-KR・UTF-16 など主要文字コードを一括比較して文字化けファイルを修復・変換できるツールです。貼り付けた文字化け文字列の逆変換復元にも対応します。',
    specs: [
      {
        label: '9種類の文字コード同時比較',
        value: 'ファイルの生バイトを各文字コードで並列デコードし、BOM 検出とスコア評価で最適な候補を自動提示',
      },
      {
        label: '文字化けテキスト逆変換',
        value: 'Latin-1 / Windows-1252 誤解釈や二重 UTF-8 化けした文字列をバイト逆変換して復元候補をランキング表示',
      },
      {
        label: 'BOM 付き UTF-8 出力対応',
        value: '修復後の TXT・CSV・SRT を UTF-8 で保存でき、Excel 用 UTF-8 BOM 付与もワンクリックで切替可能',
      },
      {
        label: '完全ローカル処理',
        value: 'ブラウザ標準の TextDecoder でメモリ内処理するため、社外秘の CSV やログファイルも安全に扱えます',
      },
    ],
  },
}

export default guide
