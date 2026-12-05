import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary: "Turns titles into clean SEO-safe URL slugs and generates configurable placeholder paragraphs for UI layouts.",
    specs: [
      {
        label: "Slugify",
        value: "Lowercase cleanup, custom separator & ASCII folding",
      },
      {
        label: "Placeholder Copy",
        value: "Configurable paragraphs, sentences & word counts",
      },
      {
        label: "Use Cases",
        value: "Blog permalinks, routes & typography wireframes",
      },
      {
        label: "Runtime",
        value: "Instant local generation — zero API calls",
      },
    ],
  },
  'zh-CN': {
    summary: "将文章标题转为规范 SEO URL Slug，并可按需生成多段落排版占位文案。",
    specs: [
      {
        label: "Slug 生成",
        value: "自动转小写、自定义分隔符与非法字符清理",
      },
      {
        label: "占位文案",
        value: "灵活配置段落数、句数与词数",
      },
      {
        label: "适用场景",
        value: "博客固定链接、前端路由命名与版面原型填充",
      },
      {
        label: "运行方式",
        value: "纯本地即时生成，无外部接口依赖",
      },
    ],
  },
  ja: {
    summary: "見出しからSEO向けURLスラッグを生成し、デザイン検証用のダミー段落テキストも自在に出力できます。",
    specs: [
      {
        label: "スラッグ化",
        value: "小文字正規化・区切り文字指定・記号整理",
      },
      {
        label: "ダミー文章",
        value: "段落数・文数・語数をカスタマイズ生成",
      },
      {
        label: "用途",
        value: "記事パーマリンク、ルート名、UIモック作成",
      },
      {
        label: "動作",
        value: "ローカル即時生成・外部API不要",
      },
    ],
  },
}

export default guide
