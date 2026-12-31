import { KeyRound, Lock, Unlock } from 'lucide-react'
import { useState } from 'react'
import { ToolButton, ToolInput } from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { decryptPdfBytesLossless, PdfDecryptError } from './pdfCryptoEngine'

const COPY: Record<
  LocaleId,
  {
    title: string
    subtitle: (name: string) => string
    placeholder: string
    unlockBtn: string
    unlocking: string
    cancel: string
    wrongPwd: string
    unsupportedAes256: string
    genericErr: string
  }
> = {
  en: {
    title: 'This PDF is password-protected',
    subtitle: (name) => `Enter the password for "${name}" to unlock and edit it.`,
    placeholder: 'Enter PDF password…',
    unlockBtn: 'Unlock PDF',
    unlocking: 'Unlocking…',
    cancel: 'Cancel',
    wrongPwd: 'Incorrect password. Please try again.',
    unsupportedAes256: 'This PDF uses AES-256 encryption. Open it in PDF Security tool to unlock.',
    genericErr: 'Could not unlock this PDF.',
  },
  'zh-CN': {
    title: '此 PDF 已设置密码保护',
    subtitle: (name) => `请输入「${name}」的打开密码以解锁编辑。`,
    placeholder: '输入 PDF 密码…',
    unlockBtn: '解锁并继续',
    unlocking: '正在解锁…',
    cancel: '取消',
    wrongPwd: '密码不正确，请重试。',
    unsupportedAes256: '此文件使用 AES-256 加密，请先前往「PDF 加密/解锁」工具解密后再编辑。',
    genericErr: '无法解锁此 PDF 文件。',
  },
  ja: {
    title: 'パスワード保護された PDF です',
    subtitle: (name) => `「${name}」のパスワードを入力してロックを解除してください。`,
    placeholder: 'PDF パスワードを入力…',
    unlockBtn: 'ロック解除',
    unlocking: '解除中…',
    cancel: 'キャンセル',
    wrongPwd: 'パスワードが正しくありません。',
    unsupportedAes256: 'AES-256 暗号化 PDF です。「PDF 暗号化/解除」ツールでロック解除してください。',
    genericErr: 'PDF のロックを解除できませんでした。',
  },
}

interface PdfPasswordGateProps {
  fileName: string
  encryptedBytes: Uint8Array
  onUnlocked: (unlockedBytes: Uint8Array) => void
  onCancel: () => void
}

export function PdfPasswordGate({
  fileName,
  encryptedBytes,
  onUnlocked,
  onCancel,
}: PdfPasswordGateProps) {
  const c = useLocalizedCopy(COPY)
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleUnlock = async () => {
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      const unlocked = await decryptPdfBytesLossless(encryptedBytes, password)
      onUnlocked(unlocked)
    } catch (err) {
      if (err instanceof PdfDecryptError) {
        if (err.code === 'WRONG_PASSWORD') setError(c.wrongPwd)
        else if (err.code === 'UNSUPPORTED_AES256') setError(c.unsupportedAes256)
        else setError(c.genericErr)
      } else {
        setError(c.genericErr)
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-4 rounded-[var(--pt-radius-card)] border border-[var(--pt-border)] bg-[var(--pt-surface)] p-5">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-accent)]">
          <Lock className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <h3 className="text-sm font-bold text-[var(--pt-ink)]">{c.title}</h3>
          <p className="mt-0.5 text-xs text-[var(--pt-ink-muted)] break-all">
            {c.subtitle(fileName)}
          </p>
        </div>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault()
          void handleUnlock()
        }}
        className="flex flex-col gap-3"
      >
        <div className="relative">
          <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--pt-ink-muted)]" />
          <ToolInput
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={c.placeholder}
            autoFocus
            className="pl-9"
          />
        </div>

        {error && (
          <p className="rounded-lg border border-[var(--pt-danger)]/40 bg-[var(--pt-danger)]/10 px-3 py-2 text-xs text-[var(--pt-danger)]">
            {error}
          </p>
        )}

        <div className="flex items-center justify-end gap-2">
          <ToolButton type="button" variant="ghost" size="sm" onClick={onCancel}>
            {c.cancel}
          </ToolButton>
          <ToolButton type="submit" variant="primary" size="sm" disabled={busy}>
            <Unlock className="h-3.5 w-3.5" />
            {busy ? c.unlocking : c.unlockBtn}
          </ToolButton>
        </div>
      </form>
    </div>
  )
}
