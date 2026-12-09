import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Build RFC-compliant DNS SPF (v=spf1) and DMARC (v=DMARC1) email authentication TXT records with provider presets, live 10-DNS-lookup counter, and an offline parser/auditor for SPF, DMARC, and DKIM.',
    specs: [
      {
        label: 'Provider Presets & Lookup Guard',
        value: 'One-click includes for Google Workspace, M365, Resend, SES, SendGrid, Postmark, Mailgun, Cloudflare, and RFC 7208 10-lookup tracking',
      },
      {
        label: 'DMARC Rollout Builder',
        value: 'Configure p=, sp=, pct=, adkim=, aspf=, rua=, and ruf= tags to generate _dmarc TXT records and BIND zone lines',
      },
      {
        label: 'Record Parser & Security Auditor',
        value: 'Paste any existing SPF, DMARC, or DKIM TXT value to inspect every tag, compute an A–F hygiene grade, and flag misconfigurations',
      },
      {
        label: '100% Local & Zero Queries',
        value: 'Draft and audit internal domain email policies offline without exposing your infrastructure to external DNS checkers',
      },
    ],
  },
  'zh-CN': {
    summary:
      '离线构建符合 RFC 标准的 DNS SPF (v=spf1) 与 DMARC (v=DMARC1) 邮件防伪 TXT 记录，内置主流邮局快捷模板、10 次 DNS 查询上限预警，以及已有 SPF / DMARC / DKIM 记录的逐项解析与安全评级。',
    specs: [
      {
        label: '主流发信服务一键勾选',
        value: '内置 Google Workspace、Microsoft 365、Resend、AWS SES、SendGrid、Cloudflare 等模板，并实时统计 RFC 7208 10 次查询上限',
      },
      {
        label: 'DMARC 渐进式策略生成',
        value: '可视化配置 p/sp 策略、pct 抽样比例、DKIM/SPF 对齐模式与 rua/ruf 报告邮箱，输出标准 TXT 与 BIND 记录',
      },
      {
        label: '存量记录解析与安全审计',
        value: '粘贴任意 SPF / DMARC / DKIM 记录，自动拆解每个机制与标签并识别 +all、ptr、超 10 次查询等高危缺陷',
      },
      {
        label: '纯本地离线安全校验',
        value: '所有生成与诊断均在浏览器内完成，无需向第三方网站泄露企业内网发信 IP 与域名结构',
      },
    ],
  },
  ja: {
    summary:
      'RFC 準拠の DNS SPF (v=spf1)・DMARC (v=DMARC1) メール認証 TXT レコードを作成・監査するツール。主要メールサービスのプリセット、10 ルックアップ上限チェック、既存レコード診断に対応。',
    specs: [
      {
        label: '主要サービス対応 SPF ビルダー',
        value: 'Google Workspace・M365・Resend・Amazon SES・SendGrid・Cloudflare などを選択し RFC 7208 の 10 回上限を監視',
      },
      {
        label: 'DMARC ポリシー生成',
        value: 'p / sp / pct / adkim / aspf / rua / ruf を設定し、_dmarc 用 TXT 値と BIND ゾーン形式を出力',
      },
      {
        label: 'SPF / DMARC / DKIM 解析＆監査',
        value: '既存レコードを貼り付けるだけでタグ別に意味を解説し、A〜F ランク評価と設定ミス警告を表示',
      },
      {
        label: '完全ローカル処理',
        value: '社内メールサーバーの IP や構成を外部ツールに送信せず安全に設計・検証できます',
      },
    ],
  },
}

export default guide
