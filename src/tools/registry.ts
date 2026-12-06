import {
  Activity,
  AlarmClock,
  AppWindow,
  ArrowLeftRight,
  Binary,
  Braces,
  Calculator,
  CalendarClock,
  CalendarDays,
  CaseSensitive,
  Clock,
  Crop,
  FileDiff,
  FileImage,
  FileSpreadsheet,
  Film,
  Fingerprint,
  Flame,
  Gauge,
  Globe2,
  Hash,
  Hourglass,
  ImageDown,
  Images,
  Info,
  KeyRound,
  Link2,
  Lock,
  Maximize2,
  Monitor,
  Music,
  Network,
  Palette,
  Pipette,
  QrCode,
  Regex,
  RotateCw,
  Scissors,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  Stamp,
  TerminalSquare,
  Timer,
  Watch,
} from 'lucide-react'
import { lazy } from 'react'
import type { ComponentType } from 'react'
import type { ToolDefinition } from './types'

function lazyTool<TModule extends Record<string, unknown>, TKey extends keyof TModule>(
  loader: () => Promise<TModule>,
  exportName: TKey,
): ComponentType {
  return lazy(async () => {
    const mod = await loader()
    return { default: mod[exportName] as ComponentType }
  })
}

const AlarmClockTool = lazyTool(() => import('./impl/AlarmClockTool'), 'AlarmClockTool')
const Base64Tool = lazyTool(() => import('./impl/Base64Tool'), 'Base64Tool')
const CaseConverter = lazyTool(() => import('./impl/CaseConverter'), 'CaseConverter')
const ChmodCalculator = lazyTool(() => import('./impl/ChmodCalculator'), 'ChmodCalculator')
const ColorConverter = lazyTool(() => import('./impl/ColorConverter'), 'ColorConverter')
const CountdownTimerTool = lazyTool(() => import('./impl/CountdownTimerTool'), 'CountdownTimerTool')
const CronExplainer = lazyTool(() => import('./impl/CronExplainer'), 'CronExplainer')
const DateCalculatorTool = lazyTool(() => import('./impl/DateCalculatorTool'), 'DateCalculatorTool')
const DiffChecker = lazyTool(() => import('./impl/DiffChecker'), 'DiffChecker')
const FullscreenClockTool = lazyTool(() => import('./impl/FullscreenClockTool'), 'FullscreenClockTool')
const HashGenerator = lazyTool(() => import('./impl/HashGenerator'), 'HashGenerator')
const HmacGenerator = lazyTool(() => import('./impl/HmacGenerator'), 'HmacGenerator')
const HttpStatusTool = lazyTool(() => import('./impl/HttpStatusTool'), 'HttpStatusTool')
const ImageCompressorTool = lazyTool(() => import('./impl/ImageCompressorTool'), 'ImageCompressorTool')
const ImageConverterTool = lazyTool(() => import('./impl/ImageConverterTool'), 'ImageConverterTool')
const ImageCropperTool = lazyTool(() => import('./impl/ImageCropperTool'), 'ImageCropperTool')
const ImageFaviconTool = lazyTool(() => import('./impl/ImageFaviconTool'), 'ImageFaviconTool')
const ImageFiltersTool = lazyTool(() => import('./impl/ImageFiltersTool'), 'ImageFiltersTool')
const ImageMetadataTool = lazyTool(() => import('./impl/ImageMetadataTool'), 'ImageMetadataTool')
const ImagePaletteTool = lazyTool(() => import('./impl/ImagePaletteTool'), 'ImagePaletteTool')
const ImageResizerTool = lazyTool(() => import('./impl/ImageResizerTool'), 'ImageResizerTool')
const ImageTransformTool = lazyTool(() => import('./impl/ImageTransformTool'), 'ImageTransformTool')
const ImageWatermarkTool = lazyTool(() => import('./impl/ImageWatermarkTool'), 'ImageWatermarkTool')
const IntervalTimerTool = lazyTool(() => import('./impl/IntervalTimerTool'), 'IntervalTimerTool')
const Ipv4SubnetTool = lazyTool(() => import('./impl/Ipv4SubnetTool'), 'Ipv4SubnetTool')
const JsonFormatter = lazyTool(() => import('./impl/JsonFormatter'), 'JsonFormatter')
const JsonYamlCsvTool = lazyTool(() => import('./impl/JsonYamlCsvTool'), 'JsonYamlCsvTool')
const JwtDecoder = lazyTool(() => import('./impl/JwtDecoder'), 'JwtDecoder')
const NumberBaseTool = lazyTool(() => import('./impl/NumberBaseTool'), 'NumberBaseTool')
const PasswordGenerator = lazyTool(() => import('./impl/PasswordGenerator'), 'PasswordGenerator')
const PomodoroTimerTool = lazyTool(() => import('./impl/PomodoroTimerTool'), 'PomodoroTimerTool')
const QrCodeTool = lazyTool(() => import('./impl/QrCodeTool'), 'QrCodeTool')
const RegexTester = lazyTool(() => import('./impl/RegexTester'), 'RegexTester')
const SlugLoremTool = lazyTool(() => import('./impl/SlugLoremTool'), 'SlugLoremTool')
const StopwatchTool = lazyTool(() => import('./impl/StopwatchTool'), 'StopwatchTool')
const TimeDurationTool = lazyTool(() => import('./impl/TimeDurationTool'), 'TimeDurationTool')
const TimestampTool = lazyTool(() => import('./impl/TimestampTool'), 'TimestampTool')
const UrlTool = lazyTool(() => import('./impl/UrlTool'), 'UrlTool')
const UuidGenerator = lazyTool(() => import('./impl/UuidGenerator'), 'UuidGenerator')
const VideoCompressorTool = lazyTool(() => import('./impl/VideoCompressorTool'), 'VideoCompressorTool')
const VideoConverterTool = lazyTool(() => import('./impl/VideoConverterTool'), 'VideoConverterTool')
const VideoInspectorTool = lazyTool(() => import('./impl/VideoInspectorTool'), 'VideoInspectorTool')
const VideoResizeCropTool = lazyTool(() => import('./impl/VideoResizeCropTool'), 'VideoResizeCropTool')
const VideoSpeedMuteTool = lazyTool(() => import('./impl/VideoSpeedMuteTool'), 'VideoSpeedMuteTool')
const VideoToAudioTool = lazyTool(() => import('./impl/VideoToAudioTool'), 'VideoToAudioTool')
const VideoToFramesTool = lazyTool(() => import('./impl/VideoToFramesTool'), 'VideoToFramesTool')
const VideoToGifTool = lazyTool(() => import('./impl/VideoToGifTool'), 'VideoToGifTool')
const VideoTransformTool = lazyTool(() => import('./impl/VideoTransformTool'), 'VideoTransformTool')
const VideoTrimmerTool = lazyTool(() => import('./impl/VideoTrimmerTool'), 'VideoTrimmerTool')
const WorldClockTool = lazyTool(() => import('./impl/WorldClockTool'), 'WorldClockTool')

