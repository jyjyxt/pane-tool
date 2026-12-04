import { useEffect, useState } from 'react'
import {
  CodeOutput,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
  ToolTextarea,
} from '#/components/ui/Primitives'

export function HmacGenerator() {
  const [message, setMessage] = useState('{"event":"invoice.paid","amount":4200}')
  const [secret, setSecret] = useState('whsec_panetool_demo_key')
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
      <ToolPanel eyebrow="Input" title="Message & Secret Key">
        <div className="space-y-3.5">
          <ToolField label="Message Payload">
            <ToolTextarea
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
            />
          </ToolField>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <ToolField label="Secret Key" className="sm:col-span-1">
              <ToolInput
                value={secret}
                onChange={(e) => setSecret(e.target.value)}
                placeholder="Secret key…"
              />
            </ToolField>
            <ToolField label="Hash Algorithm">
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
            <ToolField label="Output Encoding">
              <ToolSelect
                value={encoding}
                onChange={(e) => setEncoding(e.target.value as 'hex' | 'base64')}
              >
                <option value="hex">Hexadecimal</option>
                <option value="base64">Base64</option>
              </ToolSelect>
            </ToolField>
          </div>
        </div>
      </ToolPanel>

      <ToolPanel eyebrow="Signature" title={`HMAC-${algo} Output`}>
        <CodeOutput
          value={signature}
          placeholder="Enter a secret key to compute HMAC signature…"
        />
      </ToolPanel>
    </div>
  )
}
