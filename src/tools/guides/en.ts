import type { GuideLocaleBundle } from './types'

export const EN_GUIDES: GuideLocaleBundle = {
  labels: {
    capabilitiesEyebrow: 'Capabilities',
    capabilitiesTitle: 'At a Glance',
    howToEyebrow: 'Workflow',
    howToTitle: 'How to Use',
    categoryCapabilitiesEyebrow: 'Suite Overview',
    categoryCapabilitiesTitle: 'Category Capabilities',
    noteLabel: 'Tip',
  },
  categories: {
    images: {
      summary:
        'Ten browser-native image utilities covering compression, format conversion, resizing, cropping, filters, watermarks, favicons, palettes, and EXIF scrubbing.',
      specs: [
        { label: 'Formats', value: 'PNG, JPEG, WebP, AVIF, BMP, SVG, ICO' },
        { label: 'Engine', value: '100% browser Canvas & Web APIs' },
        { label: 'Output', value: 'Full resolution, batch export, zero watermarks' },
        { label: 'Privacy', value: 'Zero server uploads — files stay on device' },
      ],
    },
    videos: {
      summary:
        'Ten local-first video utilities powered by WebCodecs hardware acceleration with automatic FFmpeg.wasm fallback for broad container compatibility.',
      specs: [
        { label: 'Containers', value: 'MP4, WebM, MOV, MKV, AVI, GIF & audio tracks' },
        { label: 'Dual Engine', value: 'WebCodecs (Mediabunny) + FFmpeg.wasm fallback' },
        { label: 'Workflows', value: 'Convert, compress, trim, crop, frames ZIP, GIF, audio' },
        { label: 'Privacy', value: '100% in-browser — no upload queues or file size caps' },
      ],
    },
    crypto: {
      summary:
        'Client-side cryptography and security utilities built on Web Crypto API for digests, UUIDs, passwords, JWT inspection, and HMAC signing.',
      specs: [
        { label: 'Algorithms', value: 'MD5, SHA-1/256/384/512, HMAC, CSPRNG' },
        { label: 'Identifiers', value: 'UUID v4, time-ordered UUID v7, NanoID' },
        { label: 'Inspection', value: 'JWT header, payload claims & expiry status' },
        { label: 'Security', value: 'Secrets and tokens never leave local memory' },
      ],
    },
    encoders: {
      summary:
        'Fast encoding, URL parsing, BigInt radix conversion, and color space tools with live WCAG accessibility contrast checks.',
      specs: [
        { label: 'Encodings', value: 'UTF-8 Base64, Base64URL, Data URI, URI codec' },
        { label: 'Numbers', value: 'BigInt Binary, Octal, Decimal, Hex & radix 2–36' },
        { label: 'Colors', value: 'HEX, RGB, HSL, CMYK + WCAG AA/AAA ratios' },
        { label: 'Runtime', value: 'Instant local evaluation with zero network calls' },
      ],
    },
    data: {
      summary:
        'Developer data tools for formatting and validating JSON, converting between JSON/YAML/CSV, and comparing text or code diffs side-by-side.',
      specs: [
        { label: 'Formats', value: 'JSON, YAML, CSV & plain text/code' },
        { label: 'Formatting', value: 'Pretty-print, minify, sort keys & syntax errors' },
        { label: 'Diff Views', value: 'Side-by-side line and inline word highlighting' },
        { label: 'Privacy', value: 'Safe for production configs & logs — zero uploads' },
      ],
    },
    web: {
      summary:
        'Network and systems utilities for cron schedules, HTTP status semantics, Unix chmod permissions, and IPv4 CIDR subnet math.',
      specs: [
        { label: 'Scheduling', value: '5-field cron plain-English parser & next runs' },
        { label: 'HTTP & Unix', value: 'RFC 1xx–5xx status index & octal/symbolic chmod' },
        { label: 'Networking', value: 'IPv4/CIDR network, broadcast, mask & host range' },
        { label: 'Runtime', value: 'Deterministic local math — works offline' },
      ],
    },
    text: {
      summary:
        'Precision text tools for testing regular expressions, converting identifier casing with UTF-8 byte counts, and generating URL slugs or placeholder copy.',
      specs: [
        { label: 'Regex', value: 'Live match highlights, capture groups & replace' },
        { label: 'Casing', value: 'camelCase, snake_case, kebab-case, PascalCase & stats' },
        { label: 'Publishing', value: 'SEO-safe URL slugs & editorial placeholder text' },
        { label: 'Runtime', value: 'Real-time local evaluation as you type' },
      ],
    },
    time: {
      summary:
        'Bidirectional Unix timestamp conversion across seconds, milliseconds, ISO 8601, and timezones, plus vector SVG QR code generation.',
      specs: [
        { label: 'Timestamps', value: 'Unix seconds, milliseconds, ISO 8601, UTC & local' },
        { label: 'QR Export', value: 'Scalable SVG & PNG with custom ink/paper colors' },
        { label: 'Precision', value: 'Live system clock + instant bidirectional parsing' },
        { label: 'Privacy', value: 'Generated locally with no tracking redirects' },
      ],
    },
  },
  tools: {
    // Hall A — Images (file-based: capabilities + concise workflow steps)
    'image-compressor': {
      summary:
        'Compresses PNG, JPEG, and WebP images directly in your browser with manual quality sliders or automatic target-KB fitting.',
      specs: [
        { label: 'Formats', value: 'JPEG, WebP, PNG (with live byte savings)' },
        { label: 'Controls', value: 'Quality slider, target KB auto-fit, max width cap' },
        { label: 'Verification', value: 'Interactive before/after split comparison' },
        { label: 'Privacy', value: '100% local Canvas processing — zero uploads' },
      ],
      steps: [
        'Drop an image (or load the sample) to inspect original dimensions and size.',
        'Pick output format and either drag the quality slider or set an exact Target KB limit.',
        'Verify sharpness with the split preview and download the compressed image.',
      ],
    },
    'image-converter': {
      summary:
        'Batch converts images and SVGs between PNG, JPEG, WebP, AVIF, BMP, and multi-size ICO locally.',
      specs: [
        { label: 'Input', value: 'PNG, JPEG, WebP, AVIF, GIF, BMP, SVG' },
        { label: 'Output', value: 'PNG, JPEG, WebP, AVIF, BMP, multi-size ICO' },
        { label: 'Batch Mode', value: 'Convert multiple files with shared export settings' },
        { label: 'Privacy', value: 'Runs locally in browser memory — zero uploads' },
      ],
      steps: [
        'Drop one or more image/SVG files into the batch queue.',
        'Choose target format, quality, and background fill for transparent images.',
        'Run local conversion and download files individually or together.',
      ],
    },
    'image-resizer': {
      summary:
        'Resizes images by exact pixel dimensions, percentage scale, or social presets with cover/contain fit and nearest-neighbor pixel-art mode.',
      specs: [
        { label: 'Sizing Modes', value: 'Exact px, percentage scale, OG/social presets' },
        { label: 'Fit Behavior', value: 'Aspect lock, cover, contain & pixel-art mode' },
        { label: 'Output', value: 'PNG, JPEG, or WebP with live dimension readout' },
        { label: 'Privacy', value: '100% client-side — originals never leave device' },
      ],
      steps: [
        'Load an image and select a social preset or enter exact width/height.',
        'Choose aspect lock, cover/contain fit, or pixel-art smoothing.',
        'Preview the resized result and download in your target format.',
      ],
    },
    'image-cropper': {
      summary:
        'Crops images interactively with locked aspect ratios, exact pixel coordinates, and optional circular avatar PNG cutout.',
      specs: [
        { label: 'Aspect Ratios', value: 'Free, 1:1, 16:9, 4:3, 3:2, 9:16, 4:5' },
        { label: 'Precision', value: 'Draggable frame + exact X/Y/W/H coordinate inputs' },
        { label: 'Masks', value: 'Rectangular crop or transparent circular avatar' },
        { label: 'Privacy', value: 'Processed locally on Canvas — zero uploads' },
      ],
      steps: [
        'Load an image into the interactive crop frame.',
        'Pick an aspect ratio preset (or circular avatar mask) and position the selection.',
        'Export the cropped PNG, JPEG, or WebP directly to disk.',
      ],
    },
    'image-transform': {
      summary:
        'Rotates images by 90° steps or free angles, mirrors horizontally/vertically, rounds corners, and adds padded borders.',
      specs: [
        { label: 'Orientation', value: '90° steps, arbitrary angle, flip H / flip V' },
        { label: 'Styling', value: 'Rounded corner radius & custom canvas padding' },
        { label: 'Background', value: 'Transparent PNG or custom solid fill color' },
        { label: 'Privacy', value: '100% local rendering — zero server round-trips' },
      ],
      steps: [
        'Drop an image into the transform workspace.',
        'Apply rotation, mirror flips, rounded corners, or canvas padding.',
        'Download the transformed image in PNG, JPEG, or WebP.',
      ],
    },
    'image-filters': {
      summary:
        'Applies real-time photo adjustments and tone presets including brightness, contrast, saturation, hue, sepia, blur, and vignette.',
      specs: [
        { label: 'Adjustments', value: 'Brightness, contrast, saturation, hue, blur, sepia' },
        { label: 'Effects', value: 'Grayscale, invert, vignette & one-click presets' },
        { label: 'Preview', value: 'Real-time Canvas rendering with instant reset' },
        { label: 'Privacy', value: '100% browser-side — zero uploads' },
      ],
      steps: [
        'Drop a photo or load the sample image.',
        'Apply a tone preset or fine-tune individual color and vignette sliders.',
        'Download the graded image at full resolution.',
      ],
    },
    'image-watermark': {
      summary:
        'Stamps custom text or logo watermarks with 9-point placement or diagonal full-frame tiling and adjustable opacity.',
      specs: [
        { label: 'Watermark Types', value: 'Custom text stamp or transparent PNG/SVG logo' },
        { label: 'Layout', value: '9-point anchor grid or diagonal full-frame tile' },
        { label: 'Controls', value: 'Opacity, scale, angle, spacing & ink color' },
        { label: 'Privacy', value: 'Stamps locally in browser — originals stay private' },
      ],
      steps: [
        'Load the image you want to brand or protect.',
        'Configure text or logo watermark, placement/tiling mode, opacity, and angle.',
        'Confirm placement in the live preview and download the result.',
      ],
    },
    'image-favicon': {
      summary:
        'Builds real multi-size favicon.ico binaries and Apple/PWA PNG icons from logos, text monograms, or emoji, plus HTML link tags.',
      specs: [
        { label: 'Sources', value: 'Uploaded image/SVG, monogram text, or emoji' },
        { label: 'Outputs', value: 'Multi-size favicon.ico, 180px Apple Touch & PWA PNGs' },
        { label: 'Code Snippet', value: 'Copy-ready HTML <link> tags included' },
        { label: 'Privacy', value: 'Packed locally in binary ICO/PNG — zero uploads' },
      ],
      steps: [
        'Upload a square logo or switch to text/emoji mode with custom colors and padding.',
        'Check legibility across 16px, 32px, 180px, and 512px previews.',
        'Download favicon.ico / PNG icons and copy the HTML head tags.',
      ],
    },
    'image-palette': {
      summary:
        'Extracts dominant color palettes from images and samples exact pixels for CSS variables, Tailwind configs, or JSON.',
      specs: [
        { label: 'Extraction', value: 'Dominant palette clustering + pixel eyedropper' },
        { label: 'Color Formats', value: 'HEX, RGB, HSL per swatch' },
        { label: 'Export', value: 'CSS custom properties, Tailwind config, JSON' },
        { label: 'Privacy', value: 'Pixel sampling runs locally in Canvas' },
      ],
      steps: [
        'Drop an image or load the sample artwork.',
        'Click any pixel to sample its exact color or adjust the palette swatch count.',
        'Copy individual colors or export the full palette as CSS, Tailwind, or JSON.',
      ],
    },
    'image-metadata': {
      summary:
        'Inspects embedded EXIF camera and GPS tags, strips hidden metadata cleanly for privacy, and exports Base64 Data URI snippets.',
      specs: [
        { label: 'Inspection', value: 'Camera model, exposure, timestamps & GPS tags' },
        { label: 'Privacy Scrub', value: 'Re-encodes clean image with EXIF/GPS removed' },
        { label: 'Developer Export', value: 'Base64 string, HTML <img> & CSS Data URI' },
        { label: 'Privacy', value: 'Sensitive EXIF/GPS never leaves your browser' },
      ],
      steps: [
        'Drop a photo to inspect its embedded EXIF, camera, and GPS tags.',
        'Review detected metadata fields or switch to the Base64 / Data URI tab.',
        'Download a metadata-stripped clean image or copy the Data URI snippet.',
      ],
    },

    // Hall V — Videos (file-based: capabilities + high-signal workflow steps)
    'video-converter': {
      summary:
        'Converts videos between MP4, WebM, MOV, and MKV locally using hardware-accelerated WebCodecs with automatic FFmpeg.wasm fallback.',
      specs: [
        { label: 'Containers', value: 'MP4 (H.264/AAC), WebM (VP9/Opus), MOV, MKV' },
        { label: 'Modes', value: 'Smart Remux (fast stream copy) or full re-encode' },
        { label: 'Engine', value: 'WebCodecs (Mediabunny) + FFmpeg.wasm fallback' },
        { label: 'Privacy', value: '100% in-browser — zero uploads or server queues' },
      ],
      steps: [
        'Drop a video file (MP4, WebM, MOV, MKV, AVI) or load the sample clip.',
        'Choose target container, quality preset, FPS, and Smart Remux or Always Re-encode.',
        'Run local conversion and download the output video.',
      ],
      note: 'Choose Smart Remux when only swapping containers (e.g. MOV/MKV to MP4) for near-instant, lossless stream copying.',
    },
    'video-compressor': {
      summary:
        'Reduces video file size locally via quality presets, automatic Target MB bitrate calculation, resolution caps, and FPS limits.',
      specs: [
        { label: 'Bitrate Control', value: 'Quality presets or Target MB auto-fit' },
        { label: 'Scale & FPS', value: 'Cap resolution (1080p/720p/480p/360p) & 30/24/15 FPS' },
        { label: 'Output', value: 'MP4 (H.264) or compact WebM (VP9), optional mute' },
        { label: 'Privacy', value: '100% local encoding — no upload file size caps' },
      ],
      steps: [
        'Drop a video to inspect original file size and estimated source bitrate.',
        'Select a compression level or enter a Target File Size (MB) plus optional resolution/FPS caps.',
        'Compress locally and download with before/after size savings.',
      ],
      note: 'Entering a Target MB automatically computes target video bitrate from clip duration — ideal for Discord, Slack, or email limits.',
    },
    'video-to-frames': {
      summary:
        'Extracts PNG, JPEG, or WebP still frames from video by FPS interval, fixed count, or exact timestamp with one-click ZIP export.',
      specs: [
        { label: 'Capture Modes', value: 'By FPS, fixed frame count, or single snapshot' },
        { label: 'Image Formats', value: 'PNG, JPEG, or WebP with quality setting' },
        { label: 'Export', value: 'Single frame downloads or bundled ZIP archive' },
        { label: 'Privacy', value: 'Decoded locally via WebCodecs/Canvas — zero uploads' },
      ],
      steps: [
        'Load a video and optionally set a start/end range on the timeline.',
        'Choose extraction mode (FPS, total frame count, or current frame) and image format.',
        'Extract frames locally and download individually or as a ZIP archive.',
      ],
    },
    'video-to-gif': {
      summary:
        'Converts video clips into optimized looping animated GIFs with clip trimming, custom FPS, output width, and color palette control.',
      specs: [
        { label: 'Controls', value: 'Start/end trim, FPS (5–24), width & color count' },
        { label: 'Palette', value: 'Adaptive palette quantization for smaller GIFs' },
        { label: 'Engine', value: 'Local frame capture + GIF encoder / FFmpeg fallback' },
        { label: 'Privacy', value: '100% client-side — zero watermarks, zero uploads' },
      ],
      steps: [
        'Drop a video and trim to the short segment you want to loop.',
        'Adjust GIF width, FPS, and palette colors to balance smoothness and file size.',
        'Generate the looping GIF locally and download.',
      ],
    },
    'video-trimmer': {
      summary:
        'Cuts video clips accurately using timeline sliders, playhead In/Out markers, and fast lossless stream copy or frame-accurate re-encode.',
      specs: [
        { label: 'Timeline', value: 'Dual-handle range slider + playhead In/Out markers' },
        { label: 'Cut Modes', value: 'Fast lossless stream copy or frame-accurate re-encode' },
        { label: 'Output', value: 'MP4, WebM, MOV, or MKV preserving source quality' },
        { label: 'Privacy', value: 'Processed locally in browser — zero uploads' },
      ],
      steps: [
        'Load a video and scrub the preview to find exact In and Out points.',
        'Choose Fast Copy (keyframe-aligned, instant) or Frame-Accurate Re-encode.',
        'Click Trim Video and download the cut segment.',
      ],
    },
    'video-resize-crop': {
      summary:
        'Crops videos to 16:9, 9:16, 1:1, or 4:5 with live framing preview and scales output to 4K, 1080p, 720p, or custom pixels.',
      specs: [
        { label: 'Aspect Presets', value: 'Original, 16:9, 9:16 (Shorts/Reels), 1:1, 4:5, custom' },
        { label: 'Scaling', value: '4K, 1080p, 720p, 480p, or custom width/height' },
        { label: 'Preview', value: 'Live visual framing overlay before encoding' },
        { label: 'Privacy', value: '100% local encoding — zero server uploads' },
      ],
      steps: [
        'Drop a video to open the interactive framing preview.',
        'Pick an aspect ratio preset, adjust crop position, and select output resolution.',
        'Encode locally and download the reframed video.',
      ],
    },
    'video-transform': {
      summary:
        'Rotates sideways or upside-down videos by 90°, 180°, or 270° and mirrors horizontally or vertically with live orientation preview.',
      specs: [
        { label: 'Rotation', value: '90° CW, 180°, 270° CW (90° CCW)' },
        { label: 'Mirroring', value: 'Horizontal flip & vertical flip (combinable)' },
        { label: 'Output', value: 'MP4 or WebM with baked-in orientation' },
        { label: 'Privacy', value: 'Processed locally in your browser — zero uploads' },
      ],
      steps: [
        'Load the video whose rotation or mirroring needs correction.',
        'Combine 90°/180°/270° rotation and horizontal/vertical flips in the live preview.',
        'Export the properly oriented video to disk.',
      ],
    },
    'video-speed-mute': {
      summary:
        'Changes video playback speed from 0.25× slow motion to 4× timelapse with synced audio, or strips audio tracks completely.',
      specs: [
        { label: 'Speed Range', value: '0.25×, 0.5×, 0.75×, 1.25×, 1.5×, 2×, 4×' },
        { label: 'Audio Handling', value: 'Tempo-synced audio track or full mute strip' },
        { label: 'Output', value: 'MP4 or WebM compatible across players' },
        { label: 'Privacy', value: '100% browser-side — zero uploads' },
      ],
      steps: [
        'Drop a video into the workspace.',
        'Pick a speed multiplier (slow motion or timelapse) and toggle audio sync or mute.',
        'Run local processing and download the retimed or silent video.',
      ],
    },
    'video-to-audio': {
      summary:
        'Extracts audio tracks from video files into WAV, MP3, M4A (AAC), or OGG with optional start/end clip trimming.',
      specs: [
        { label: 'Audio Formats', value: 'WAV (lossless), MP3, M4A (AAC), OGG' },
        { label: 'Controls', value: 'Bitrate preset + optional start/end clip trim' },
        { label: 'Preview', value: 'Built-in audio playback before saving' },
        { label: 'Privacy', value: 'Demuxed & encoded locally — zero server uploads' },
      ],
      steps: [
        'Load a video containing an audio stream.',
        'Select output audio format, bitrate, and optional start/end trim range.',
        'Extract locally, audition the result, and download.',
      ],
    },
    'video-inspector': {
      summary:
        'Probes video container metadata, codecs, bitrate, FPS, color space, and audio streams, and generates downloadable thumbnail contact sheets.',
      specs: [
        { label: 'Stream Probe', value: 'Container, duration, bitrate, video/audio codecs, FPS' },
        { label: 'Track Details', value: 'Resolution, rotation, color space, channels, sample rate' },
        { label: 'Contact Sheet', value: 'Configurable N×M thumbnail grid with timestamps' },
        { label: 'Privacy', value: 'Parsed locally in browser — zero file uploads' },
      ],
      steps: [
        'Drop any video file to inspect container metadata and track streams immediately.',
        'Review codec details, WebCodecs decodability, and embedded container tags.',
        'Optionally set grid rows/columns and export a timestamped thumbnail contact sheet.',
      ],
    },

    // Hall B — Crypto & Security
    'hash-generator': {
      summary:
        'Computes MD5, SHA-1, SHA-256, SHA-384, and SHA-512 cryptographic digests simultaneously in HEX or Base64.',
      specs: [
        { label: 'Algorithms', value: 'MD5, SHA-1, SHA-256, SHA-384, SHA-512' },
        { label: 'Output', value: 'Lowercase/uppercase HEX & Base64' },
        { label: 'Engine', value: 'Native Web Crypto API (SubtleCrypto)' },
        { label: 'Privacy', value: 'Hashed strictly in local memory — zero network calls' },
      ],
      note: 'Use SHA-256 or SHA-512 for integrity checks; MD5 and SHA-1 are provided for legacy checksum compatibility.',
    },
    'uuid-generator': {
      summary:
        'Generates cryptographically random UUID v4, time-sortable UUID v7, and compact NanoIDs individually or in batches.',
      specs: [
        { label: 'ID Types', value: 'UUID v4, time-ordered UUID v7, NanoID' },
        { label: 'Batch Mode', value: 'Single or bulk generation with one-click copy' },
        { label: 'Randomness', value: 'Hardware-backed crypto.getRandomValues()' },
        { label: 'Formatting', value: 'Toggle hyphens, uppercase & custom lengths' },
      ],
      note: 'Prefer UUID v7 for database primary keys to preserve chronological B-tree index locality.',
    },
    'password-generator': {
      summary:
        'Generates high-entropy random passwords and diceware-style passphrases with live Shannon entropy bit scoring.',
      specs: [
        { label: 'Modes', value: 'Character passwords & multi-word passphrases' },
        { label: 'Controls', value: 'Length, character sets & exclude ambiguous glyphs' },
        { label: 'Metrics', value: 'Live entropy bits and strength rating' },
        { label: 'Security', value: 'Client-side CSPRNG — never stored or transmitted' },
      ],
    },
    'jwt-decoder': {
      summary:
        'Decodes JSON Web Tokens into formatted Header, Payload, and Signature views with automatic iat/exp expiration checks.',
      specs: [
        { label: 'Decoded Parts', value: 'Header JSON, Payload claims & Base64URL signature' },
        { label: 'Time Checks', value: 'Human-readable exp/iat/nbf & expiration status' },
        { label: 'Compatibility', value: 'HS256, RS256, ES256 & standard RFC 7519 JWTs' },
        { label: 'Security', value: 'Tokens stay strictly local — safe for production debug' },
      ],
      note: 'Decoding inspects Base64URL claims locally without verifying the cryptographic signature against a secret or JWKS key.',
    },
    'hmac-generator': {
      summary:
        'Generates HMAC-SHA256, HMAC-SHA512, and HMAC-SHA1 signatures locally for webhook verification and API request signing.',
      specs: [
        { label: 'Algorithms', value: 'HMAC-SHA256, HMAC-SHA512, HMAC-SHA1' },
        { label: 'Output', value: 'HEX and Base64 signature formats' },
        { label: 'Engine', value: 'Browser-native Web Crypto API' },
        { label: 'Security', value: 'Signing secrets never leave your browser tab' },
      ],
      steps: [
        'Paste the raw request body or webhook payload into the message input.',
        'Enter your secret key and select the matching HMAC algorithm.',
        'Compare or copy the resulting HEX or Base64 digest.',
      ],
    },

    // Hall C — Encoders & Colors
    base64: {
      summary:
        'Encodes and decodes UTF-8 safe Base64 and Base64URL strings, plus converts local files directly into Data URIs.',
      specs: [
        { label: 'Variants', value: 'Standard Base64 & URL-safe Base64URL' },
        { label: 'Unicode', value: 'Full UTF-8 support (CJK, emoji, multi-byte text)' },
        { label: 'File Mode', value: 'Local file-to-Data-URI converter included' },
        { label: 'Privacy', value: '100% client-side — zero uploads' },
      ],
      note: 'Switch to Base64URL when embedding tokens in URLs or JWT segments to avoid + and / escaping.',
    },
    'url-parser': {
      summary:
        'Inspects URL segments and decoded query parameters alongside encodeURI / encodeURIComponent helpers.',
      specs: [
        { label: 'Segments', value: 'Protocol, host, port, pathname, hash & query table' },
        { label: 'Codec', value: 'encodeURI / encodeURIComponent & full decoding' },
        { label: 'Precision', value: 'Native browser URL & URLSearchParams parsing' },
        { label: 'Privacy', value: 'Local evaluation — safe for signed URLs & tokens' },
      ],
    },
    'number-base': {
      summary:
        'Converts arbitrarily large integers across Binary, Octal, Decimal, Hexadecimal, and custom radix 2–36 using BigInt.',
      specs: [
        { label: 'Bases', value: 'Binary (2), Octal (8), Decimal (10), Hex (16), Radix 2–36' },
        { label: 'Precision', value: 'JavaScript BigInt — no 53-bit overflow limit' },
        { label: 'Readability', value: 'Live bit length & synchronized multi-base views' },
        { label: 'Runtime', value: 'Instant local calculation' },
      ],
    },
    'color-converter': {
      summary:
        'Converts colors across HEX, RGB, HSL, and CMYK while computing live WCAG 2.1 AA/AAA contrast ratios.',
      specs: [
        { label: 'Color Models', value: 'HEX, RGB, HSL, CMYK + interactive picker' },
        { label: 'Accessibility', value: 'Live WCAG AA/AAA normal & large text checks' },
        { label: 'Preview', value: 'Real-time foreground/background legibility swatch' },
        { label: 'Export', value: 'One-click CSS value copy' },
      ],
      note: 'WCAG AA requires at least 4.5:1 for normal body text and 3.0:1 for large headings or UI controls.',
    },

    // Hall D — Data & Diff
    'json-formatter': {
      summary:
        'Prettifies, minifies, validates, and sorts JSON keys locally with syntax diagnostics, byte size, and nesting depth metrics.',
      specs: [
        { label: 'Operations', value: 'Format (2/4 spaces or tabs), Minify, Sort Keys' },
        { label: 'Diagnostics', value: 'Instant syntax validation with error location' },
        { label: 'Metrics', value: 'Byte size, key count & maximum nesting depth' },
        { label: 'Privacy', value: '100% local — safe for API payloads and configs' },
      ],
    },
    'json-yaml-csv': {
      summary:
        'Converts structured data bidirectionally between JSON, YAML configuration files, and tabular CSV datasets locally.',
      specs: [
        { label: 'Conversions', value: 'JSON ↔ YAML ↔ CSV bidirectional support' },
        { label: 'Use Cases', value: 'Kubernetes/CI YAML configs & spreadsheet CSV data' },
        { label: 'Validation', value: 'Immediate parse diagnostics before export' },
        { label: 'Privacy', value: 'Processed locally with zero server uploads' },
      ],
      steps: [
        'Choose source and target formats (JSON, YAML, or CSV).',
        'Paste your structured input to validate and convert instantaneously.',
        'Copy or download the converted output.',
      ],
    },
    'text-diff': {
      summary:
        'Compares two text or code snippets side-by-side with line-level or inline word-level addition and deletion highlights.',
      specs: [
        { label: 'Granularity', value: 'Line-level diff & inline word highlighting' },
        { label: 'Summary', value: 'Added, removed & unchanged line counts' },
        { label: 'Use Cases', value: 'Config audits, JSON patches, prose & code reviews' },
        { label: 'Privacy', value: 'Runs locally — safe for proprietary source code' },
      ],
      steps: [
        'Paste the original snippet on the left and the revised version on the right.',
        'Toggle line vs. inline word granularity to pinpoint exact edits.',
        'Review highlighted insertions and deletions directly in the diff pane.',
      ],
    },

    // Hall E — Web & Network
    'cron-explainer': {
      summary:
        'Translates 5-field Unix cron schedules into plain language and previews upcoming execution timestamps.',
      specs: [
        { label: 'Syntax', value: 'Standard 5-field cron (min, hour, dom, month, dow)' },
        { label: 'Operators', value: 'Supports *, /, -, and comma-separated lists' },
        { label: 'Preview', value: 'Upcoming scheduled run timestamps & presets' },
        { label: 'Runtime', value: 'Evaluated locally against your system timezone' },
      ],
      note: 'Standard Unix cron uses 5 fields (minute through day-of-week); seconds-based 6-field Quartz syntax is not used here.',
    },
    'http-status': {
      summary:
        'Fast offline-ready reference for HTTP 1xx through 5xx status codes with concise RFC semantics and API usage context.',
      specs: [
        { label: 'Coverage', value: '1xx Informational through 5xx Server Error codes' },
        { label: 'Search', value: 'Filter instantly by code number, phrase, or class' },
        { label: 'Details', value: 'Concise RFC semantics & practical API guidance' },
        { label: 'Runtime', value: 'Zero-latency local index' },
      ],
    },
    'chmod-calculator': {
      summary:
        'Calculates Unix file permission octals (e.g. 755, 644), symbolic rwx strings, and ready-to-run chmod CLI commands.',
      specs: [
        { label: 'Formats', value: 'Octal (000–777), symbolic (-rwxr-xr-x) & CLI command' },
        { label: 'Scopes', value: 'Owner (u), Group (g), and Public/Others (o)' },
        { label: 'Matrix', value: 'Interactive Read (4), Write (2), Execute (1) flags' },
        { label: 'Presets', value: 'Quick picks for 644, 755, 600 & 700' },
      ],
      note: 'Common defaults: 644 for regular files, 755 for executables/directories, and 600 for private SSH keys.',
    },
    'ipv4-subnet': {
      summary:
        'Computes IPv4/CIDR network address, broadcast address, subnet mask, wildcard mask, usable host range, and binary octets.',
      specs: [
        { label: 'Input', value: 'IPv4 address + CIDR prefix (/0 to /32)' },
        { label: 'Outputs', value: 'Network, broadcast, first/last host & usable count' },
        { label: 'Bit View', value: 'Subnet mask, wildcard mask & 32-bit binary breakdown' },
        { label: 'Runtime', value: 'Exact local bitwise calculation' },
      ],
    },

    // Hall F — Text & Regex
    'regex-tester': {
      summary:
        'Tests JavaScript regular expressions with live match highlighting, capture group extraction, flags, and replacement previews.',
      specs: [
        { label: 'Flags', value: 'g (global), i (case-insensitive), m (multiline), s, u' },
        { label: 'Inspection', value: 'Inline match highlights & numbered capture groups' },
        { label: 'Replace', value: 'Live $1/$2 substitution preview' },
        { label: 'Runtime', value: 'Evaluated locally with instant syntax diagnostics' },
      ],
      steps: [
        'Enter a JavaScript regex pattern and toggle flags (g, i, m, s, u).',
        'Paste sample text to verify match spans and captured group values.',
        'Optionally enter a replacement template to preview substituted output.',
      ],
    },
    'case-converter': {
      summary:
        'Converts strings across camelCase, PascalCase, snake_case, kebab-case, CONSTANT_CASE, and Title Case with UTF-8 byte stats.',
      specs: [
        { label: 'Conventions', value: 'camelCase, PascalCase, snake_case, kebab-case, UPPER' },
        { label: 'Metrics', value: 'Characters, words, lines & UTF-8 byte length' },
        { label: 'Use Cases', value: 'Identifier refactoring, API keys & CSS naming' },
        { label: 'Runtime', value: 'Real-time local updates with one-click copy' },
      ],
    },
    'slug-lorem': {
      summary:
        'Turns titles into clean SEO-safe URL slugs and generates configurable placeholder paragraphs for UI layouts.',
      specs: [
        { label: 'Slugify', value: 'Lowercase cleanup, custom separator & ASCII folding' },
        { label: 'Placeholder Copy', value: 'Configurable paragraphs, sentences & word counts' },
        { label: 'Use Cases', value: 'Blog permalinks, routes & typography wireframes' },
        { label: 'Runtime', value: 'Instant local generation — zero API calls' },
      ],
    },

    // Hall G — Time & Media
    timestamp: {
      summary:
        'Converts Unix epoch timestamps bidirectionally between seconds, milliseconds, ISO 8601, UTC, and local timezones.',
      specs: [
        { label: 'Units', value: 'Unix seconds (10-digit) & milliseconds (13-digit)' },
        { label: 'Formats', value: 'ISO 8601, RFC 2822, UTC & browser local time' },
        { label: 'Live Clock', value: 'Real-time epoch ticker with one-click copy' },
        { label: 'Runtime', value: 'Deterministic client-side Date/Intl conversion' },
      ],
    },
    'qr-code': {
      summary:
        'Generates crisp, scannable vector SVG and PNG QR codes with custom ink/paper colors and configurable error correction.',
      specs: [
        { label: 'Export', value: 'Lossless vector SVG & high-resolution PNG' },
        { label: 'Error Correction', value: 'L (7%), M (15%), Q (25%), H (30%)' },
        { label: 'Styling', value: 'Custom foreground/background colors, margin & size' },
        { label: 'Privacy', value: 'Direct local QR encoding — no tracking URLs' },
      ],
      steps: [
        'Enter a URL, Wi-Fi config, or text payload.',
        'Choose error-correction level (M or Q recommended for print) and custom colors.',
        'Download crisp vector SVG/PNG or copy inline SVG markup.',
      ],
    },
  },
}
