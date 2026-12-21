import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  "en": {
    "summary": "Turns titles into clean SEO-safe URL slugs and generates configurable placeholder paragraphs for UI layouts.",
    "specs": [
      {
        "label": "Slugify",
        "value": "Lowercase cleanup, custom separator & ASCII folding"
      },
      {
        "label": "Placeholder Copy",
        "value": "Configurable paragraphs, sentences & word counts"
      },
      {
        "label": "Use Cases",
        "value": "Blog permalinks, routes & typography wireframes"
      },
      {
        "label": "Runtime",
        "value": "Instant local generation — zero API calls"
      }
    ],
    "steps": [
      "Enter an article headline or product title to generate a clean, lowercase SEO URL slug.",
      "Switch to the Lorem Ipsum tab to generate paragraphs, sentences, or word-bounded placeholder copy.",
      "Copy the resulting slug or placeholder block with one click."
    ],
    "faq": [
      {
        "question": "What makes a URL slug SEO-friendly?",
        "answer": "Keep slugs lowercase, concise (3–6 core keywords), separated by hyphens (-) rather than underscores (_), and free of dates or special characters that might change later."
      },
      {
        "question": "How are accented letters and punctuation handled?",
        "answer": "Diacritics (like é, ü, ñ) are normalized to clean ASCII equivalents, punctuation is stripped, and consecutive spaces collapse into a single hyphen."
      }
    ]
  },
  "zh-CN": {
    "summary": "将文章标题转为规范 SEO URL Slug，并可按需生成多段落排版占位文案。",
    "specs": [
      {
        "label": "Slug 生成",
        "value": "自动转小写、自定义分隔符与非法字符清理"
      },
      {
        "label": "占位文案",
        "value": "灵活配置段落数、句数与词数"
      },
      {
        "label": "适用场景",
        "value": "博客固定链接、前端路由命名与版面原型填充"
      },
      {
        "label": "运行方式",
        "value": "纯本地即时生成，无外部接口依赖"
      }
    ],
    "steps": [
      "输入文章标题或产品名称，即时生成全小写 SEO 友好 URL Slug。",
      "切换到占位文本标签页，按段落、句子或词数生成排版用 Lorem Ipsum。",
      "一键复制规范 Slug 或占位正文。"
    ],
    "faq": [
      {
        "question": "什么样的 URL Slug 对 SEO 最友好？",
        "answer": "保持全小写、3–6 个核心英文词、用连字符（-）而非下划线（_）分隔，并去掉多余虚词与容易过期的年份数字。"
      },
      {
        "question": "带重音符号的拉丁字母和标点会怎么处理？",
        "answer": "系统会自动将 é、ü、ñ 等变音字符规范化为标准 ASCII 字母，清除标点并将连续空白合并为单个连字符。"
      }
    ]
  },
  "ja": {
    "summary": "見出しからSEO向けURLスラッグを生成し、デザイン検証用のダミー段落テキストも自在に出力できます。",
    "specs": [
      {
        "label": "スラッグ化",
        "value": "小文字正規化・区切り文字指定・記号整理"
      },
      {
        "label": "ダミー文章",
        "value": "段落数・文数・語数をカスタマイズ生成"
      },
      {
        "label": "用途",
        "value": "記事パーマリンク、ルート名、UIモック作成"
      },
      {
        "label": "動作",
        "value": "ローカル即時生成・外部API不要"
      }
    ],
    "steps": [
      "記事タイトルや商品名を入力すると、小文字の SEO 向け URL スラッグが即時生成されます。",
      "ダミー文章タブでは段落数・文数を指定して Lorem Ipsum を作成できます。",
      "生成したスラッグやダミー本文をワンクリックでコピーします。"
    ],
    "faq": [
      {
        "question": "SEO に強い URL スラッグの条件は何ですか？",
        "answer": "小文字英数字で簡潔（3〜6語程度）にまとめ、アンダースコア（_）ではなくハイフン（-）区切りにし、特殊記号や不要な記号を含めないのが基本です。"
      },
      {
        "question": "アクセント記号付き文字や記号はどう処理されますか？",
        "answer": "é・ü・ñ などは標準 ASCII へ正規化され、記号の除去と連続ハイフンの圧縮が自動で行われます。"
      }
    ]
  }
}

export default guide
