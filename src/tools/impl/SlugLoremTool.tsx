import { useMemo, useState } from 'react'
import {
  CodeOutput,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

const SAMPLE_TITLE = 'Ukiyo-e Block Registration & Doujin Event Catalog 2026!'

const SLUG_LOREM_COPY: Record<
  LocaleId,
  {
    slugEyebrow: string
    slugTitle: string
    headlineLabel: string
    separatorLabel: string
    sepHyphen: string
    sepUnderscore: string
    loremEyebrow: string
    loremTitle: string
    paragraphsLabel: string
    sentencesPerParaLabel: string
    sampleBtn: string
    clearBtn: string
  }
> = {
  en: {
    slugEyebrow: 'URL Friendly',
    slugTitle: 'Slug Generator',
    headlineLabel: 'Headline / String',
    separatorLabel: 'Separator',
    sepHyphen: 'Hyphen (-)',
    sepUnderscore: 'Underscore (_)',
    loremEyebrow: 'Placeholder Copy',
    loremTitle: 'Editorial Copy Generator',
    paragraphsLabel: 'Paragraphs (1–8)',
    sentencesPerParaLabel: 'Sentences / Para (1–6)',
    sampleBtn: 'Sample',
    clearBtn: 'Clear',
  },
  'zh-CN': {
    slugEyebrow: 'URL 友好',
    slugTitle: 'Slug 生成器',
    headlineLabel: '标题 / 字符串',
    separatorLabel: '分隔符',
    sepHyphen: '连字符 (-)',
    sepUnderscore: '下划线 (_)',
    loremEyebrow: '占位文案',
    loremTitle: '编辑占位文案生成器',
    paragraphsLabel: '段落数 (1–8)',
    sentencesPerParaLabel: '每段句数 (1–6)',
    sampleBtn: '示例',
    clearBtn: '清空',
  },
  ja: {
    slugEyebrow: 'URL 向け',
    slugTitle: 'スラッグ生成',
    headlineLabel: '見出し / 文字列',
    separatorLabel: '区切り文字',
    sepHyphen: 'ハイフン (-)',
    sepUnderscore: 'アンダースコア (_)',
    loremEyebrow: 'ダミーテキスト',
    loremTitle: 'エディトリアル文章生成',
    paragraphsLabel: '段落数 (1–8)',
    sentencesPerParaLabel: '1段落の文数 (1–6)',
    sampleBtn: 'サンプル',
    clearBtn: 'クリア',
  },
}

const LOREM_SENTENCES = [
  'Precision woodblock registration aligns every color pass to a hairline tolerance.',
  'Each circle booth in the catalog lists its table code, genre tags, and hand-drawn cut.',
  'Local browser tools keep sensitive tokens, payloads, and keys entirely on your machine.',
  'Semantic CSS variables allow complete visual worlds to switch without duplicating logic.',
  'Minimal ink rules and textured paper surfaces reduce eye fatigue during long sessions.',
  'Keyboard navigation connects search, bookmarks, and rapid switching in milliseconds.',
  'Type-safe file routing ensures every utility has a shareable, instant URL.',
  'Clean monospace typography clarifies diffs, timestamps, hashes, and byte counts.',
]

function slugify(input: string, separator: string): string {
  return input
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fff]+/g, separator)
    .replace(new RegExp(`^\\${separator}+|\\${separator}+$`, 'g'), '')
}

export function SlugLoremTool() {
  const copy = useLocalizedCopy(SLUG_LOREM_COPY)
  const [title, setTitle] = useState('')
  const [sep, setSep] = useState('-')
  const [paragraphs, setParagraphs] = useState(2)
  const [sentencesPerPara, setSentencesPerPara] = useState(3)

  const slug = useMemo(() => slugify(title, sep), [title, sep])

  const placeholderText = useMemo(() => {
    const pCount = Math.min(8, Math.max(1, paragraphs))
    const sCount = Math.min(6, Math.max(1, sentencesPerPara))
    const paras: string[] = []
    let idx = 0
    for (let p = 0; p < pCount; p++) {
      const sents: string[] = []
      for (let s = 0; s < sCount; s++) {
        sents.push(LOREM_SENTENCES[idx % LOREM_SENTENCES.length])
        idx++
      }
      paras.push(sents.join(' '))
    }
    return paras.join('\n\n')
  }, [paragraphs, sentencesPerPara])

  return (
    <div className="space-y-4">
      <ToolPanel
        eyebrow={copy.slugEyebrow}
        title={copy.slugTitle}
        actions={
          <div className="flex items-center gap-1.5">
            <ToolButton variant="ghost" size="sm" onClick={() => setTitle(SAMPLE_TITLE)}>
              {copy.sampleBtn}
            </ToolButton>
            <ToolButton variant="ghost" size="sm" onClick={() => setTitle('')} disabled={!title}>
              {copy.clearBtn}
            </ToolButton>
          </div>
        }
      >
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_140px]">
            <ToolField label={copy.headlineLabel}>
              <ToolInput
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={SAMPLE_TITLE}
              />
            </ToolField>
            <ToolField label={copy.separatorLabel}>
              <ToolSelect value={sep} onChange={(e) => setSep(e.target.value)}>
                <option value="-">{copy.sepHyphen}</option>
                <option value="_">{copy.sepUnderscore}</option>
              </ToolSelect>
            </ToolField>
          </div>
          <CodeOutput value={slug} />
        </div>
      </ToolPanel>

      <ToolPanel eyebrow={copy.loremEyebrow} title={copy.loremTitle}>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3 sm:max-w-md">
            <ToolField label={copy.paragraphsLabel}>
              <ToolInput
                type="number"
                min={1}
                max={8}
                value={paragraphs}
                onChange={(e) => setParagraphs(Number(e.target.value) || 1)}
              />
            </ToolField>
            <ToolField label={copy.sentencesPerParaLabel}>
              <ToolInput
                type="number"
                min={1}
                max={6}
                value={sentencesPerPara}
                onChange={(e) => setSentencesPerPara(Number(e.target.value) || 1)}
              />
            </ToolField>
          </div>
          <CodeOutput value={placeholderText} />
        </div>
      </ToolPanel>
    </div>
  )
}
