import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Parse PostgreSQL, MySQL, or SQLite CREATE TABLE DDL locally into an interactive ER schema view, downloadable SVG diagram, Mermaid erDiagram, TypeScript interfaces, Prisma models, and Zod schemas.',
    specs: [
      {
        label: 'Multi-Dialect DDL Parser',
        value: 'Extracts tables, column types, nullable flags, PRIMARY KEY, UNIQUE, and inline or table-level FOREIGN KEY relations',
      },
      {
        label: 'Visual ER Diagram & SVG Export',
        value: 'Displays table cards with PK/FK/UQ badges, relationship cardinality list, and one-click dark-theme SVG diagram download',
      },
      {
        label: 'Mermaid erDiagram Output',
        value: 'Generates clean Mermaid syntax ready to paste into GitHub Markdown, Notion, or Obsidian docs',
      },
      {
        label: 'TypeScript, Prisma & Zod Codegen',
        value: 'Converts SQL columns into typed TypeScript interfaces, Prisma schema models, and Zod validators with optional camelCase',
      },
    ],
  },
  'zh-CN': {
    summary:
      '纯本地解析 PostgreSQL、MySQL、SQLite 的 CREATE TABLE 建表语句，一键生成可视化 ER 实体关系图、可下载 SVG 架构图、Mermaid erDiagram、TypeScript 接口、Prisma 模型与 Zod 校验 Schema。',
    specs: [
      {
        label: '多方言 DDL 离线解析',
        value: '自动提取表结构、字段类型、可空标记、主键 (PK)、唯一约束 (UQ) 及行内/表级外键 (FK) 关系',
      },
      {
        label: '可视化 ER 图与 SVG 导出',
        value: '卡片式直观展示表结构与 N→1 关联关系，并支持导出带外键连线的清晰 SVG 矢量图',
      },
      {
        label: 'Mermaid erDiagram 生成',
        value: '直接输出标准 Mermaid ER 语法，无缝嵌入 GitHub README、飞书、Notion 与 Obsidian',
      },
      {
        label: 'TS / Prisma / Zod 代码生成',
        value: '支持字段自动转 camelCase，同步产出 TypeScript 类型、Prisma Model 与 Zod 运行时校验代码',
      },
    ],
  },
  ja: {
    summary:
      'PostgreSQL / MySQL / SQLite の CREATE TABLE DDL をブラウザ内で解析し、ビジュアル ER 図・SVG 書き出し・Mermaid erDiagram・TypeScript 型・Prisma スキーマ・Zod バリデータを自動生成します。',
    specs: [
      {
        label: 'SQL DDL マルチ方言パーサー',
        value: 'テーブル定義・カラム型・NULL 許容・PK/UNIQUE・インラインおよびテーブルレベルの外部キーを自動抽出',
      },
      {
        label: 'ER 図プレビュー＆SVG 保存',
        value: 'PK/FK バッジ付きテーブルカードとリレーション一覧を表示し、ベクター SVG 図をダウンロード可能',
      },
      {
        label: 'Mermaid erDiagram 出力',
        value: 'GitHub や Notion にそのまま貼れる Mermaid ER 図コードをリアルタイム生成',
      },
      {
        label: 'TS / Prisma / Zod コード生成',
        value: 'camelCase 変換オプション付きで TypeScript interface・Prisma model・Zod schema を一括出力',
      },
    ],
  },
}

export default guide
