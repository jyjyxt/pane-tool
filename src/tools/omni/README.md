# Omni Entry System (1A) — Extension Guide

`src/tools/omni/` powers PaneTool's global `⌘V` paste, drag-and-drop router, `⌘K` instant compute, and universal payload relay. It is designed as a **priority-ordered plugin registry** so new detectors, file families, and future AI/WebMCP intent routers can be added without modifying UI components or existing tools.

## Directory Layout

- `types.ts` — Public contracts (`OmniTextDetector`, `OmniAsyncTextDetector`, `OmniFileRouteRule`, `OmniToolAction`).
- `registry.ts` — Priority registry with per-plugin `try / catch` fault isolation.
- `utils.ts` — Shared formatting and decoding helpers (`formatByteSize`, `formatLocalDate`, `resolveLocalizedText`, etc.).
- `detectors/textDetectors.ts` — Built-in synchronous text & instant-compute plugins.
- `detectors/fileRoutes.ts` — Built-in file family routing plugins.
- `detectors/index.ts` — Idempotent bootstrapper (`ensureBuiltinOmniDetectors`).
- `contentSniffer.ts` — Stable public facade (`sniffText`, `sniffTextAsync`, `sniffFiles`).
- `payloadRelay.ts` — Cross-route text/file handoff bus (`useRelayedText`, `useRelayedFiles`, plus `peekPending*` for automatic workspace fallback).
- `omniRouter.ts` — Action execution & navigation helper.

## 1. Add a New Text / Instant-Compute Detector

Append a plugin object in `detectors/textDetectors.ts` or register at runtime via `registerTextDetector(...)`:

```ts
import { registerTextDetector } from '#/tools/omni/contentSniffer'

registerTextDetector({
  id: 'pem-cert',
  priority: 88, // higher runs earlier (built-ins: 10..100)
  modes: ['search', 'paste'],
  quickCheck: (s) => s.startsWith('-----BEGIN CERTIFICATE-----'),
  detect: ({ trimmed, locale }) => ({
    kind: 'pem-cert',
    badge: 'X.509 PEM',
    title: 'TLS Certificate',
    summary: `${trimmed.length} chars`,
    fields: [{ label: 'Format', value: 'PEM', tone: 'accent' }],
    primaryCopyLabel: locale === 'zh-CN' ? '复制证书' : 'Copy PEM',
    primaryCopyValue: trimmed,
    actions: [
      {
        toolId: 'csr-generator-inspector',
        route: 'tool',
        label: locale === 'zh-CN' ? 'CSR / 证书解析' : 'Inspect Certificate',
        relayKind: 'text',
        relayText: trimmed,
      },
    ],
  }),
})
```

## 2. Add a New File Family Route

Append a rule in `detectors/fileRoutes.ts` or call `registerFileRoute(...)`:

```ts
import { registerFileRoute } from '#/tools/omni/contentSniffer'

registerFileRoute({
  id: 'font',
  priority: 65,
  kind: 'font',
  match: (file) => /\.(woff2?|ttf|otf)$/i.test(file.name),
  buildDetection: ({ files, totalBytes, subtitle }) => ({
    kind: 'font',
    badge: 'FONT',
    title: `${files.length} Font File(s)`,
    subtitle,
    files,
    totalBytes,
    actions: [/* ... */],
  }),
})
```

## 3. Wire Native Auto-Fill in Any Tool (Optional)

Every tool already receives a zero-config fallback banner (`RelayedPayloadBar`) automatically when opened from Omni. To upgrade any tool to silent native auto-fill, add 1 line inside the tool component:

```ts
useRelayedText('my-tool-id', setInput)
// or for file-based tools:
useRelayedFiles('my-tool-id', (files) => handleFiles(files))
```

## 4. Future Async / AI Intent Detector Hook

For Chrome Prompt API (`window.ai`), WebGPU classifiers, or WebMCP intent routing, register an async plugin without changing the sync pipeline:

```ts
registerAsyncTextDetector({
  id: 'browser-ai-intent',
  priority: 10,
  modes: ['paste'],
  detect: async (ctx, signal) => { /* ... */ return null },
})
```
