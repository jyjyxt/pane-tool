import { useState } from 'react'
import {
  CopyButton,
  StatTile,
  ToolField,
  ToolInput,
  ToolPanel,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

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

function formatChmodCommand(octal: string, rawPath: string): string {
  const target = rawPath.trim() || 'file'
  const needsEndOfOptions = target.startsWith('-')
  const formattedTarget =
    !needsEndOfOptions && /^[A-Za-z0-9_./:@+-]+$/.test(target)
      ? target
      : `'${target.replace(/'/g, "'\\''")}'`
  return needsEndOfOptions
    ? `chmod ${octal} -- ${formattedTarget}`
    : `chmod ${octal} ${formattedTarget}`
}

const PRESET_CODES = ['755', '644', '600', '777'] as const
type ChmodPresetCode = (typeof PRESET_CODES)[number]

const CHMOD_COPY: Record<
  LocaleId,
  {
    presets: Record<ChmodPresetCode, string>
    matrixEyebrow: string
    matrixTitle: string
    ownerTitle: string
    groupTitle: string
    publicTitle: string
    permRead: string
    permWrite: string
    permExecute: string
    octalMode: string
    symbolicMode: string
    targetPath: string
    cliEyebrow: string
    cliTitle: string
  }
> = {
  en: {
    presets: {
      '755': '755 (Executable / Dir)',
      '644': '644 (Standard File)',
      '600': '600 (SSH Key)',
      '777': '777 (All Open)',
    },
    matrixEyebrow: 'POSIX Matrix',
    matrixTitle: 'Unix Permission Builder',
    ownerTitle: 'Owner (u)',
    groupTitle: 'Group (g)',
    publicTitle: 'Public (o)',
    permRead: 'Read (4)',
    permWrite: 'Write (2)',
    permExecute: 'Execute (1)',
    octalMode: 'Octal Mode',
    symbolicMode: 'Symbolic Mode',
    targetPath: 'Target Path',
    cliEyebrow: 'CLI Ready',
    cliTitle: 'Shell Command',
  },
  'zh-CN': {
    presets: {
      '755': '755（可执行文件 / 目录）',
      '644': '644（标准文件）',
      '600': '600（SSH 密钥）',
      '777': '777（完全开放）',
    },
    matrixEyebrow: 'POSIX 权限矩阵',
    matrixTitle: 'Unix 权限计算器',
    ownerTitle: '所有者 (u)',
    groupTitle: '所属组 (g)',
    publicTitle: '其他用户 (o)',
    permRead: '读取 r (4)',
    permWrite: '写入 w (2)',
    permExecute: '执行 x (1)',
    octalMode: '八进制模式',
    symbolicMode: '符号模式',
    targetPath: '目标路径',
    cliEyebrow: '可直接执行',
    cliTitle: 'Shell 命令',
  },
  ja: {
    presets: {
      '755': '755（実行ファイル / ディレクトリ）',
      '644': '644（標準ファイル）',
      '600': '600（SSH 鍵）',
      '777': '777（全権限付与）',
    },
    matrixEyebrow: 'POSIX 権限マトリクス',
    matrixTitle: 'Unix パーミッションビルダー',
    ownerTitle: '所有者 (u)',
    groupTitle: 'グループ (g)',
    publicTitle: 'その他 (o)',
    permRead: '読み取り r (4)',
    permWrite: '書き込み w (2)',
    permExecute: '実行 x (1)',
    octalMode: '8進数モード',
    symbolicMode: '記号表記',
    targetPath: '対象パス',
    cliEyebrow: 'CLI コマンド',
    cliTitle: 'シェルコマンド',
  },
}

export function ChmodCalculator() {
  const copy = useLocalizedCopy(CHMOD_COPY)
  const [owner, setOwner] = useState<PermGroup>({ r: true, w: true, x: true })
  const [group, setGroup] = useState<PermGroup>({ r: true, w: false, x: true })
  const [pub, setPub] = useState<PermGroup>({ r: true, w: false, x: true })
  const [filename, setFilename] = useState('deploy.sh')

  const octal = `${groupToOctal(owner)}${groupToOctal(group)}${groupToOctal(pub)}`
  const symbolic = `-${groupToSym(owner)}${groupToSym(group)}${groupToSym(pub)}`
  const command = formatChmodCommand(octal, filename)

  const applyOctal = (val: string) => {
    const clean = val.trim().slice(0, 3)
    if (/^[0-7]{3}$/.test(clean)) {
      setOwner(octalToGroup(Number(clean[0])))
      setGroup(octalToGroup(Number(clean[1])))
      setPub(octalToGroup(Number(clean[2])))
    }
  }

  const rows: Array<{
    id: string
    title: string
    state: PermGroup
    setter: React.Dispatch<React.SetStateAction<PermGroup>>
  }> = [
    { id: 'owner', title: copy.ownerTitle, state: owner, setter: setOwner },
    { id: 'group', title: copy.groupTitle, state: group, setter: setGroup },
    { id: 'public', title: copy.publicTitle, state: pub, setter: setPub },
  ]

  return (
    <div className="space-y-4">
      <ToolPanel eyebrow={copy.matrixEyebrow} title={copy.matrixTitle}>
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {PRESET_CODES.map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => applyOctal(code)}
                className="pt-chip px-2.5 py-1"
              >
                {copy.presets[code]}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {rows.map((row) => (
              <div
                key={row.id}
                className="pt-row-card p-3.5"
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
                      ['r', copy.permRead],
                      ['w', copy.permWrite],
                      ['x', copy.permExecute],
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
            <StatTile label={copy.octalMode} value={octal} />
            <StatTile label={copy.symbolicMode} value={symbolic} />
            <ToolField label={copy.targetPath}>
              <ToolInput
                value={filename}
                onChange={(e) => setFilename(e.target.value)}
              />
            </ToolField>
          </div>
        </div>
      </ToolPanel>

      <ToolPanel eyebrow={copy.cliEyebrow} title={copy.cliTitle}>
        <div className="pt-code-output flex items-center justify-between gap-2 px-3.5 py-3">
          <code className="pt-mono text-sm font-bold text-[var(--pt-ink)]">
            {command}
          </code>
          <CopyButton value={command} />
        </div>
      </ToolPanel>
    </div>
  )
}