export const TOOLS: readonly ToolDefinition[] = [
  // Hall A — Images & Graphics
  {
    id: 'image-compressor',
    code: 'A-01',
    name: 'Image Compressor',
    shortName: 'Image Compress',
    description:
      'Shrink PNG, JPEG, and WebP file sizes with quality slider, target KB auto-fit, and split compare.',
    category: 'images',
    keywords: ['image', 'compress', 'optimize', 'shrink', 'webp', 'jpeg', 'png', 'size', 'quality'],
    icon: ImageDown,
    hallCoord: { col: 0, row: 0 },
    featured: true,
    component: ImageCompressorTool,
  },
  {
    id: 'image-converter',
    code: 'A-02',
    name: 'Image Format Converter',
    shortName: 'Image Convert',
    description:
      'Batch convert images (and SVG) between PNG, JPEG, WebP, AVIF, BMP, and multi-size ICO locally.',
    category: 'images',
    keywords: ['image', 'convert', 'png', 'jpg', 'jpeg', 'webp', 'avif', 'bmp', 'ico', 'svg', 'batch'],
    icon: FileImage,
    hallCoord: { col: 1, row: 0 },
    featured: true,
    component: ImageConverterTool,
  },
  {
    id: 'image-resizer',
    code: 'A-03',
    name: 'Image Resizer & Presets',
    shortName: 'Image Resize',
    description:
      'Scale images by exact pixels, percentage, or social presets with cover/contain fit and pixel-art mode.',
    category: 'images',
    keywords: ['image', 'resize', 'scale', 'dimensions', 'social', 'og', 'thumbnail', 'pixel'],
    icon: Maximize2,
    hallCoord: { col: 2, row: 0 },
    component: ImageResizerTool,
  },
  {
    id: 'image-cropper',
    code: 'A-04',
    name: 'Image Cropper & Avatar Mask',
    shortName: 'Image Crop',
    description:
      'Interactive crop frame with aspect ratio locks, pixel coordinates, and circular avatar cutout.',
    category: 'images',
    keywords: ['image', 'crop', 'trim', 'cut', 'aspect', 'avatar', 'circle', 'profile'],
    icon: Crop,
    hallCoord: { col: 3, row: 0 },
    component: ImageCropperTool,
  },
  {
    id: 'image-transform',
    code: 'A-05',
    name: 'Rotate, Flip & Round Corners',
    shortName: 'Rotate & Round',
    description:
      'Rotate by 90° or free angle, mirror horizontally/vertically, round corners, and add canvas padding.',
    category: 'images',
    keywords: ['image', 'rotate', 'flip', 'mirror', 'rounded', 'corners', 'border radius', 'padding'],
    icon: RotateCw,
    hallCoord: { col: 4, row: 0 },
    component: ImageTransformTool,
  },
  {
    id: 'image-filters',
    code: 'A-06',
    name: 'Photo Filters & Adjustments',
    shortName: 'Photo Filters',
    description:
      'Adjust brightness, contrast, saturation, hue, sepia, blur, and vignette with instant presets.',
    category: 'images',
    keywords: ['image', 'filter', 'photo', 'brightness', 'contrast', 'grayscale', 'sepia', 'blur', 'vignette'],
    icon: SlidersHorizontal,
    hallCoord: { col: 5, row: 0 },
    component: ImageFiltersTool,
  },
  {
    id: 'image-watermark',
    code: 'A-07',
    name: 'Image Watermark Studio',
    shortName: 'Watermark',
    description:
      'Stamp custom text or logo watermarks with 9-point placement or diagonal tiled protection.',
    category: 'images',
    keywords: ['image', 'watermark', 'stamp', 'copyright', 'logo', 'tile', 'brand'],
    icon: Stamp,
    hallCoord: { col: 6, row: 0 },
    component: ImageWatermarkTool,
  },
  {
    id: 'image-favicon',
    code: 'A-08',
    name: 'Favicon & App Icon Generator',
    shortName: 'Favicon Gen',
    description:
      'Build real multi-size favicon.ico and Apple/PWA PNG icons from any logo, letters, or emoji.',
    category: 'images',
    keywords: ['favicon', 'ico', 'icon', 'apple touch', 'pwa', 'logo', 'emoji', 'tab'],
    icon: AppWindow,
    hallCoord: { col: 7, row: 0 },
    component: ImageFaviconTool,
  },
  {
    id: 'image-palette',
    code: 'A-09',
    name: 'Image Color Picker & Palette',
    shortName: 'Image Palette',
    description:
      'Pick exact pixel colors and extract dominant palettes ready for CSS variables, Tailwind, or JSON.',
    category: 'images',
    keywords: ['image', 'color', 'picker', 'eyedropper', 'palette', 'swatch', 'dominant', 'css'],
    icon: Pipette,
    hallCoord: { col: 0, row: 1 },
    component: ImagePaletteTool,
  },
  {
    id: 'image-metadata',
    code: 'A-10',
    name: 'Image EXIF Inspector & Stripper',
    shortName: 'EXIF & Base64',
    description:
      'Inspect EXIF camera/GPS metadata, scrub hidden privacy tags losslessly, and export Data URI snippets.',
    category: 'images',
    keywords: ['image', 'exif', 'metadata', 'gps', 'privacy', 'strip', 'remove', 'base64', 'data uri'],
    icon: Info,
    hallCoord: { col: 1, row: 1 },
    component: ImageMetadataTool,
  },

  // Hall V — Videos & Motion
  {
    id: 'video-converter',
    code: 'V-01',
    name: 'Video Format Converter',
    shortName: 'Video Convert',
    description:
      'Convert videos between MP4, WebM, MOV, and MKV locally with WebCodecs hardware acceleration and FFmpeg fallback.',
    category: 'videos',
    keywords: ['video', 'convert', 'mp4', 'webm', 'mov', 'mkv', 'avi', 'transcode', 'remux', 'ffmpeg'],
    icon: ArrowLeftRight,
    hallCoord: { col: 0, row: 1 },
    featured: true,
    component: VideoConverterTool,
  },
  {
    id: 'video-compressor',
    code: 'V-02',
    name: 'Video Compressor',
    shortName: 'Video Compress',
    description:
      'Reduce video file size by quality preset, target MB bitrate auto-fit, resolution cap, and FPS limit.',
    category: 'videos',
    keywords: ['video', 'compress', 'shrink', 'bitrate', 'size', 'optimize', 'mp4', 'webm'],
    icon: SlidersHorizontal,
    hallCoord: { col: 1, row: 1 },
    featured: true,
    component: VideoCompressorTool,
  },
  {
    id: 'video-to-frames',
    code: 'V-03',
    name: 'Video to Frames Extractor',
    shortName: 'To Frames',
    description:
      'Extract PNG, JPEG, or WebP image sequences by FPS, fixed frame count, or single snapshot with one-click ZIP download.',
    category: 'videos',
    keywords: ['video', 'frames', 'extract', 'screenshot', 'snapshot', 'png', 'jpg', 'sequence', 'zip'],
    icon: Images,
    hallCoord: { col: 2, row: 1 },
    component: VideoToFramesTool,
  },
  {
    id: 'video-to-gif',
    code: 'V-04',
    name: 'Video to GIF Maker',
    shortName: 'Video to GIF',
    description:
      'Turn any video clip into an optimized looping animated GIF with custom FPS, width, and palette colors.',
    category: 'videos',
    keywords: ['video', 'gif', 'animated', 'meme', 'clip', 'loop', 'convert'],
    icon: Sparkles,
    hallCoord: { col: 3, row: 1 },
    component: VideoToGifTool,
  },
  {
    id: 'video-trimmer',
    code: 'V-05',
    name: 'Video Trimmer & Cutter',
    shortName: 'Video Trim',
    description:
      'Cut video clips accurately with timeline sliders, playhead in/out points, and fast lossless copy or re-encode.',
    category: 'videos',
    keywords: ['video', 'trim', 'cut', 'clip', 'split', 'segment', 'range'],
    icon: Scissors,
    hallCoord: { col: 4, row: 1 },
    component: VideoTrimmerTool,
  },
  {
    id: 'video-resize-crop',
    code: 'V-06',
    name: 'Video Resizer & Cropper',
    shortName: 'Resize & Crop',
    description:
      'Crop videos to 16:9, 9:16, 1:1, or 4:5 with live framing preview and scale to 4K, 1080p, 720p, or custom pixels.',
    category: 'videos',
    keywords: ['video', 'resize', 'crop', 'aspect ratio', '16:9', '9:16', 'vertical', '1080p', '720p'],
    icon: Crop,
    hallCoord: { col: 5, row: 1 },
    component: VideoResizeCropTool,
  },
  {
    id: 'video-transform',
    code: 'V-07',
    name: 'Video Rotate & Flip',
    shortName: 'Rotate & Flip',
    description:
      'Rotate videos by 90°, 180°, or 270° and mirror horizontally or vertically with live preview.',
    category: 'videos',
    keywords: ['video', 'rotate', 'flip', 'mirror', 'orientation', '90', '180'],
    icon: RotateCw,
    hallCoord: { col: 6, row: 1 },
    component: VideoTransformTool,
  },
  {
    id: 'video-speed-mute',
    code: 'V-08',
    name: 'Video Speed & Mute',
    shortName: 'Speed & Mute',
    description:
      'Change video playback speed from 0.25× to 4× with synced audio or strip the audio track completely.',
    category: 'videos',
    keywords: ['video', 'speed', 'slow motion', 'fast forward', 'timelapse', 'mute', 'remove audio', 'silent'],
    icon: Gauge,
    hallCoord: { col: 7, row: 1 },
    component: VideoSpeedMuteTool,
  },
  {
    id: 'video-to-audio',
    code: 'V-09',
    name: 'Video to Audio Extractor',
    shortName: 'Extract Audio',
    description:
      'Extract audio tracks from video files into WAV, MP3, M4A (AAC), or OGG with optional clip trimming.',
    category: 'videos',
    keywords: ['video', 'audio', 'extract', 'mp3', 'wav', 'm4a', 'aac', 'ogg', 'sound'],
    icon: Music,
    hallCoord: { col: 0, row: 2 },
    component: VideoToAudioTool,
  },
  {
    id: 'video-inspector',
    code: 'V-10',
    name: 'Video Inspector & Contact Sheet',
    shortName: 'Video Info & Grid',
    description:
      'Inspect codecs, bitrate, FPS, color space, and audio streams, plus generate downloadable thumbnail contact sheets.',
    category: 'videos',
    keywords: ['video', 'metadata', 'probe', 'ffprobe', 'codec', 'fps', 'bitrate', 'contact sheet', 'thumbnail', 'grid'],
    icon: Film,
    hallCoord: { col: 1, row: 2 },
    component: VideoInspectorTool,
  },

  // Hall B — Crypto & Security
  {
    id: 'hash-generator',
    code: 'B-01',
    name: 'Hash Generator',
    shortName: 'Hash Text',
    description: 'Compute MD5, SHA-1, SHA-256, SHA-384, and SHA-512 digests in HEX or Base64.',
    category: 'crypto',
    keywords: ['md5', 'sha256', 'sha512', 'digest', 'checksum', 'crypto'],
    icon: Hash,
    hallCoord: { col: 2, row: 1 },
    featured: true,
    component: HashGenerator,
  },
  {
    id: 'uuid-generator',
    code: 'B-02',
    name: 'UUID & NanoID Generator',
    shortName: 'UUID / NanoID',
    description: 'Generate bulk UUID v4, time-ordered UUID v7, and compact NanoID strings.',
    category: 'crypto',
    keywords: ['uuid', 'guid', 'ulid', 'nanoid', 'id', 'random'],
    icon: Fingerprint,
    hallCoord: { col: 3, row: 1 },
    component: UuidGenerator,
  },
  {
    id: 'password-generator',
    code: 'B-03',
    name: 'Token & Password Generator',
    shortName: 'Token Gen',
    description: 'Cryptographically secure passwords and API tokens with entropy scoring.',
    category: 'crypto',
    keywords: ['password', 'token', 'secret', 'entropy', 'random', 'key'],
    icon: KeyRound,
    hallCoord: { col: 4, row: 1 },
    component: PasswordGenerator,
  },
  {
    id: 'jwt-decoder',
    code: 'B-04',
    name: 'JWT Decoder & Inspector',
    shortName: 'JWT Decoder',
    description: 'Decode JWT headers, payload claims, expiration windows, and signatures locally.',
    category: 'crypto',
    keywords: ['jwt', 'json web token', 'auth', 'bearer', 'claims', 'decode'],
    icon: Lock,
    hallCoord: { col: 5, row: 1 },
    featured: true,
    component: JwtDecoder,
  },
  {
    id: 'hmac-generator',
    code: 'B-05',
    name: 'HMAC Signature Generator',
    shortName: 'HMAC Signer',
    description: 'Sign webhook payloads using HMAC-SHA256, SHA-512, or SHA-1 with a secret key.',
    category: 'crypto',
    keywords: ['hmac', 'signature', 'webhook', 'sha256', 'auth'],
    icon: ShieldAlert,
    hallCoord: { col: 6, row: 1 },
    component: HmacGenerator,
  },

  // Hall C — Encoders & Colors
  {
    id: 'base64',
    code: 'C-01',
    name: 'Base64 Encoder & Decoder',
    shortName: 'Base64 Codec',
    description: 'UTF-8 safe Base64 and Base64URL codec plus local file-to-Data-URI encoder.',
    category: 'encoders',
    keywords: ['base64', 'encode', 'decode', 'data uri', 'binary', 'utf8'],
    icon: Binary,
    hallCoord: { col: 1, row: 2 },
    featured: true,
    component: Base64Tool,
  },
  {
    id: 'url-parser',
    code: 'C-02',
    name: 'URL Parser & Codec',
    shortName: 'URL Parser',
    description: 'Inspect URL segments, query parameters, and encode/decode URI components.',
    category: 'encoders',
    keywords: ['url', 'uri', 'query', 'params', 'encodeURIComponent', 'parser'],
    icon: Link2,
    hallCoord: { col: 2, row: 2 },
    component: UrlTool,
  },
  {
    id: 'number-base',
    code: 'C-03',
    name: 'Number Base Converter',
    shortName: 'Radix Base',
    description: 'Convert huge integers across Binary, Octal, Decimal, Hex, and custom radix 2–36.',
    category: 'encoders',
    keywords: ['binary', 'hex', 'octal', 'decimal', 'radix', 'bigint'],
    icon: Calculator,
    hallCoord: { col: 3, row: 2 },
    component: NumberBaseTool,
  },
  {
    id: 'color-converter',
    code: 'C-04',
    name: 'Color Converter & Contrast',
    shortName: 'Color Lab',
    description: 'Convert HEX, RGB, HSL, and CMYK values with instant WCAG AA/AAA contrast ratios.',
    category: 'encoders',
    keywords: ['color', 'hex', 'rgb', 'hsl', 'cmyk', 'wcag', 'contrast'],
    icon: Palette,
    hallCoord: { col: 5, row: 2 },
    component: ColorConverter,
  },

  // Hall D — Data & Diff
  {
    id: 'json-formatter',
    code: 'D-01',
    name: 'JSON Formatter & Minifier',
    shortName: 'JSON Format',
    description: 'Prettify, minify, validate, and sort keys in JSON with size and depth metrics.',
    category: 'data',
    keywords: ['json', 'format', 'pretty', 'minify', 'validate', 'lint'],
    icon: Braces,
    hallCoord: { col: 2, row: 3 },
    featured: true,
    component: JsonFormatter,
  },
  {
    id: 'json-yaml-csv',
    code: 'D-02',
    name: 'JSON ↔ YAML & CSV',
    shortName: 'JSON/YAML/CSV',
    description: 'Convert cleanly between JSON, YAML configs, and tabular CSV datasets.',
    category: 'data',
    keywords: ['json', 'yaml', 'yml', 'csv', 'convert', 'table'],
    icon: FileSpreadsheet,
    hallCoord: { col: 4, row: 3 },
    component: JsonYamlCsvTool,
  },
  {
    id: 'text-diff',
    code: 'D-03',
    name: 'Text & Code Diff Checker',
    shortName: 'Diff Checker',
    description: 'Compare two snippets side-by-side with line-level or inline word highlighting.',
    category: 'data',
    keywords: ['diff', 'compare', 'patch', 'changes', 'code'],
    icon: FileDiff,
    hallCoord: { col: 6, row: 3 },
    component: DiffChecker,
  },

  // Hall E — Web & Network
  {
    id: 'cron-explainer',
    code: 'E-01',
    name: 'Cron Expression Explainer',
    shortName: 'Cron Parser',
    description: 'Translate 5-field cron schedules into plain English and preview upcoming runs.',
    category: 'web',
    keywords: ['cron', 'schedule', 'crontab', 'timer', 'job'],
    icon: CalendarClock,
    hallCoord: { col: 1, row: 4 },
    component: CronExplainer,
  },
  {
    id: 'http-status',
    code: 'E-02',
    name: 'HTTP Status Reference',
    shortName: 'HTTP Codes',
    description: 'Fast searchable reference for HTTP 1xx through 5xx status codes and semantics.',
    category: 'web',
    keywords: ['http', 'status', '404', '500', 'rest', 'api', 'rfc'],
    icon: ArrowLeftRight,
    hallCoord: { col: 2, row: 4 },
    component: HttpStatusTool,
  },
  {
    id: 'chmod-calculator',
    code: 'E-03',
    name: 'Chmod Permission Calculator',
    shortName: 'Chmod Calc',
    description: 'Build Unix file permission octals, symbolic flags, and ready-to-run CLI commands.',
    category: 'web',
    keywords: ['chmod', 'unix', 'linux', 'permissions', 'octal', '755'],
    icon: TerminalSquare,
    hallCoord: { col: 3, row: 4 },
    component: ChmodCalculator,
  },
  {
    id: 'ipv4-subnet',
    code: 'E-04',
    name: 'IPv4 / CIDR Subnet Calculator',
    shortName: 'IPv4 Subnet',
    description: 'Calculate network, broadcast, usable host range, mask, and binary representation.',
    category: 'web',
    keywords: ['ip', 'ipv4', 'cidr', 'subnet', 'network', 'mask'],
    icon: Network,
    hallCoord: { col: 4, row: 4 },
    component: Ipv4SubnetTool,
  },

  // Hall F — Text & Regex
  {
    id: 'regex-tester',
    code: 'F-01',
    name: 'Regex Tester & Replacer',
    shortName: 'Regex Lab',
    description: 'Test regular expressions with live match highlights, capture groups, and replace.',
    category: 'text',
    keywords: ['regex', 'regexp', 'pattern', 'match', 'replace', 'groups'],
    icon: Regex,
    hallCoord: { col: 1, row: 5 },
    component: RegexTester,
  },
  {
    id: 'case-converter',
    code: 'F-02',
    name: 'Case Converter & Stats',
    shortName: 'Case & Stats',
    description: 'Switch between camelCase, snake_case, kebab-case, PascalCase, and count bytes.',
    category: 'text',
    keywords: ['case', 'camel', 'snake', 'kebab', 'pascal', 'word count'],
    icon: CaseSensitive,
    hallCoord: { col: 2, row: 5 },
    component: CaseConverter,
  },
  {
    id: 'slug-lorem',
    code: 'F-03',
    name: 'Slug & Copy Generator',
    shortName: 'Slug & Copy',
    description: 'Turn titles into clean URL slugs and generate editorial placeholder paragraphs.',
    category: 'text',
    keywords: ['slug', 'slugify', 'url', 'lorem', 'placeholder', 'copy'],
    icon: Sparkles,
    hallCoord: { col: 3, row: 5 },
    component: SlugLoremTool,
  },

  // Hall G — Time & Media
  {
    id: 'timestamp',
    code: 'G-01',
    name: 'Unix Timestamp Converter',
    shortName: 'Timestamps',
    description: 'Live Unix clock and instant converter between epoch seconds, ms, ISO, and local time.',
    category: 'time',
    keywords: ['timestamp', 'epoch', 'unix', 'date', 'iso', 'time'],
    icon: Clock,
    hallCoord: { col: 5, row: 5 },
    component: TimestampTool,
  },
  {
    id: 'qr-code',
    code: 'G-02',
    name: 'Vector QR Code Generator',
    shortName: 'QR Generator',
    description: 'Create crisp SVG QR codes with custom ink/paper palettes and instant download.',
    category: 'time',
    keywords: ['qr', 'qrcode', 'barcode', 'svg', 'scan', 'link'],
    icon: QrCode,
    hallCoord: { col: 6, row: 5 },
    component: QrCodeTool,
  },
  {
    id: 'countdown-timer',
    code: 'G-03',
    name: 'Countdown Timer',
    shortName: 'Countdown',
    description:
      'Run one or multiple countdown timers with presets, synthesized alert chimes, tab sync, and fullscreen display.',
    category: 'time',
    keywords: ['timer', 'countdown', 'egg timer', 'alert', 'minutes', 'fullscreen', 'multi timer'],
    icon: Timer,
    hallCoord: { col: 0, row: 5 },
    featured: true,
    component: CountdownTimerTool,
  },
  {
    id: 'fullscreen-clock',
    code: 'G-04',
    name: 'Fullscreen Clock & Flip Clock',
    shortName: 'Fullscreen Clock',
    description:
      'Distraction-free fullscreen flip, digital, editorial, and analog clock with Wake Lock and theme styling.',
    category: 'time',
    keywords: ['clock', 'fullscreen clock', 'flip clock', 'digital clock', 'analog', 'desk clock', 'screen'],
    icon: Monitor,
    hallCoord: { col: 1, row: 5 },
    featured: true,
    component: FullscreenClockTool,
  },
  {
    id: 'pomodoro-timer',
    code: 'G-05',
    name: 'Pomodoro Focus Timer',
    shortName: 'Pomodoro',
    description:
      'Structured 25/5 focus sessions with custom intervals, local ambient noise, task queue, and daily stats.',
    category: 'time',
    keywords: ['pomodoro', 'focus', 'study timer', 'productivity', 'white noise', 'deep work'],
    icon: Flame,
    hallCoord: { col: 2, row: 5 },
    component: PomodoroTimerTool,
  },
  {
    id: 'stopwatch',
    code: 'G-06',
    name: 'Stopwatch & Lap Timer',
    shortName: 'Stopwatch',
    description:
      'Millisecond-precision online stopwatch with split laps, fastest/slowest highlights, fullscreen mode, and CSV export.',
    category: 'time',
    keywords: ['stopwatch', 'chronograph', 'lap', 'split', 'millisecond', 'csv'],
    icon: Watch,
    hallCoord: { col: 3, row: 5 },
    component: StopwatchTool,
  },
  {
    id: 'world-clock',
    code: 'G-07',
    name: 'World Clock & Timezone Converter',
    shortName: 'World Clock',
    description:
      'Compare live city clocks and slide through 24 hours to plan global meetings with automatic DST handling.',
    category: 'time',
    keywords: ['world clock', 'timezone', 'time zone', 'meeting planner', 'dst', 'utc', 'cities'],
    icon: Globe2,
    hallCoord: { col: 4, row: 5 },
    component: WorldClockTool,
  },
  {
    id: 'date-calculator',
    code: 'G-08',
    name: 'Date Calculator & Day Counter',
    shortName: 'Date Calc',
    description:
      'Count calendar and working days between dates, add or subtract periods, and track saved event countdowns.',
    category: 'time',
    keywords: ['date calculator', 'days between', 'working days', 'business days', 'countdown days', 'calendar'],
    icon: CalendarDays,
    hallCoord: { col: 7, row: 5 },
    component: DateCalculatorTool,
  },
  {
    id: 'alarm-clock',
    code: 'G-09',
    name: 'Online Alarm Clock',
    shortName: 'Alarm Clock',
    description:
      'Schedule browser alarms with custom labels, synthesized ringtones, weekday repeats, snooze, and notifications.',
    category: 'time',
    keywords: ['alarm', 'alarm clock', 'wake up', 'reminder', 'snooze', 'bell'],
    icon: AlarmClock,
    hallCoord: { col: 0, row: 4 },
    component: AlarmClockTool,
  },
  {
    id: 'interval-timer',
    code: 'G-10',
    name: 'Interval & HIIT Timer',
    shortName: 'Interval / HIIT',
    description:
      'Tabata, HIIT, EMOM, and custom work/rest interval timer with 3-2-1 audio cues and fullscreen display.',
    category: 'time',
    keywords: ['interval', 'hiit', 'tabata', 'emom', 'workout', 'exercise', 'rounds'],
    icon: Activity,
    hallCoord: { col: 5, row: 4 },
    component: IntervalTimerTool,
  },
  {
    id: 'time-duration',
    code: 'G-11',
    name: 'Time Duration & Work Hours Calc',
    shortName: 'Time Duration',
    description:
      'Add or subtract multiple HH:MM:SS durations and calculate weekly work hours with break deductions and pay.',
    category: 'time',
    keywords: ['time calculator', 'duration', 'work hours', 'timesheet', 'hours', 'minutes', 'add time'],
    icon: Hourglass,
    hallCoord: { col: 6, row: 4 },
    component: TimeDurationTool,
  },
] as const

export const TOOL_BY_ID: ReadonlyMap<string, ToolDefinition> = new Map(
  TOOLS.map((tool) => [tool.id, tool]),
)

export const ALL_TOOL_ID_SET: ReadonlySet<string> = new Set(TOOL_BY_ID.keys())

export const TOOLS_BY_CATEGORY: ReadonlyMap<
  ToolDefinition['category'],
  readonly ToolDefinition[]
> = (() => {
  const grouped = new Map<ToolDefinition['category'], ToolDefinition[]>()
  for (const tool of TOOLS) {
    const bucket = grouped.get(tool.category)
    if (bucket) {
      bucket.push(tool)
    } else {
      grouped.set(tool.category, [tool])
    }
  }
  return grouped
})()

export function getToolById(id: string): ToolDefinition | undefined {
  return TOOL_BY_ID.get(id)
}

export function getToolsByCategory(
  categoryId: ToolDefinition['category'],
): readonly ToolDefinition[] {
  return TOOLS_BY_CATEGORY.get(categoryId) ?? []
}

export function getCategoryToolCount(
  categoryId: ToolDefinition['category'],
): number {
  return TOOLS_BY_CATEGORY.get(categoryId)?.length ?? 0
}
