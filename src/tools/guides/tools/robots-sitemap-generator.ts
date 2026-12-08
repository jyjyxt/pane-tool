import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Build clean, spec-compliant robots.txt and sitemap.xml files for technical SEO directly in your browser. Configure per-crawler Allow/Disallow paths, one-click AI training crawler blocking (GPTBot, ClaudeBot, CCBot, Bytespider), staging disallow-all mode, and valid XML Sitemaps 0.9 with direct file downloads.',
    specs: [
      {
        label: 'Per-Bot robots.txt Rules',
        value: 'Add multiple User-agent blocks with comma-separated Allow/Disallow paths, optional Crawl-delay, and Sitemap directives',
      },
      {
        label: 'AI Crawler Blocker & Staging Mode',
        value: 'Toggle blocking rules for GPTBot, ClaudeBot, CCBot, Google-Extended, and Bytespider, or Disallow: / for staging',
      },
      {
        label: 'XML Sitemaps 0.9 Builder',
        value: 'Turn relative paths or full URLs into deduplicated, XML-escaped <urlset> documents with lastmod, changefreq, and priority',
      },
      {
        label: 'Direct File Downloads',
        value: 'Copy or download ready-to-deploy robots.txt and sitemap.xml straight into your public/ web root',
      },
    ],
  },
  'zh-CN': {
    summary:
      '技术 SEO 必备的 robots.txt 与 sitemap.xml 双合一本地生成器。支持按爬虫自定义 Allow/Disallow 路径、一键屏蔽主流 AI 训练爬虫（GPTBot/ClaudeBot/CCBot/Bytespider）、测试站全站禁抓模式，以及批量生成标准 XML Sitemaps 0.9 并直接下载文件。',
    specs: [
      {
        label: '多爬虫 robots.txt 编排',
        value: '灵活添加多个 User-agent 规则段，配置放行与屏蔽路径、Crawl-delay 抓取间隔与 Sitemap 声明',
      },
      {
        label: 'AI 爬虫屏蔽与测试站开关',
        value: '一键生成 GPTBot / ClaudeBot / CCBot / Bytespider 禁抓规则，或开启测试站全站 Disallow: / 保护',
      },
      {
        label: '标准 sitemap.xml 批量生成',
        value: '粘贴相对路径或完整 URL 列表，自动拼接站点域名、去重并 XML 转义，配置 lastmod / changefreq / priority',
      },
      {
        label: '一键导出部署文件',
        value: '支持直接复制或下载标准 robots.txt 与 sitemap.xml 文件，放入站点根目录即可生效',
      },
    ],
  },
  ja: {
    summary:
      'テクニカル SEO 向けの robots.txt と sitemap.xml をブラウザ内で同時作成できるデュアルジェネレーター。クローラー別の Allow/Disallow 設定、AI 学習ボットの一括ブロック、XML Sitemaps 0.9 準拠の URL リスト生成とファイル保存に対応します。',
    specs: [
      {
        label: '柔軟な robots.txt ルール',
        value: '複数の User-agent ブロックに Allow / Disallow・Crawl-delay・Sitemap 指定を組み合わせて生成',
      },
      {
        label: 'AI ボット対策＆ステージング保護',
        value: 'GPTBot / ClaudeBot / CCBot / Bytespider のブロックや全ページ禁止 (Disallow: /) をワンクリック切替',
      },
      {
        label: 'XML Sitemaps 0.9 準拠出力',
        value: '相対パスまたは完全 URL 一覧を自動重複排除・XML エスケープし、lastmod / changefreq / priority を付与',
      },
      {
        label: 'そのままデプロイ可能な保存',
        value: 'robots.txt と sitemap.xml をコピーまたは直接ファイルダウンロードして公開ディレクトリへ配置可能',
      },
    ],
  },
}

export default guide
