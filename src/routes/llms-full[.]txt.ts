import { createFileRoute } from '@tanstack/react-router'
import {
  SITE_NAME,
  SITE_URL,
  buildCanonicalUrl,
  buildHomeDescription,
} from '#/lib/seo'
import { sqliteCatalogRepository } from '#/tools/catalog/sqliteRepository'
import { TOOL_CATEGORIES } from '#/tools/categories'

async function buildLlmsFullTxt(): Promise<string> {
  const [groups, lastmod] = await Promise.all([
    sqliteCatalogRepository.listAllIndexableToolsWithGuides(),
    sqliteCatalogRepository.getCatalogLastModified(),
  ])

  const groupMap = new Map(groups.map((g) => [g.categoryId, g.tools]))
  const indexableTotal = groups.reduce((sum, g) => sum + g.tools.length, 0)

  const lines: string[] = [
    `# ${SITE_NAME} — Full Tool Reference`,
    '',
    `> ${buildHomeDescription(indexableTotal)}`,
    '',
    `- **Canonical URL**: ${SITE_URL}/`,
    `- **Concise Index**: ${SITE_URL}/llms.txt`,
    `- **Sitemap Index**: ${SITE_URL}/sitemap.xml`,
    `- **Privacy Policy**: ${SITE_URL}/privacy`,
    `- **Catalog Updated**: ${lastmod}`,
    `- **Total Tools**: ${indexableTotal} across ${TOOL_CATEGORIES.length} categories`,
    '- **Execution Model**: 100% client-side in-browser (Web APIs, Canvas, WebCodecs/Mediabunny, FFmpeg.wasm, Web Crypto, Tesseract WASM). Zero server uploads, zero accounts, zero watermarks.',
    '',
    '## Standalone Flagship Tools',
    '',
    '### AirPane — Free Browser AirDrop Alternative & P2P File Transfer',
    `- **URL**: ${buildCanonicalUrl('/airpane')}`,
    '- **Summary**: Zero-install, zero-cloud WebRTC P2P file, full-quality photo, clipboard, and folder transfer between iPhone, Android, Windows, Mac, and Linux. Alternative to AirDrop, Snapdrop, PairDrop, and LocalSend.',
    '- **Capabilities**: Network: Same-Wi-Fi Nearby Radar auto-discovery + cross-network Wi-Fi/4G/5G QR or 6-char code | Privacy: DTLS end-to-end encrypted, 0 bytes of files stored on servers | Large Files: No server size cap, nested folder trees, direct-to-disk streaming on desktop Chrome/Edge, 1-click ZIP | Extras: Accept/decline gate, trusted devices, 15-min auto-reconnect, 24-hour resumable checkpoints, Cmd/Ctrl+V clipboard beam, 1-tap routing to local OCR/AI Cutout/PDF tools, plus built-in signature pad and barcode scanner modes.',
    '- **When to Use**: Use AirPane when both devices are online and you want instant, uncompressed P2P transfer of photos, large videos, or entire folders.',
    '',
    '### GhostDrop — Zero-Knowledge One-Time Secret, ID Photo & File Sharing',
    `- **URL**: ${buildCanonicalUrl('/drop')}`,
    '- **Summary**: Free zero-knowledge burn-after-reading alternative to OneTimeSecret and Privnote for sharing passwords, API keys, .env snippets, ID photos, and files (up to 5 MB / 5 files) without leaving plaintext in Slack, Discord, Teams, Telegram, or WeChat history.',
    '- **Capabilities**: Encryption: Client-side AES-256-GCM with decryption key strictly in URL #fragment (never sent to server) | Limits: Text + up to 5 files (5 MB total) | Expiry: 1, 3, 5, or 10 views; 5 min / 10 min / 1 hour / 24 hour auto-expiration; instant sender revoke | Preview-Safe: Chat link-preview bots (Slack, Discord, Teams, Telegram, WeChat) never burn envelopes; 60s single-session retry lock on flaky mobile networks | Photo Guard: Automatic GPS/EXIF metadata stripping, anti-misuse watermarks, permanent pixel mosaic/black-bar redaction | Access: Optional extra passcode (5 safe retries) and optional 6-char cross-device pickup code.',
    '- **When to Use**: Use GhostDrop when sending asynchronous secrets, credentials, ID photos, or small files (< 5 MB) that must self-destruct after reading.',
    '',
    '### AI Privacy Airlock — Reversible Local Prompt & Screenshot Redaction',
    `- **URL**: ${buildCanonicalUrl('/airlock')}`,
    '- **Summary**: Mask API keys, secrets, PII, and screenshots locally before pasting into ChatGPT or Claude, then restore real values in one click from RAM with zero uploads.',
    '',
    '### Batch Image Processor — Reusable Image Recipe Pipeline',
    `- **URL**: ${buildCanonicalUrl('/workflows')}`,
    '- **Summary**: Batch resize, crop, compress, watermark, filter, and strip EXIF from folders of images locally in your browser with shareable recipe pipelines.',
    '',
    '### HookBin — Live Temporary Webhook Catcher & HTTP Request Inspector',
    `- **URL**: ${buildCanonicalUrl('/hookbin')}`,
    '- **Summary**: Generate an instant temporary public webhook URL without signup to inspect Stripe, GitHub, and Slack payloads live, configure mock responses, and replay via cURL.',
    '',
  ]

  for (const category of TOOL_CATEGORIES) {
    const tools = groupMap.get(category.id) ?? []
    lines.push(
      `## ${category.name} (${tools.length} tools) — ${buildCanonicalUrl(`/${category.id}`)}`,
    )
    lines.push('')
    lines.push(category.description)
    lines.push('')

    for (const tool of tools) {
      const url = buildCanonicalUrl(`/tools/${tool.id}`)
      lines.push(`### ${tool.name}`)
      lines.push(`- **URL**: ${url}`)
      lines.push(`- **Summary**: ${tool.guide?.summary ?? tool.description}`)
      if (tool.guide?.specs?.length) {
        const specsText = tool.guide.specs
          .map((spec) => `${spec.label}: ${spec.value}`)
          .join(' | ')
        lines.push(`- **Capabilities**: ${specsText}`)
      }
      if (tool.guide?.steps?.length) {
        lines.push(
          `- **Workflow**: ${tool.guide.steps.map((s, i) => `${i + 1}) ${s}`).join(' ')}`,
        )
      }
      if (tool.guide?.note) {
        lines.push(`- **Note**: ${tool.guide.note}`)
      }
      lines.push('')
    }
  }

  return `${lines.join('\n').trimEnd()}\n`
}

export const Route = createFileRoute('/llms-full.txt')({
  server: {
    handlers: {
      GET: async () =>
        new Response(await buildLlmsFullTxt(), {
          status: 200,
          headers: {
            'Content-Type': 'text/plain; charset=utf-8',
            'Cache-Control': 'public, max-age=3600, s-maxage=86400',
          },
        }),
    },
  },
})
