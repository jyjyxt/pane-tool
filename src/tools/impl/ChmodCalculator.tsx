import { useState } from 'react'
import {
  CopyButton,
  StatTile,
  ToolField,
  ToolInput,
  ToolPanel,
} from '#/components/ui/Primitives'

interface PermGroup {
  r: boolean
  w: boolean
  x: boolean
}

function groupToOctal(g: PermGroup): number {
  return (g.r ? 4 : 0) + (g.w ? 2 : 0) + (g.x ? 1 : 0)
}

function groupToSym(g: PermGroup): string {
  return `${g.r ? 'r' : '-'}${g.w ? 'w' : '-'}${g.x ? 'x' : '-'}`
}

function octalToGroup(digit: number): PermGroup {
  return {
    r: Boolean(digit & 4),
    w: Boolean(digit & 2),
    x: Boolean(digit & 1),
  }
}

const PRESETS = [
  { label: '755 (Executable / Dir)', code: '755' },
  { label: '644 (Standard File)', code: '644' },
  { label: '600 (SSH Key)', code: '600' },
  { label: '777 (All Open)', code: '777' },
]

export function ChmodCalculator() {
  const [owner, setOwner] = useState<PermGroup>({ r: true, w: true, x: true })
  const [group, setGroup] = useState<PermGroup>({ r: true, w: false, x: true })
  const [pub, setPub] = useState<PermGroup>({ r: true, w: false, x: true })
  const [filename, setFilename] = useState('deploy.sh')

  const octal = `${groupToOctal(owner)}${groupToOctal(group)}${groupToOctal(pub)}`
  const symbolic = `-${groupToSym(owner)}${groupToSym(group)}${groupToSym(pub)}`
  const command = `chmod ${octal} ${filename || 'file'}`

  const applyOctal = (val: string) => {
    const clean = val.trim().slice(0, 3)
    if (/^[0-7]{3}$/.test(clean)) {
      setOwner(octalToGroup(Number(clean[0])))
      setGroup(octalToGroup(Number(clean[1])))
      setPub(octalToGroup(Number(clean[2])))
    }
  }

  const rows: Array<{
    title: string
    state: PermGroup
    setter: React.Dispatch<React.SetStateAction<PermGroup>>
  }> = [
    { title: 'Owner (u)', state: owner, setter: setOwner },
    { title: 'Group (g)', state: group, setter: setGroup },
    { title: 'Public (o)', state: pub, setter: setPub },
  ]

  return (
    <div className="space-y-4">
      <ToolPanel eyebrow="POSIX Matrix" title="Unix Permission Builder">
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {PRESETS.map((p) => (
              <button
                key={p.code}
                type="button"
                onClick={() => applyOctal(p.code)}
                className="cursor-pointer border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-2.5 py-1 pt-mono text-[11px] hover:border-[var(--pt-accent)]"
                style={{ borderRadius: 'var(--pt-radius-pill)' }}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {rows.map((row) => (
              <div
                key={row.title}
                className="border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] p-3.5"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                <div className="mb-2.5 flex items-center justify-between border-b border-[var(--pt-border-subtle)] pb-1.5">
                  <span className="pt-label">{row.title}</span>
                  <span className="pt-mono text-sm font-bold text-[var(--pt-accent)]">
                    {groupToOctal(row.state)}
                  </span>
                </div>
                <div className="space-y-2">
                  {(
                    [
                      ['r', 'Read (4)'],
                      ['w', 'Write (2)'],
                      ['x', 'Execute (1)'],
                    ] as const
                  ).map(([key, label]) => (
                    <label
                      key={key}
                      className="flex cursor-pointer items-center gap-2 text-xs font-medium"
                    >
                      <input
                        type="checkbox"
                        checked={row.state[key]}
                        onChange={(e) =>
                          row.setter((prev) => ({ ...prev, [key]: e.target.checked }))
                        }
                        className="h-4 w-4 accent-[var(--pt-accent)]"
                      />
                      <span>{label}</span>
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <StatTile label="Octal Mode" value={octal} />
            <StatTile label="Symbolic Mode" value={symbolic} />
            <ToolField label="Target Path">
              <ToolInput
                value={filename}
                onChange={(e) => setFilename(e.target.value)}
              />
            </ToolField>
          </div>
        </div>
      </ToolPanel>

      <ToolPanel eyebrow="CLI Ready" title="Shell Command">
        <div
          className="flex items-center justify-between gap-2 border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-3.5 py-3"
          style={{ borderRadius: 'var(--pt-radius-input)' }}
        >
          <code className="pt-mono text-sm font-bold text-[var(--pt-ink)]">
            {command}
          </code>
          <CopyButton value={command} />
        </div>
      </ToolPanel>
    </div>
  )
}
