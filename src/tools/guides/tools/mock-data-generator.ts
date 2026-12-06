import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Visual mock dataset builder for developers and QA. Define custom schemas with names, emails, UUIDs, dates, IPs, cities, and prices, then export up to 500 rows as JSON, CSV, SQL, or Markdown.',
    specs: [
      { label: 'Field Types', value: 'UUID v4, Full Name, Email, Phone, Username, Int, Price, Bool, Date, IPv4, City, Company, HEX' },
      { label: 'Export Formats', value: 'Pretty JSON, RFC-safe CSV, SQL INSERT statements & Markdown tables' },
      { label: 'Scale', value: 'Generate 1 to 500 synthetic records instantaneously with file download' },
      { label: 'Privacy', value: '100% synthetic local data — zero external API calls or rate limits' },
    ],
  },
  'zh-CN': {
    summary:
      '面向开发与测试的本地模拟数据生成器。可视化配置姓名、邮箱、UUID、日期、IP、城市、金额等字段结构，一键批量生成最多 500 条 JSON / CSV / SQL / Markdown 数据。',
    specs: [
      { label: '丰富字段', value: 'UUID v4、姓名、邮箱、电话、用户名、整数、金额、布尔、日期、IPv4、城市、公司与色值' },
      { label: '多格式导出', value: '支持格式化 JSON、标准 CSV、SQL INSERT 语句与 Markdown 表格' },
      { label: '批量生成', value: '单次可生成 1–500 条测试记录，支持一键复制或直接下载文件' },
      { label: '纯本地运行', value: '完全离线生成合成测试数据，无 API 额度与隐私担忧' },
    ],
  },
  ja: {
    summary:
      '開発・QA 向けのローカルモックデータ生成器。氏名・メール・UUID・日付・IP・都市・金額などのスキーマを自由に組み、最大 500 件を JSON / CSV / SQL / Markdown で出力できます。',
    specs: [
      { label: 'データ型', value: 'UUID v4、氏名、メール、電話、ユーザー名、整数、金額、真偽値、日付、IPv4、都市、会社、HEX' },
      { label: '出力形式', value: 'JSON、CSV、SQL INSERT 文、Markdown テーブルに対応' },
      { label: '生成件数', value: '1〜500 行をローカルで瞬時に生成し、コピーまたはファイル保存' },
      { label: 'プライバシー', value: '完全オフラインの合成データ生成で外部通信ゼロ' },
    ],
  },
}

export default guide
