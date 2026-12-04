import { useMemo, useState } from 'react'
import {
  CodeOutput,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
} from '#/components/ui/Primitives'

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
  const [title, setTitle] = useState('Ukiyo-e Block Registration & Doujin Event Catalog 2026!')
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
      <ToolPanel eyebrow="URL Friendly" title="Slug Generator">
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_140px]">
            <ToolField label="Headline / String">
              <ToolInput
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </ToolField>
            <ToolField label="Separator">
              <ToolSelect value={sep} onChange={(e) => setSep(e.target.value)}>
                <option value="-">Hyphen (-)</option>
                <option value="_">Underscore (_)</option>
              </ToolSelect>
            </ToolField>
          </div>
          <CodeOutput value={slug} />
        </div>
      </ToolPanel>

      <ToolPanel eyebrow="Placeholder Copy" title="Editorial Copy Generator">
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3 sm:max-w-md">
            <ToolField label="Paragraphs (1–8)">
              <ToolInput
                type="number"
                min={1}
                max={8}
                value={paragraphs}
                onChange={(e) => setParagraphs(Number(e.target.value) || 1)}
              />
            </ToolField>
            <ToolField label="Sentences / Para (1–6)">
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
