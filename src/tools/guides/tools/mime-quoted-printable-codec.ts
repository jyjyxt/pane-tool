import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Encode and decode Quoted-Printable (RFC 2045), MIME Encoded-Word email headers (RFC 2047 =?UTF-8?B/Q?...?=), HTTP Content-Disposition filename* (RFC 5987), and batch-decode raw .eml headers locally with multi-charset support (UTF-8, GBK, Shift_JIS, Big5).',
    specs: [
      {
        label: 'Quoted-Printable (RFC 2045) Codec',
        value: 'Handles =XX escaping, 76-character soft line wraps (=\\n), trailing whitespace protection, and multi-charset decoding',
      },
      {
        label: 'RFC 2047 MIME Header Codec',
        value: 'Encodes and decodes =?charset?B?...?= and =?charset?Q?...?= Subject, From, and To headers across UTF-8, GBK, Shift_JIS, EUC-JP, and Latin-1',
      },
      {
        label: 'RFC 5987 Content-Disposition filename*',
        value: 'Generates cross-browser safe download headers with ASCII fallback filename="..." plus UTF-8\'\' percent-encoded filename*=',
      },
      {
        label: 'Batch .eml Header Inspector',
        value: 'Paste raw email source headers to decode every MIME word and attachment filename in one view',
      },
    ],
  },
  'zh-CN': {
    summary:
      '一站式本地 Quoted-Printable（RFC 2045）、邮件头 MIME 编码（RFC 2047 =?UTF-8?B/Q?）、HTTP 下载文件名 filename*（RFC 5987）编解码与 .eml 邮件头批量还原工具，支持 UTF-8 / GBK / Shift_JIS / Big5 多字符集解码。',
    specs: [
      {
        label: 'Quoted-Printable (RFC 2045) 编解码',
        value: '支持 =XX 转义、76 字符自动软换行（=\\n）、行尾空格保护及多字符集本地解码',
      },
      {
        label: 'RFC 2047 邮件主题与发件人编解码',
        value: '双向转换 =?UTF-8?B?...?= 与 =?UTF-8?Q?...?=，一键还原邮件头中的中文与日文乱码',
      },
      {
        label: 'RFC 5987 下载文件名响应头生成',
        value: '自动输出兼容旧浏览器的 ASCII filename 回退值与标准 filename*=UTF-8\'\'... 完整 Content-Disposition 头',
      },
      {
        label: '.eml 原始邮件头批量还原',
        value: '粘贴原始邮件源码头部即可一次性解析 Subject、From、To 与附件名中的全部编码片段',
      },
    ],
  },
  ja: {
    summary:
      'Quoted-Printable（RFC 2045）、MIME エンコードヘッダ（RFC 2047 =?UTF-8?B/Q?）、HTTP Content-Disposition filename*（RFC 5987）、および .eml 生メールヘッダ一括デコードをブラウザ内で完結。UTF-8 / Shift_JIS / EUC-JP / GBK に対応します。',
    specs: [
      {
        label: 'Quoted-Printable (RFC 2045) 変換',
        value: '=XX エスケープ、76 文字ソフト改行（=\\n）、行末空白の安全な処理に対応',
      },
      {
        label: 'RFC 2047 MIME ヘッダ符号化・復号',
        value: '=?charset?B/Q?...?= 形式の件名・差出人を UTF-8・Shift_JIS・EUC-JP・GBK 等で正確にデコード',
      },
      {
        label: 'RFC 5987 ダウンロードファイル名生成',
        value: '日本語ファイル名でも文字化けしない Content-Disposition: attachment; filename*=UTF-8\'\'... を即生成',
      },
      {
        label: '.eml 生ヘッダ一括解析',
        value: 'メールソースのヘッダをそのまま貼り付けるだけで全フィールドの文字化けを一括復元',
      },
    ],
  },
}

export default guide
