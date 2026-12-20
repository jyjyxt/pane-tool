import { useEffect, useState } from 'react'
import {
  CodeOutput,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
  ToolTextarea,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

const SAMPLE_MESSAGE = '{"event":"invoice.paid","amount":4200}'
const SAMPLE_SECRET = 'whsec_panetool_demo_key'

const HMAC_COPY: Record<
  LocaleId,
  {
    inputEyebrow: string
    inputTitle: string
    sample: string
    clear: string
    messageLabel: string
    secretLabel: string
    secretPlaceholder: string
    algoLabel: string
    encodingLabel: string
    encodingHex: string
    encodingBase64: string
    signatureEyebrow: string
    signatureTitle: (algo: string) => string
    signaturePlaceholder: string
  }
> = {
  en: {
    inputEyebrow: 'Input',
    inputTitle: 'Message & Secret Key',
    sample: 'Sample',
    clear: 'Clear',
    messageLabel: 'Message Payload',
    secretLabel: 'Secret Key',
    secretPlaceholder: 'Secret key…',
    algoLabel: 'Hash Algorithm',
    encodingLabel: 'Output Encoding',
    encodingHex: 'Hexadecimal',
    encodingBase64: 'Base64',
    signatureEyebrow: 'Signature',
    signatureTitle: (algo) => `HMAC-${algo} Output`,
    signaturePlaceholder: 'Enter a secret key to compute HMAC signature…',
  },
  'zh-CN': {
    inputEyebrow: '输入',
    inputTitle: '消息与密钥',
    sample: '示例',
    clear: '清空',
    messageLabel: '消息内容',
    secretLabel: '密钥',
    secretPlaceholder: '输入密钥…',
    algoLabel: '哈希算法',
    encodingLabel: '输出编码',
    encodingHex: '十六进制 (Hex)',
    encodingBase64: 'Base64',
    signatureEyebrow: '签名',
    signatureTitle: (algo) => `HMAC-${algo} 签名输出`,
    signaturePlaceholder: '请输入密钥以计算 HMAC 签名…',
  },
  ja: {
    inputEyebrow: '入力',
    inputTitle: 'メッセージと秘密鍵',
    sample: 'サンプル',
    clear: 'クリア',
    messageLabel: 'メッセージペイロード',
    secretLabel: '秘密鍵',
    secretPlaceholder: '秘密鍵を入力…',
    algoLabel: 'ハッシュアルゴリズム',
    encodingLabel: '出力エンコーディング',
    encodingHex: '16進数 (Hex)',
    encodingBase64: 'Base64',
    signatureEyebrow: '署名',
    signatureTitle: (algo) => `HMAC-${algo} 出力`,
    signaturePlaceholder: 'HMAC 署名を計算するには秘密鍵を入力してください…',
  },
}

export function HmacGenerator() {
  const copy = useLocalizedCopy(HMAC_COPY)
  const [message, setMessage] = useState('')
  const [secret, setSecret] = useState('')
  const [algo, setAlgo] = useState<'SHA-256' | 'SHA-512' | 'SHA-1'>('SHA-256')
  const [encoding, setEncoding] = useState<'hex' | 'base64'>('hex')
  const [signature, setSignature] = useState('')

  useEffect(() => {
    let alive = true
    const run = async () => {
      if (!secret) {
        if (alive) setSignature('')
        return
      }
      try {
        const enc = new TextEncoder()
        const key = await crypto.subtle.importKey(
          'raw',
          enc.encode(secret),
          { name: 'HMAC', hash: algo },
          false,
          ['sign'],
        )
        const sig = await crypto.subtle.sign('HMAC', key, enc.encode(message))
        const bytes = new Uint8Array(sig)
        let formatted = ''
        if (encoding === 'base64') {
          let bin = ''
          for (const b of bytes) bin += String.fromCharCode(b)
          formatted = btoa(bin)
        } else {
          formatted = Array.from(bytes)
            .map((b) => b.toString(16).padStart(2, '0'))
            .join('')
        }
        if (alive) setSignature(formatted)
      } catch {
        if (alive) setSignature('')
      }
    }
    run()
    return () => {
      alive = false
    }
  }, [message, secret, algo, encoding])

  return (
    <div className="space-y-4">
      <ToolPanel
        eyebrow={copy.inputEyebrow}
        title={copy.inputTitle}
        actions={
          <div className="flex items-center gap-1.5">
            <ToolButton
              variant="ghost"
              size="sm"
              onClick={() => {
                setMessage(SAMPLE_MESSAGE)
                setSecret(SAMPLE_SECRET)
              }}
            >
              {copy.sample}
            </ToolButton>
            <ToolButton
              variant="ghost"
              size="sm"
              onClick={() => {
                setMessage('')
                setSecret('')
              }}
            >
              {copy.clear}
            </ToolButton>
          </div>
        }
      >
        <div className="space-y-3.5">
          <ToolField label={copy.messageLabel}>
            <ToolTextarea
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={SAMPLE_MESSAGE}
            />
          </ToolField>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <ToolField label={copy.secretLabel} className="sm:col-span-1">
              <ToolInput
                value={secret}
                onChange={(e) => setSecret(e.target.value)}
                placeholder={SAMPLE_SECRET}
              />
            </ToolField>
            <ToolField label={copy.algoLabel}>
              <ToolSelect
                value={algo}
                onChange={(e) =>
                  setAlgo(e.target.value as 'SHA-256' | 'SHA-512' | 'SHA-1')
                }
              >
                <option value="SHA-256">HMAC-SHA256</option>
                <option value="SHA-512">HMAC-SHA512</option>
                <option value="SHA-1">HMAC-SHA1</option>
              </ToolSelect>
            </ToolField>
            <ToolField label={copy.encodingLabel}>
              <ToolSelect
                value={encoding}
                onChange={(e) => setEncoding(e.target.value as 'hex' | 'base64')}
              >
                <option value="hex">{copy.encodingHex}</option>
                <option value="base64">{copy.encodingBase64}</option>
              </ToolSelect>
            </ToolField>
          </div>
        </div>
      </ToolPanel>

      <ToolPanel eyebrow={copy.signatureEyebrow} title={copy.signatureTitle(algo)}>
        <CodeOutput
          value={signature}
          placeholder={copy.signaturePlaceholder}
        />
      </ToolPanel>
    </div>
  )
}
