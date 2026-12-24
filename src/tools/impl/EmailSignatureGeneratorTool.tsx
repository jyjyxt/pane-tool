import { Check, Copy, Download, ImagePlus, Mail, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import {
  CodeOutput,
  CopyButton,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
  ToolTextarea,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type SigTemplate = 'classic-split' | 'modern-accent' | 'compact-inline' | 'banner-card'

interface SignatureData {
  fullName: string
  jobTitle: string
  company: string
  email: string
  phone: string
  website: string
  address: string
  github: string
  linkedin: string
  xHandle: string
  avatarDataUrl: string
  accentColor: string
  disclaimer: string
}

const DEFAULT_DATA: SignatureData = {
  fullName: '',
  jobTitle: '',
  company: '',
  email: '',
  phone: '',
  website: '',
  address: '',
  github: '',
  linkedin: '',
  xHandle: '',
  avatarDataUrl: '',
  accentColor: '#2563eb',
  disclaimer: '',
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function getInitials(name: string): string {
  const trimmed = name.trim()
  if (!trimmed) return 'YN'
  const parts = trimmed.split(/\s+/)
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase()
  return trimmed.slice(0, 2).toUpperCase()
}

function buildSignatureHtml(data: SignatureData, template: SigTemplate): string {
  const name = escapeHtml(data.fullName || 'Your Name')
  const role = escapeHtml(data.jobTitle)
  const company = escapeHtml(data.company)
  const email = escapeHtml(data.email)
  const phone = escapeHtml(data.phone)
  const website = escapeHtml(data.website)
  const websiteDisplay = escapeHtml(data.website.replace(/^https?:\/\//, '').replace(/\/$/, ''))
  const address = escapeHtml(data.address)
  const accent = /^#[0-9a-fA-F]{6}$/.test(data.accentColor) ? data.accentColor : '#2563eb'
  const disclaimer = escapeHtml(data.disclaimer)

  const avatarCell = data.avatarDataUrl
    ? `<img src="${data.avatarDataUrl}" alt="${name}" width="72" height="72" style="display:block;width:72px;height:72px;border-radius:50%;object-fit:cover;border:2px solid ${accent};" />`
    : `<div style="width:68px;height:68px;border-radius:50%;background:${accent};color:#ffffff;font-family:Arial,Helvetica,sans-serif;font-size:22px;font-weight:700;line-height:68px;text-align:center;">${escapeHtml(getInitials(data.fullName))}</div>`

  const socials: string[] = []
  if (data.github.trim()) {
    socials.push(
      `<a href="${escapeHtml(data.github)}" style="color:${accent};text-decoration:none;font-weight:600;">GitHub</a>`,
    )
  }
  if (data.linkedin.trim()) {
    socials.push(
      `<a href="${escapeHtml(data.linkedin)}" style="color:${accent};text-decoration:none;font-weight:600;">LinkedIn</a>`,
    )
  }
  if (data.xHandle.trim()) {
    socials.push(
      `<a href="${escapeHtml(data.xHandle)}" style="color:${accent};text-decoration:none;font-weight:600;">X / Twitter</a>`,
    )
  }
  const socialRow =
    socials.length > 0
      ? `<div style="margin-top:8px;font-size:12px;">${socials.join(' &nbsp;&middot;&nbsp; ')}</div>`
      : ''

  const contactItems: string[] = []
  if (email) {
    contactItems.push(`<a href="mailto:${email}" style="color:#334155;text-decoration:none;">${email}</a>`)
  }
  if (phone) {
    contactItems.push(`<a href="tel:${phone.replace(/\s+/g, '')}" style="color:#334155;text-decoration:none;">${phone}</a>`)
  }
  if (website) {
    contactItems.push(`<a href="${website}" style="color:${accent};text-decoration:none;">${websiteDisplay}</a>`)
  }

  const disclaimerBlock = disclaimer
    ? `<tr><td colspan="2" style="padding-top:12px;font-size:11px;line-height:1.45;color:#94a3b8;border-top:1px solid #e2e8f0;">${disclaimer}</td></tr>`
    : ''

  if (template === 'modern-accent') {
    return `<table cellpadding="0" cellspacing="0" border="0" style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#0f172a;max-width:520px;border-collapse:collapse;">
  <tr>
    <td style="border-left:4px solid ${accent};padding:2px 0 2px 16px;vertical-align:top;">
      <div style="font-size:18px;font-weight:700;color:#0f172a;line-height:1.25;">${name}</div>
      <div style="font-size:13px;color:#475569;margin-top:2px;">${role}${role && company ? ' &middot; ' : ''}<strong style="color:${accent};">${company}</strong></div>
      <div style="margin-top:10px;font-size:12.5px;line-height:1.65;color:#334155;">
        ${contactItems.join('<br/>')}
        ${address ? `<br/><span style="color:#64748b;">${address}</span>` : ''}
      </div>
      ${socialRow}
    </td>
  </tr>
  ${disclaimer ? `<tr><td style="padding-top:12px;font-size:11px;line-height:1.45;color:#94a3b8;">${disclaimer}</td></tr>` : ''}
</table>`
  }

  if (template === 'compact-inline') {
    return `<table cellpadding="0" cellspacing="0" border="0" style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#0f172a;max-width:540px;border-collapse:collapse;">
  <tr>
    <td style="padding-bottom:8px;">
      <span style="font-size:16px;font-weight:700;color:#0f172a;">${name}</span>
      ${role || company ? `<span style="font-size:13px;color:#64748b;"> &mdash; ${role}${role && company ? ', ' : ''}${company}</span>` : ''}
      <div style="margin-top:6px;font-size:12.5px;color:#334155;">${contactItems.join(' &nbsp;|&nbsp; ')}</div>
      ${address ? `<div style="margin-top:3px;font-size:12px;color:#64748b;">${address}</div>` : ''}
      ${socialRow}
    </td>
  </tr>
  ${disclaimer ? `<tr><td style="padding-top:8px;font-size:11px;line-height:1.4;color:#94a3b8;border-top:1px solid #e2e8f0;">${disclaimer}</td></tr>` : ''}
</table>`
  }

  if (template === 'banner-card') {
    return `<table cellpadding="0" cellspacing="0" border="0" style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#0f172a;width:100%;max-width:520px;border:1px solid #e2e8f0;border-collapse:collapse;">
  <tr>
    <td colspan="2" style="background:${accent};color:#ffffff;padding:12px 16px;">
      <div style="font-size:17px;font-weight:700;line-height:1.25;">${name}</div>
      <div style="font-size:12.5px;opacity:0.9;margin-top:2px;">${role}${role && company ? ' &middot; ' : ''}${company}</div>
    </td>
  </tr>
  <tr>
    <td style="padding:14px 14px 14px 16px;vertical-align:middle;width:86px;">${avatarCell}</td>
    <td style="padding:14px 16px 14px 4px;vertical-align:middle;font-size:12.5px;line-height:1.65;color:#334155;">
      ${contactItems.join('<br/>')}
      ${address ? `<br/><span style="color:#64748b;">${address}</span>` : ''}
      ${socialRow}
    </td>
  </tr>
  ${disclaimer ? `<tr><td colspan="2" style="padding:10px 16px;background:#f8fafc;font-size:11px;line-height:1.4;color:#64748b;border-top:1px solid #e2e8f0;">${disclaimer}</td></tr>` : ''}
</table>`
  }

  // Default: classic-split
  return `<table cellpadding="0" cellspacing="0" border="0" style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#0f172a;max-width:540px;border-collapse:collapse;">
  <tr>
    <td style="padding:0 16px 12px 0;vertical-align:top;width:84px;">${avatarCell}</td>
    <td style="border-left:2px solid ${accent};padding:0 0 12px 16px;vertical-align:top;">
      <div style="font-size:17px;font-weight:700;color:#0f172a;line-height:1.25;">${name}</div>
      <div style="font-size:13px;color:#475569;margin-top:2px;">${role}${role && company ? ' &middot; ' : ''}<strong style="color:${accent};">${company}</strong></div>
      <div style="margin-top:8px;font-size:12.5px;line-height:1.6;color:#334155;">
        ${contactItems.join(' &nbsp;&middot;&nbsp; ')}
        ${address ? `<br/><span style="color:#64748b;">${address}</span>` : ''}
      </div>
      ${socialRow}
    </td>
  </tr>
  ${disclaimerBlock}
</table>`
}

const COPY: Record<
  LocaleId,
  {
    profileTitle: string
    styleTitle: string
    previewTitle: string
    htmlTitle: string
    templateLabel: string
    templates: Record<SigTemplate, string>
    accentColor: string
    fullName: string
    jobTitle: string
    company: string
    email: string
    phone: string
    website: string
    address: string
    avatarLabel: string
    uploadAvatar: string
    removeAvatar: string
    disclaimer: string
    copyRich: string
    copiedRich: string
    copyRichError: string
    copyHtml: string
    downloadHtml: string
    pasteHint: string
  }
> = {
  en: {
    profileTitle: 'Contact & Social Details',
    styleTitle: 'Layout & Brand Style',
    previewTitle: 'Live Email Client Preview',
    htmlTitle: 'Compatible Table HTML Source',
    templateLabel: 'Signature Layout',
    templates: {
      'classic-split': 'Classic Split (Avatar + Vertical Divider)',
      'modern-accent': 'Modern Left Accent Bar',
      'compact-inline': 'Compact Minimal Inline',
      'banner-card': 'Executive Brand Header Card',
    },
    accentColor: 'Brand Accent Color',
    fullName: 'Full Name',
    jobTitle: 'Job Title',
    company: 'Company / Team',
    email: 'Email Address',
    phone: 'Phone Number',
    website: 'Website URL',
    address: 'Location / Office',
    avatarLabel: 'Avatar / Logo (Auto-Resized Local Base64)',
    uploadAvatar: 'Upload Photo',
    removeAvatar: 'Remove',
    disclaimer: 'Confidentiality Disclaimer (Optional)',
    copyRich: 'Copy Rich Signature (Gmail / Apple Mail)',
    copiedRich: 'Copied Rich HTML!',
    copyRichError: 'Copy failed — clipboard permission denied or unavailable. Select the preview and press Ctrl/⌘+C.',
    copyHtml: 'Copy HTML Code',
    downloadHtml: 'Download .html',
    pasteHint: 'Click "Copy Rich Signature" and paste directly into Gmail, Outlook, or Apple Mail signature settings.',
  },
  'zh-CN': {
    profileTitle: '个人与联系方式',
    styleTitle: '版式与品牌主色',
    previewTitle: '邮件客户端实时预览',
    htmlTitle: '高兼容性 Table HTML 源码',
    templateLabel: '签名布局模板',
    templates: {
      'classic-split': '经典左右分栏（头像 + 竖线）',
      'modern-accent': '现代极简左色条',
      'compact-inline': '紧凑纯文本双行',
      'banner-card': '商务品牌色顶栏名片',
    },
    accentColor: '品牌强调色',
    fullName: '姓名',
    jobTitle: '职位 / 头衔',
    company: '公司 / 部门',
    email: '电子邮箱',
    phone: '联系电话',
    website: '个人 / 公司网站',
    address: '办公地点 / 城市',
    avatarLabel: '头像 / Logo（自动压缩为本地 Base64）',
    uploadAvatar: '上传头像',
    removeAvatar: '清除',
    disclaimer: '底部保密免责声明（留空不显示）',
    copyRich: '一键复制富文本签名（直接粘贴 Gmail/Outlook）',
    copiedRich: '已复制富文本！',
    copyRichError: '复制失败：剪贴板不可用或无权限，请手动选中上方预览区域并按 Ctrl/⌘+C。',
    copyHtml: '复制 HTML 源码',
    downloadHtml: '下载 .html',
    pasteHint: '点击「一键复制富文本签名」，直接在 Gmail、Apple Mail、Outlook、QQ/网易邮箱签名设置框 Ctrl+V 粘贴即可生效。',
  },
  ja: {
    profileTitle: 'プロフィール・連絡先',
    styleTitle: 'レイアウト・ブランド色',
    previewTitle: 'メールクライアント実表示プレビュー',
    htmlTitle: '互換性重視 Table HTML ソース',
    templateLabel: 'テンプレート',
    templates: {
      'classic-split': 'クラシック2カラム（アイコン＋縦線）',
      'modern-accent': 'モダン左アクセントバー',
      'compact-inline': 'コンパクトシンプル',
      'banner-card': 'ブランドヘッダーカード',
    },
    accentColor: 'ブランドカラー',
    fullName: '氏名',
    jobTitle: '役職・肩書',
    company: '会社名・部署',
    email: 'メールアドレス',
    phone: '電話番号',
    website: 'Web サイト',
    address: '所在地・拠点',
    avatarLabel: 'アイコン / ロゴ（自動リサイズ Base64）',
    uploadAvatar: '画像をアップロード',
    removeAvatar: '削除',
    disclaimer: '機密保持フッター（任意）',
    copyRich: 'リッチ署名をコピー（Gmail / Outlook 貼付用）',
    copiedRich: 'コピーしました！',
    copyRichError: 'コピーに失敗しました。クリップボード権限が拒否されたか利用不可のため、プレビューを選択して Ctrl/⌘+C してください。',
    copyHtml: 'HTML コードをコピー',
    downloadHtml: '.html を保存',
    pasteHint: '「リッチ署名をコピー」後、Gmail・Outlook・Apple Mail の署名設定欄へそのまま貼り付けできます。',
  },
}

export function EmailSignatureGeneratorTool() {
  const copy = useLocalizedCopy(COPY)
  const [template, setTemplate] = useState<SigTemplate>('classic-split')
  const [data, setData] = useState<SignatureData>(DEFAULT_DATA)
  const [copiedRich, setCopiedRich] = useState(false)
  const [copyRichError, setCopyRichError] = useState(false)
  const copyTimerRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current)
      }
    }
  }, [])

  const html = useMemo(() => buildSignatureHtml(data, template), [data, template])

  const update = (key: keyof SignatureData, val: string) =>
    setData((prev) => ({ ...prev, [key]: val }))

  const handleAvatarUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      const size = 144
      const canvas = document.createElement('canvas')
      canvas.width = size
      canvas.height = size
      const ctx = canvas.getContext('2d')
      if (ctx) {
        const w = img.naturalWidth || img.width
        const h = img.naturalHeight || img.height
        if (w > 0 && h > 0) {
          const minSide = Math.min(w, h)
          const sx = (w - minSide) / 2
          const sy = (h - minSide) / 2
          ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size)
        } else {
          ctx.drawImage(img, 0, 0, size, size)
        }
        update('avatarDataUrl', canvas.toDataURL('image/png'))
      }
      URL.revokeObjectURL(url)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
    }
    img.src = url
    e.target.value = ''
  }

  const copyRichHtml = async () => {
    let copied = false

    if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
      try {
        const htmlBlob = new Blob([html], { type: 'text/html' })
        const textBlob = new Blob(
          [`${data.fullName}\n${data.jobTitle} | ${data.company}\n${data.email} | ${data.phone}\n${data.website}`],
          { type: 'text/plain' },
        )
        await navigator.clipboard.write([
          new ClipboardItem({ 'text/html': htmlBlob, 'text/plain': textBlob }),
        ])
        copied = true
      } catch {
        copied = false
      }
    }

    if (!copied) {
      try {
        const container = document.createElement('div')
        container.innerHTML = html
        container.style.position = 'fixed'
        container.style.left = '-9999px'
        container.style.top = '0'
        container.style.opacity = '0'
        container.style.pointerEvents = 'none'
        container.setAttribute('contenteditable', 'true')
        document.body.appendChild(container)
        try {
          const selection = window.getSelection()
          if (selection) {
            const range = document.createRange()
            range.selectNodeContents(container)
            selection.removeAllRanges()
            selection.addRange(range)
            copied = document.execCommand('copy')
            selection.removeAllRanges()
          }
        } finally {
          document.body.removeChild(container)
        }
      } catch {
        copied = false
      }
    }

    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current)
      copyTimerRef.current = null
    }

    if (copied) {
      setCopyRichError(false)
      setCopiedRich(true)
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedRich(false)
        copyTimerRef.current = null
      }, 1800)
    } else {
      setCopiedRich(false)
      setCopyRichError(true)
    }
  }

  const downloadHtmlFile = () => {
    const doc = `<!doctype html><html><head><meta charset="utf-8"><title>Email Signature</title></head><body>${html}</body></html>`
    const blob = new Blob([doc], { type: 'text/html;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'email-signature.html'
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(330px,0.9fr)_minmax(0,1.1fr)]">
      {/* Left: Form */}
      <div className="flex flex-col gap-5">
        <ToolPanel title={copy.styleTitle}>
          <div className="grid gap-3 sm:grid-cols-2">
            <ToolField label={copy.templateLabel}>
              <ToolSelect
                value={template}
                onChange={(e) => setTemplate(e.target.value as SigTemplate)}
              >
                {(Object.keys(copy.templates) as SigTemplate[]).map((k) => (
                  <option key={k} value={k}>
                    {copy.templates[k]}
                  </option>
                ))}
              </ToolSelect>
            </ToolField>

            <ToolField label={copy.accentColor}>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={data.accentColor}
                  onChange={(e) => update('accentColor', e.target.value)}
                  className="h-9 w-11 cursor-pointer border border-[var(--pt-border)] bg-transparent p-0.5"
                />
                <ToolInput
                  value={data.accentColor}
                  onChange={(e) => update('accentColor', e.target.value)}
                  className="pt-mono flex-1"
                />
              </div>
            </ToolField>
          </div>
        </ToolPanel>

        <ToolPanel title={copy.profileTitle}>
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <ToolField label={copy.fullName}>
                <ToolInput
                  value={data.fullName}
                  placeholder="Alex Chen"
                  onChange={(e) => update('fullName', e.target.value)}
                />
              </ToolField>
              <ToolField label={copy.jobTitle}>
                <ToolInput
                  value={data.jobTitle}
                  placeholder="Product Designer"
                  onChange={(e) => update('jobTitle', e.target.value)}
                />
              </ToolField>
              <ToolField label={copy.company}>
                <ToolInput
                  value={data.company}
                  placeholder="Acme Studio"
                  onChange={(e) => update('company', e.target.value)}
                />
              </ToolField>
              <ToolField label={copy.email}>
                <ToolInput
                  value={data.email}
                  placeholder="alex@example.com"
                  onChange={(e) => update('email', e.target.value)}
                />
              </ToolField>
              <ToolField label={copy.phone}>
                <ToolInput
                  value={data.phone}
                  placeholder="+1 415 555 0199"
                  onChange={(e) => update('phone', e.target.value)}
                />
              </ToolField>
              <ToolField label={copy.website}>
                <ToolInput
                  value={data.website}
                  placeholder="https://example.com"
                  onChange={(e) => update('website', e.target.value)}
                />
              </ToolField>
            </div>

            <ToolField label={copy.address}>
              <ToolInput
                value={data.address}
                placeholder="City, Country"
                onChange={(e) => update('address', e.target.value)}
              />
            </ToolField>

            <div className="grid gap-3 sm:grid-cols-3">
              <ToolField label="GitHub">
                <ToolInput
                  value={data.github}
                  placeholder="https://github.com/username"
                  onChange={(e) => update('github', e.target.value)}
                />
              </ToolField>
              <ToolField label="LinkedIn">
                <ToolInput
                  value={data.linkedin}
                  placeholder="https://linkedin.com/in/username"
                  onChange={(e) => update('linkedin', e.target.value)}
                />
              </ToolField>
              <ToolField label="X / Twitter">
                <ToolInput
                  value={data.xHandle}
                  placeholder="https://x.com/username"
                  onChange={(e) => update('xHandle', e.target.value)}
                />
              </ToolField>
            </div>

            <ToolField label={copy.avatarLabel}>
              <div className="flex flex-wrap items-center gap-2">
                <label className="pt-btn-secondary inline-flex cursor-pointer items-center gap-1.5 px-3 py-1.5 text-xs">
                  <ImagePlus className="h-3.5 w-3.5" />
                  <span>{copy.uploadAvatar}</span>
                  <input type="file" accept="image/*" className="hidden" onChange={handleAvatarUpload} />
                </label>
                {data.avatarDataUrl && (
                  <ToolButton variant="ghost" size="sm" onClick={() => update('avatarDataUrl', '')}>
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>{copy.removeAvatar}</span>
                  </ToolButton>
                )}
              </div>
            </ToolField>

            <ToolField label={copy.disclaimer}>
              <ToolTextarea
                rows={2}
                value={data.disclaimer}
                onChange={(e) => update('disclaimer', e.target.value)}
                className="text-xs"
              />
            </ToolField>
          </div>
        </ToolPanel>
      </div>

      {/* Right: Live Email Preview + HTML */}
      <div className="flex flex-col gap-5">
        <ToolPanel
          title={copy.previewTitle}
          actions={
            <ToolButton variant="primary" size="sm" onClick={copyRichHtml}>
              {copiedRich ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copiedRich ? copy.copiedRich : copy.copyRich}</span>
            </ToolButton>
          }
        >
          <div className="overflow-hidden border border-[var(--pt-border)] bg-white text-slate-900 shadow-sm">
            <div className="flex items-center gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2 text-xs text-slate-500">
              <Mail className="h-3.5 w-3.5" />
              <span>Re: Q4 Project Kickoff — {data.company || 'Workspace'}</span>
            </div>
            <div className="p-5">
              <p className="mb-5 text-sm text-slate-600">
                Best regards,
              </p>
              <div dangerouslySetInnerHTML={{ __html: html }} />
            </div>
          </div>
          <p className="mt-2.5 text-xs text-[var(--pt-ink-muted)]">{copy.pasteHint}</p>
          {copyRichError && (
            <p role="alert" className="mt-1.5 text-xs font-medium text-[var(--pt-danger)]">
              {copy.copyRichError}
            </p>
          )}
        </ToolPanel>

        <ToolPanel
          title={copy.htmlTitle}
          actions={
            <div className="flex items-center gap-2">
              <CopyButton value={html} label={copy.copyHtml} />
              <ToolButton variant="secondary" size="sm" onClick={downloadHtmlFile}>
                <Download className="h-3.5 w-3.5" />
                <span>{copy.downloadHtml}</span>
              </ToolButton>
            </div>
          }
        >
          <CodeOutput value={html} copyable={false} className="max-h-72 overflow-auto" />
        </ToolPanel>
      </div>
    </div>
  )
}
