import { lazy, useMemo } from 'react'
import { importWithRetry } from '#/lib/chunkRecovery'
import type { ToolEngineComponent } from './types'

interface LazyEngineEntry {
  component: ToolEngineComponent
  resolved?: ToolEngineComponent
  preload: () => Promise<ToolEngineComponent>
}

function lazyEngine<TModule extends Record<string, unknown>, TKey extends keyof TModule>(
  loader: () => Promise<TModule>,
  exportName: TKey,
): LazyEngineEntry {
  let inflight: Promise<ToolEngineComponent> | undefined
  const entry: LazyEngineEntry = {
    preload: () => {
      if (entry.resolved) return Promise.resolve(entry.resolved)
      if (!inflight) {
        inflight = importWithRetry(loader)
          .then((mod) => {
            const comp = mod[exportName] as ToolEngineComponent
            entry.resolved = comp
            return comp
          })
          .catch((error) => {
            inflight = undefined
            throw error
          })
      }
      return inflight
    },
    component: lazy(async () => {
      const comp = await entry.preload()
      return { default: comp }
    }),
  }
  return entry
}

/**
 * Runtime Engine Registry.
 *
 * Maps a bounded set of `engineId`s to code-split React runtime implementations.
 * Multiple ToolSpecs (including future parameterized / declarative tools) can share
 * the same engine while passing distinct serializable `engineConfig` presets.
 */
export const ENGINE_REGISTRY: Record<string, LazyEngineEntry> = {
  'ab-test-significance-calc': lazyEngine(
    () => import('./impl/AbTestSignificanceCalcTool'),
    'AbTestSignificanceCalcTool',
  ),
  'aes-file-encryptor': lazyEngine(
    () => import('./impl/AesFileEncryptorTool'),
    'AesFileEncryptorTool',
  ),
  'aes-text-cipher': lazyEngine(() => import('./impl/AesTextCipherTool'), 'AesTextCipherTool'),
  'age-milestone-calculator': lazyEngine(
    () => import('./impl/AgeMilestoneTool'),
    'AgeMilestoneTool',
  ),
  'ai-footprint-remover': lazyEngine(
    () => import('./impl/AiFootprintRemoverTool'),
    'AiFootprintRemoverTool',
  ),
  'ai-image-prompt-inspector': lazyEngine(
    () => import('./impl/AiImagePromptInspectorTool'),
    'AiImagePromptInspectorTool',
  ),
  'alarm-clock': lazyEngine(() => import('./impl/AlarmClockTool'), 'AlarmClockTool'),
  'ambient-noise-mixer': lazyEngine(
    () => import('./impl/AmbientNoiseMixerTool'),
    'AmbientNoiseMixerTool',
  ),
  'ascii-box-tree-builder': lazyEngine(
    () => import('./impl/AsciiBoxTreeBuilderTool'),
    'AsciiBoxTreeBuilderTool',
  ),
  'ascii-text-art': lazyEngine(() => import('./impl/AsciiTextArtTool'), 'AsciiTextArtTool'),
  'aspect-ratio-calc': lazyEngine(
    () => import('./impl/AspectRatioCalcTool'),
    'AspectRatioCalcTool',
  ),
  'asn1-der-decoder': lazyEngine(
    () => import('./impl/Asn1DerDecoderTool'),
    'Asn1DerDecoderTool',
  ),
  'audio-bpm-key-detector': lazyEngine(
    () => import('./impl/AudioBpmKeyDetectorTool'),
    'AudioBpmKeyDetectorTool',
  ),
  'audio-channel-studio': lazyEngine(
    () => import('./impl/AudioChannelStudioTool'),
    'AudioChannelStudioTool',
  ),
  'audio-merger-normalizer': lazyEngine(
    () => import('./impl/AudioMergerNormalizerTool'),
    'AudioMergerNormalizerTool',
  ),
  'audio-silence-remover': lazyEngine(
    () => import('./impl/AudioSilenceRemoverTool'),
    'AudioSilenceRemoverTool',
  ),
  'audio-spectrum-visualizer': lazyEngine(
    () => import('./impl/AudioSpectrumVisualizerTool'),
    'AudioSpectrumVisualizerTool',
  ),
  'audio-speed-pitch-eq': lazyEngine(
    () => import('./impl/AudioSpeedPitchEqTool'),
    'AudioSpeedPitchEqTool',
  ),
  'audio-tone-generator': lazyEngine(
    () => import('./impl/AudioToneGeneratorTool'),
    'AudioToneGeneratorTool',
  ),
  'audio-waveform-trimmer': lazyEngine(
    () => import('./impl/AudioWaveformTrimmerTool'),
    'AudioWaveformTrimmerTool',
  ),
  'auto-blur-faces': lazyEngine(
    () => import('./impl/AutoBlurFacesTool'),
    'AutoBlurFacesTool',
  ),
  'auto-redact-image': lazyEngine(
    () => import('./impl/AutoRedactImageTool'),
    'AutoRedactImageTool',
  ),
  'bandwidth-transfer-calc': lazyEngine(
    () => import('./impl/BandwidthTransferCalcTool'),
    'BandwidthTransferCalcTool',
  ),
  'bank-statement-pdf-to-csv': lazyEngine(
    () => import('./impl/BankStatementToCsvTool'),
    'BankStatementToCsvTool',
  ),
  'barcode-generator': lazyEngine(
    () => import('./impl/BarcodeGeneratorTool'),
    'BarcodeGeneratorTool',
  ),
  'base32-base58-base85': lazyEngine(
    () => import('./impl/BaseEncodingsTool'),
    'BaseEncodingsTool',
  ),
  'base64-decoder': lazyEngine(
    () => import('./impl/Base64DecoderTool'),
    'Base64DecoderTool',
  ),
  'base64-encoder': lazyEngine(
    () => import('./impl/Base64EncoderTool'),
    'Base64EncoderTool',
  ),
  'base64-file-inspector': lazyEngine(
    () => import('./impl/Base64FileInspectorTool'),
    'Base64FileInspectorTool',
  ),
  'batch-find-replace': lazyEngine(
    () => import('./impl/BatchFindReplaceTool'),
    'BatchFindReplaceTool',
  ),
  'bcrypt-argon2-hasher': lazyEngine(
    () => import('./impl/BcryptArgon2HasherTool'),
    'BcryptArgon2HasherTool',
  ),
  'bech32-codec-lab': lazyEngine(
    () => import('./impl/Bech32CodecLabTool'),
    'Bech32CodecLabTool',
  ),
  'bencode-torrent-inspector': lazyEngine(
    () => import('./impl/BencodeTorrentInspectorTool'),
    'BencodeTorrentInspectorTool',
  ),
  'binary-struct-packer': lazyEngine(
    () => import('./impl/BinaryStructPackerTool'),
    'BinaryStructPackerTool',
  ),
  'bingo-card-generator': lazyEngine(
    () => import('./impl/BingoCardGeneratorTool'),
    'BingoCardGeneratorTool',
  ),
  'bitwise-calculator': lazyEngine(
    () => import('./impl/BitwiseCalculatorTool'),
    'BitwiseCalculatorTool',
  ),
  'breathing-pace-timer': lazyEngine(
    () => import('./impl/BreathingPaceTimerTool'),
    'BreathingPaceTimerTool',
  ),
  'bson-codec-inspector': lazyEngine(
    () => import('./impl/BsonCodecInspectorTool'),
    'BsonCodecInspectorTool',
  ),
  'business-days-calculator': lazyEngine(
    () => import('./impl/BusinessDaysCalculatorTool'),
    'BusinessDaysCalculatorTool',
  ),
  'capsule-gachapon-picker': lazyEngine(
    () => import('./impl/CapsuleGachaponPickerTool'),
    'CapsuleGachaponPickerTool',
  ),
  'card-drawer': lazyEngine(() => import('./impl/CardDrawerTool'), 'CardDrawerTool'),
  'case-converter': lazyEngine(() => import('./impl/CaseConverter'), 'CaseConverter'),
  'charset-mojibake-fixer': lazyEngine(
    () => import('./impl/CharsetMojibakeFixerTool'),
    'CharsetMojibakeFixerTool',
  ),
  'cbor-msgpack-codec': lazyEngine(
    () => import('./impl/CborMsgpackCodecTool'),
    'CborMsgpackCodecTool',
  ),
  'chart-maker-quick': lazyEngine(
    () => import('./impl/ChartMakerQuickTool'),
    'ChartMakerQuickTool',
  ),
  'chat-screenshot-redact': lazyEngine(
    () => import('./impl/ChatScreenshotRedactTool'),
    'ChatScreenshotRedactTool',
  ),
  'checksum-luhn-iban-validator': lazyEngine(
    () => import('./impl/ChecksumLuhnIbanTool'),
    'ChecksumLuhnIbanTool',
  ),
  'chess-dual-clock': lazyEngine(
    () => import('./impl/ChessDualClockTool'),
    'ChessDualClockTool',
  ),
  'chinese-lunar-calendar': lazyEngine(
    () => import('./impl/ChineseLunarCalendarTool'),
    'ChineseLunarCalendarTool',
  ),
  'chinese-rmb-uppercase': lazyEngine(
    () => import('./impl/ChineseRmbTool'),
    'ChineseRmbTool',
  ),
  'chmod-calculator': lazyEngine(() => import('./impl/ChmodCalculator'), 'ChmodCalculator'),
  'citation-bibliography-gen': lazyEngine(
    () => import('./impl/CitationBibliographyGenTool'),
    'CitationBibliographyGenTool',
  ),
  'classical-cipher-phonetic-codec': lazyEngine(
    () => import('./impl/ClassicalCipherPhoneticCodecTool'),
    'ClassicalCipherPhoneticCodecTool',
  ),
  'claw-machine-picker': lazyEngine(
    () => import('./impl/ClawMachinePickerTool'),
    'ClawMachinePickerTool',
  ),
  'code-to-image': lazyEngine(() => import('./impl/CodeToImageTool'), 'CodeToImageTool'),
  'coffee-brew-ratio-calc': lazyEngine(
    () => import('./impl/CoffeeBrewRatioCalcTool'),
    'CoffeeBrewRatioCalcTool',
  ),
  'coin-flip': lazyEngine(() => import('./impl/CoinFlipTool'), 'CoinFlipTool'),
  'color-contrast-matrix': lazyEngine(
    () => import('./impl/ColorContrastMatrixTool'),
    'ColorContrastMatrixTool',
  ),
  'color-converter': lazyEngine(() => import('./impl/ColorConverter'), 'ColorConverter'),
  'color-wheel': lazyEngine(() => import('./impl/ColorWheelTool'), 'ColorWheelTool'),
  'colorblind-safe-palette': lazyEngine(
    () => import('./impl/ColorblindSafePaletteTool'),
    'ColorblindSafePaletteTool',
  ),
  'conventional-changelog-builder': lazyEngine(
    () => import('./impl/ConventionalChangelogTool'),
    'ConventionalChangelogTool',
  ),
  'countdown-timer': lazyEngine(() => import('./impl/CountdownTimerTool'), 'CountdownTimerTool'),
  'crc-checksum-lab': lazyEngine(
    () => import('./impl/CrcChecksumLabTool'),
    'CrcChecksumLabTool',
  ),
  'cron-explainer': lazyEngine(() => import('./impl/CronExplainer'), 'CronExplainer'),
  'csp-security-headers': lazyEngine(
    () => import('./impl/CspSecurityHeadersTool'),
    'CspSecurityHeadersTool',
  ),
  'csr-generator-inspector': lazyEngine(
    () => import('./impl/CsrGeneratorInspectorTool'),
    'CsrGeneratorInspectorTool',
  ),
  'css-animation-studio': lazyEngine(
    () => import('./impl/CssAnimationStudioTool'),
    'CssAnimationStudioTool',
  ),
  'css-border-radius-blob': lazyEngine(
    () => import('./impl/CssBorderRadiusBlobTool'),
    'CssBorderRadiusBlobTool',
  ),
  'css-box-shadow': lazyEngine(() => import('./impl/CssBoxShadowTool'), 'CssBoxShadowTool'),
  'css-clamp-fluid-type': lazyEngine(
    () => import('./impl/CssClampFluidTypeTool'),
    'CssClampFluidTypeTool',
  ),
  'css-clip-path': lazyEngine(() => import('./impl/CssClipPathTool'), 'CssClipPathTool'),
  'css-cubic-bezier': lazyEngine(() => import('./impl/CssCubicBezierTool'), 'CssCubicBezierTool'),
  'css-flexbox-playground': lazyEngine(
    () => import('./impl/CssFlexboxPlaygroundTool'),
    'CssFlexboxPlaygroundTool',
  ),
  'css-glassmorphism': lazyEngine(
    () => import('./impl/CssGlassmorphismTool'),
    'CssGlassmorphismTool',
  ),
  'css-gradient-generator': lazyEngine(() => import('./impl/CssGradientTool'), 'CssGradientTool'),
  'css-grid-generator': lazyEngine(
    () => import('./impl/CssGridGeneratorTool'),
    'CssGridGeneratorTool',
  ),
  'css-mesh-gradient': lazyEngine(
    () => import('./impl/CssMeshGradientTool'),
    'CssMeshGradientTool',
  ),
  'css-transform-3d-studio': lazyEngine(
    () => import('./impl/CssTransform3dStudioTool'),
    'CssTransform3dStudioTool',
  ),
  'css-units-px-rem': lazyEngine(
    () => import('./impl/CssUnitsPxRemTool'),
    'CssUnitsPxRemTool',
  ),
  'csv-json-pivot-aggregator': lazyEngine(
    () => import('./impl/CsvJsonPivotAggregatorTool'),
    'CsvJsonPivotAggregatorTool',
  ),
  'csv-table-diff-comparator': lazyEngine(
    () => import('./impl/CsvTableDiffComparatorTool'),
    'CsvTableDiffComparatorTool',
  ),
  'csv-table-editor': lazyEngine(() => import('./impl/CsvTableEditorTool'), 'CsvTableEditorTool'),
  'curl-to-code': lazyEngine(() => import('./impl/CurlToCodeTool'), 'CurlToCodeTool'),
  'cursed-qr-code': lazyEngine(
    () => import('./impl/CursedQrCodeTool'),
    'CursedQrCodeTool',
  ),
  'dartboard-raffle-picker': lazyEngine(
    () => import('./impl/DartboardRafflePickerTool'),
    'DartboardRafflePickerTool',
  ),
  'date-calculator': lazyEngine(() => import('./impl/DateCalculatorTool'), 'DateCalculatorTool'),
  'dice-roller': lazyEngine(() => import('./impl/DiceRollerTool'), 'DiceRollerTool'),
  'dns-spf-dmarc-builder': lazyEngine(
    () => import('./impl/DnsSpfDmarcTool'),
    'DnsSpfDmarcTool',
  ),
  'docker-run-to-compose': lazyEngine(
    () => import('./impl/DockerComposeTool'),
    'DockerComposeTool',
  ),
  'dockerfile-builder-linter': lazyEngine(
    () => import('./impl/DockerfileBuilderLinterTool'),
    'DockerfileBuilderLinterTool',
  ),
  'duplicate-file-finder': lazyEngine(
    () => import('./impl/DuplicateFileFinderTool'),
    'DuplicateFileFinderTool',
  ),
  'ecdh-key-exchange-lab': lazyEngine(
    () => import('./impl/EcdhKeyExchangeLabTool'),
    'EcdhKeyExchangeLabTool',
  ),
  'email-phone-url-extractor': lazyEngine(
    () => import('./impl/EntityExtractorTool'),
    'EntityExtractorTool',
  ),
  'email-signature-generator': lazyEngine(
    () => import('./impl/EmailSignatureGeneratorTool'),
    'EmailSignatureGeneratorTool',
  ),
  'env-ini-converter': lazyEngine(() => import('./impl/EnvIniTool'), 'EnvIniTool'),
  'excel-merger': lazyEngine(() => import('./impl/ExcelMergerTool'), 'ExcelMergerTool'),
  'file-checksum-verifier': lazyEngine(
    () => import('./impl/FileChecksumVerifierTool'),
    'FileChecksumVerifierTool',
  ),
  'file-magic-type-detector': lazyEngine(
    () => import('./impl/FileMagicTypeDetectorTool'),
    'FileMagicTypeDetectorTool',
  ),
  'finetune-jsonl-validator': lazyEngine(
    () => import('./impl/FinetuneJsonlValidatorTool'),
    'FinetuneJsonlValidatorTool',
  ),
  'fit-file-toolkit': lazyEngine(
    () => import('./impl/FitFileToolkitTool'),
    'FitFileToolkitTool',
  ),
  'text-diff': lazyEngine(() => import('./impl/DiffChecker'), 'DiffChecker'),
  'formula-calculator': lazyEngine(
    () => import('./impl/FormulaCalculatorTool'),
    'FormulaCalculatorTool',
  ),
  'fortune-stick-picker': lazyEngine(
    () => import('./impl/FortuneStickPickerTool'),
    'FortuneStickPickerTool',
  ),
  'fullscreen-clock': lazyEngine(() => import('./impl/FullscreenClockTool'), 'FullscreenClockTool'),
  'fullwidth-halfwidth': lazyEngine(
    () => import('./impl/FullwidthHalfwidthTool'),
    'FullwidthHalfwidthTool',
  ),
  'gacha-simulator': lazyEngine(() => import('./impl/GachaSimulatorTool'), 'GachaSimulatorTool'),
  'geohash-coord-codec': lazyEngine(
    () => import('./impl/GeohashCoordCodecTool'),
    'GeohashCoordCodecTool',
  ),
  'ghost-leg-lottery': lazyEngine(
    () => import('./impl/GhostLegLotteryTool'),
    'GhostLegLotteryTool',
  ),
  'gitignore-generator': lazyEngine(
    () => import('./impl/GitignoreGeneratorTool'),
    'GitignoreGeneratorTool',
  ),
  'glob-pattern-tester': lazyEngine(
    () => import('./impl/GlobPatternTesterTool'),
    'GlobPatternTesterTool',
  ),
  'graphql-formatter-inspector': lazyEngine(
    () => import('./impl/GraphqlFormatterInspectorTool'),
    'GraphqlFormatterInspectorTool',
  ),
  'gzip-deflate-brotli-codec': lazyEngine(
    () => import('./impl/GzipDeflateCodecTool'),
    'GzipDeflateCodecTool',
  ),
  'handwriting-simulator': lazyEngine(
    () => import('./impl/HandwritingSimulatorTool'),
    'HandwritingSimulatorTool',
  ),
  'har-archive-analyzer': lazyEngine(
    () => import('./impl/HarArchiveAnalyzerTool'),
    'HarArchiveAnalyzerTool',
  ),
  'hash-generator': lazyEngine(() => import('./impl/HashGenerator'), 'HashGenerator'),
  'hex-dump-viewer': lazyEngine(() => import('./impl/HexDumpViewerTool'), 'HexDumpViewerTool'),
  'hkdf-key-derivation-lab': lazyEngine(
    () => import('./impl/HkdfKeyDerivationLabTool'),
    'HkdfKeyDerivationLabTool',
  ),
  'hmac-generator': lazyEngine(() => import('./impl/HmacGenerator'), 'HmacGenerator'),
  'html-entity-codec': lazyEngine(() => import('./impl/HtmlEntityTool'), 'HtmlEntityTool'),
  'html-selector-xpath-tester': lazyEngine(
    () => import('./impl/HtmlSelectorXpathTool'),
    'HtmlSelectorXpathTool',
  ),
  'html-to-markdown': lazyEngine(() => import('./impl/HtmlToMarkdownTool'), 'HtmlToMarkdownTool'),
  'http-cache-cors-builder': lazyEngine(
    () => import('./impl/HttpCacheCorsBuilderTool'),
    'HttpCacheCorsBuilderTool',
  ),
  'http-cookie-header-lab': lazyEngine(
    () => import('./impl/HttpCookieHeaderLabTool'),
    'HttpCookieHeaderLabTool',
  ),
  'http-status': lazyEngine(() => import('./impl/HttpStatusTool'), 'HttpStatusTool'),
  'ical-rrule-generator': lazyEngine(
    () => import('./impl/IcalRruleGeneratorTool'),
    'IcalRruleGeneratorTool',
  ),
  'icu-messageformat-lab': lazyEngine(
    () => import('./impl/IcuMessageFormatLabTool'),
    'IcuMessageFormatLabTool',
  ),
  'id-card-a4-watermark': lazyEngine(
    () => import('./impl/IdCardA4WatermarkTool'),
    'IdCardA4WatermarkTool',
  ),
  'ieee754-float-visualizer': lazyEngine(
    () => import('./impl/Ieee754FloatTool'),
    'Ieee754FloatTool',
  ),
  'image-annotator': lazyEngine(() => import('./impl/ImageAnnotatorTool'), 'ImageAnnotatorTool'),
  'image-ascii': lazyEngine(() => import('./impl/ImageAsciiTool'), 'ImageAsciiTool'),
  'image-bg-remover': lazyEngine(() => import('./impl/ImageBgRemoverTool'), 'ImageBgRemoverTool'),
  'image-chroma': lazyEngine(() => import('./impl/ImageChromaTool'), 'ImageChromaTool'),
  'image-collage': lazyEngine(() => import('./impl/ImageCollageTool'), 'ImageCollageTool'),
  'image-colorblind': lazyEngine(() => import('./impl/ImageColorblindTool'), 'ImageColorblindTool'),
  'image-compressor': lazyEngine(() => import('./impl/ImageCompressorTool'), 'ImageCompressorTool'),
  'image-converter': lazyEngine(() => import('./impl/ImageConverterTool'), 'ImageConverterTool'),
  'image-cropper': lazyEngine(() => import('./impl/ImageCropperTool'), 'ImageCropperTool'),
  'image-diff': lazyEngine(() => import('./impl/ImageDiffTool'), 'ImageDiffTool'),
  'image-favicon': lazyEngine(() => import('./impl/ImageFaviconTool'), 'ImageFaviconTool'),
  'image-filters': lazyEngine(() => import('./impl/ImageFiltersTool'), 'ImageFiltersTool'),
  'image-gif-studio': lazyEngine(() => import('./impl/ImageGifStudioTool'), 'ImageGifStudioTool'),
  'image-heic': lazyEngine(() => import('./impl/ImageHeicTool'), 'ImageHeicTool'),
  'image-id-photo': lazyEngine(() => import('./impl/ImageIdPhotoTool'), 'ImageIdPhotoTool'),
  'image-meme': lazyEngine(() => import('./impl/ImageMemeTool'), 'ImageMemeTool'),
  'image-metadata': lazyEngine(() => import('./impl/ImageMetadataTool'), 'ImageMetadataTool'),
  'image-mockup': lazyEngine(() => import('./impl/ImageMockupTool'), 'ImageMockupTool'),
  'image-ocr': lazyEngine(() => import('./impl/ImageOcrTool'), 'ImageOcrTool'),
  'image-og-placeholder': lazyEngine(() => import('./impl/ImageOgPlaceholderTool'), 'ImageOgPlaceholderTool'),
  'image-palette': lazyEngine(() => import('./impl/ImagePaletteTool'), 'ImagePaletteTool'),
  'image-pdf': lazyEngine(() => import('./impl/ImagePdfTool'), 'ImagePdfTool'),
  'image-pixel-dither': lazyEngine(() => import('./impl/ImagePixelDitherTool'), 'ImagePixelDitherTool'),
  'image-qr-reader': lazyEngine(() => import('./impl/ImageQrReaderTool'), 'ImageQrReaderTool'),
  'image-redact': lazyEngine(() => import('./impl/ImageRedactTool'), 'ImageRedactTool'),
  'image-resizer': lazyEngine(() => import('./impl/ImageResizerTool'), 'ImageResizerTool'),
  'image-splitter': lazyEngine(() => import('./impl/ImageSplitterTool'), 'ImageSplitterTool'),
  'image-sprite': lazyEngine(() => import('./impl/ImageSpriteTool'), 'ImageSpriteTool'),
  'image-svg-optimizer': lazyEngine(() => import('./impl/ImageSvgOptimizerTool'), 'ImageSvgOptimizerTool'),
  'image-to-svg': lazyEngine(() => import('./impl/ImageToSvgTool'), 'ImageToSvgTool'),
  'image-transform': lazyEngine(() => import('./impl/ImageTransformTool'), 'ImageTransformTool'),
  'image-upscaler': lazyEngine(() => import('./impl/ImageUpscalerTool'), 'ImageUpscalerTool'),
  'image-watermark': lazyEngine(() => import('./impl/ImageWatermarkTool'), 'ImageWatermarkTool'),
  'interval-timer': lazyEngine(() => import('./impl/IntervalTimerTool'), 'IntervalTimerTool'),
  'invisible-char-inspector': lazyEngine(
    () => import('./impl/InvisibleCharInspectorTool'),
    'InvisibleCharInspectorTool',
  ),
  'ipv4-subnet': lazyEngine(() => import('./impl/Ipv4SubnetTool'), 'Ipv4SubnetTool'),
  'ipv6-subnet-calculator': lazyEngine(
    () => import('./impl/Ipv6SubnetTool'),
    'Ipv6SubnetTool',
  ),
  'iso-week-calendar': lazyEngine(
    () => import('./impl/IsoWeekCalendarTool'),
    'IsoWeekCalendarTool',
  ),
  'japanese-era-wareki': lazyEngine(
    () => import('./impl/JapaneseEraWarekiTool'),
    'JapaneseEraWarekiTool',
  ),
  'japanese-kana-romaji': lazyEngine(
    () => import('./impl/JapaneseKanaRomajiTool'),
    'JapaneseKanaRomajiTool',
  ),
  'json-flatten-unflatten': lazyEngine(
    () => import('./impl/JsonFlattenUnflattenTool'),
    'JsonFlattenUnflattenTool',
  ),
  'json-formatter': lazyEngine(() => import('./impl/JsonFormatter'), 'JsonFormatter'),
  'json-path-jq-playground': lazyEngine(
    () => import('./impl/JsonPathPlaygroundTool'),
    'JsonPathPlaygroundTool',
  ),
  'json-schema-validator-gen': lazyEngine(
    () => import('./impl/JsonSchemaTool'),
    'JsonSchemaTool',
  ),
  'json-semantic-diff-patch': lazyEngine(
    () => import('./impl/JsonSemanticDiffTool'),
    'JsonSemanticDiffTool',
  ),
  'json-to-code-types': lazyEngine(() => import('./impl/JsonToCodeTool'), 'JsonToCodeTool'),
  'json-to-sql-insert': lazyEngine(
    () => import('./impl/JsonToSqlInsertTool'),
    'JsonToSqlInsertTool',
  ),
  'json-tree-graph-viewer': lazyEngine(
    () => import('./impl/JsonTreeGraphViewerTool'),
    'JsonTreeGraphViewerTool',
  ),
  'json-yaml-csv': lazyEngine(() => import('./impl/JsonYamlCsvTool'), 'JsonYamlCsvTool'),
  'jsonl-ndjson-viewer': lazyEngine(() => import('./impl/JsonlViewerTool'), 'JsonlViewerTool'),
  'jsonld-schema-generator': lazyEngine(
    () => import('./impl/JsonLdSchemaTool'),
    'JsonLdSchemaTool',
  ),
  'jwe-inspector-lab': lazyEngine(
    () => import('./impl/JweInspectorLabTool'),
    'JweInspectorLabTool',
  ),
  'jwk-pem-key-converter': lazyEngine(
    () => import('./impl/JwkPemKeyConverterTool'),
    'JwkPemKeyConverterTool',
  ),
  'jwt-decoder': lazyEngine(() => import('./impl/JwtDecoder'), 'JwtDecoder'),
  'jwt-signer-builder': lazyEngine(() => import('./impl/JwtSignerTool'), 'JwtSignerTool'),
  'keyboard-nkro-tester': lazyEngine(
    () => import('./impl/KeyboardNkroTesterTool'),
    'KeyboardNkroTesterTool',
  ),
  'keycode-event-inspector': lazyEngine(
    () => import('./impl/KeycodeEventInspectorTool'),
    'KeycodeEventInspectorTool',
  ),
  'life-year-progress': lazyEngine(
    () => import('./impl/LifeYearProgressTool'),
    'LifeYearProgressTool',
  ),
  'list-set-operations': lazyEngine(
    () => import('./impl/ListSetOperationsTool'),
    'ListSetOperationsTool',
  ),
  'llm-token-counter': lazyEngine(
    () => import('./impl/LlmTokenCounterTool'),
    'LlmTokenCounterTool',
  ),
  'llm-vram-quant-calc': lazyEngine(
    () => import('./impl/LlmVramQuantCalcTool'),
    'LlmVramQuantCalcTool',
  ),
  'log-parser-analyzer': lazyEngine(
    () => import('./impl/LogParserAnalyzerTool'),
    'LogParserAnalyzerTool',
  ),
  'lottery-generator': lazyEngine(() => import('./impl/LotteryGeneratorTool'), 'LotteryGeneratorTool'),
  'lrc-lyrics-sync-editor': lazyEngine(
    () => import('./impl/LrcLyricsSyncEditorTool'),
    'LrcLyricsSyncEditorTool',
  ),
  'markdown-live-editor': lazyEngine(
    () => import('./impl/MarkdownEditorTool'),
    'MarkdownEditorTool',
  ),
  'markdown-table-generator': lazyEngine(
    () => import('./impl/MarkdownTableTool'),
    'MarkdownTableTool',
  ),
  'markdown-toc-auditor': lazyEngine(
    () => import('./impl/MarkdownTocAuditorTool'),
    'MarkdownTocAuditorTool',
  ),
  'market-hours-clock': lazyEngine(
    () => import('./impl/MarketHoursClockTool'),
    'MarketHoursClockTool',
  ),
  'maze-puzzle-generator': lazyEngine(
    () => import('./impl/MazePuzzleGeneratorTool'),
    'MazePuzzleGeneratorTool',
  ),
  'meeting-timezone-planner': lazyEngine(
    () => import('./impl/MeetingTimezonePlannerTool'),
    'MeetingTimezonePlannerTool',
  ),
  'merkle-tree-proof-lab': lazyEngine(
    () => import('./impl/MerkleTreeProofLabTool'),
    'MerkleTreeProofLabTool',
  ),
  'meta-og-tags-generator': lazyEngine(
    () => import('./impl/MetaOgGeneratorTool'),
    'MetaOgGeneratorTool',
  ),
  metronome: lazyEngine(() => import('./impl/MetronomeTool'), 'MetronomeTool'),
  'mime-quoted-printable-codec': lazyEngine(
    () => import('./impl/MimeQuotedPrintableCodecTool'),
    'MimeQuotedPrintableCodecTool',
  ),
  'mock-data-generator': lazyEngine(() => import('./impl/MockDataGeneratorTool'), 'MockDataGeneratorTool'),
  'morse-code-translator': lazyEngine(
    () => import('./impl/MorseCodeTool'),
    'MorseCodeTool',
  ),
  'mouse-polling-doubleclick-test': lazyEngine(
    () => import('./impl/MousePollingDoubleclickTestTool'),
    'MousePollingDoubleclickTestTool',
  ),
  'mystery-box-grid-picker': lazyEngine(
    () => import('./impl/MysteryBoxGridPickerTool'),
    'MysteryBoxGridPickerTool',
  ),
  'nginx-caddy-config-gen': lazyEngine(
    () => import('./impl/NginxCaddyConfigTool'),
    'NginxCaddyConfigTool',
  ),
  'number-base': lazyEngine(() => import('./impl/NumberBaseTool'), 'NumberBaseTool'),
  'oauth-pkce-url-lab': lazyEngine(
    () => import('./impl/OAuthPkceUrlLabTool'),
    'OAuthPkceUrlLabTool',
  ),
  'online-clipboard': lazyEngine(
    () => import('./impl/OnlineClipboardTool'),
    'OnlineClipboardTool',
  ),
  'openapi-spec-inspector': lazyEngine(
    () => import('./impl/OpenApiSpecInspectorTool'),
    'OpenApiSpecInspectorTool',
  ),
  'openpgp-packet-inspector': lazyEngine(
    () => import('./impl/OpenPgpPacketInspectorTool'),
    'OpenPgpPacketInspectorTool',
  ),
  'otpauth-migration-lab': lazyEngine(
    () => import('./impl/OtpauthMigrationLabTool'),
    'OtpauthMigrationLabTool',
  ),
  'pairwise-choice-ranker': lazyEngine(
    () => import('./impl/PairwiseChoiceRankerTool'),
    'PairwiseChoiceRankerTool',
  ),
  'passphrase-diceware': lazyEngine(
    () => import('./impl/PassphraseDicewareTool'),
    'PassphraseDicewareTool',
  ),
  'password-generator': lazyEngine(() => import('./impl/PasswordGenerator'), 'PasswordGenerator'),
  'password-strength-audit': lazyEngine(
    () => import('./impl/PasswordStrengthTool'),
    'PasswordStrengthTool',
  ),
  'pdf-compress': lazyEngine(() => import('./impl/PdfCompressTool'), 'PdfCompressTool'),
  'pdf-crop-layout': lazyEngine(
    () => import('./impl/PdfCropLayoutTool'),
    'PdfCropLayoutTool',
  ),
  'pdf-look-scanned': lazyEngine(
    () => import('./impl/PdfLookScannedTool'),
    'PdfLookScannedTool',
  ),
  'pdf-merger': lazyEngine(() => import('./impl/PdfMergerTool'), 'PdfMergerTool'),
  'ppt-merger': lazyEngine(() => import('./impl/PptMergerTool'), 'PptMergerTool'),
  'pdf-metadata-cleaner': lazyEngine(
    () => import('./impl/PdfMetadataCleanerTool'),
    'PdfMetadataCleanerTool',
  ),
  'pdf-ocr': lazyEngine(() => import('./impl/PdfOcrTool'), 'PdfOcrTool'),
  'pdf-page-numberer': lazyEngine(
    () => import('./impl/PdfPageNumbererTool'),
    'PdfPageNumbererTool',
  ),
  'pdf-page-organizer': lazyEngine(
    () => import('./impl/PdfPageOrganizerTool'),
    'PdfPageOrganizerTool',
  ),
  'pdf-redact': lazyEngine(() => import('./impl/PdfRedactTool'), 'PdfRedactTool'),
  'pdf-security': lazyEngine(() => import('./impl/PdfSecurityTool'), 'PdfSecurityTool'),
  'pdf-signature': lazyEngine(
    () => import('./impl/PdfSignatureTool'),
    'PdfSignatureTool',
  ),
  'pdf-splitter': lazyEngine(() => import('./impl/PdfSplitterTool'), 'PdfSplitterTool'),
  'pdf-to-markdown': lazyEngine(
    () => import('./impl/PdfToMarkdownTool'),
    'PdfToMarkdownTool',
  ),
  'pdf-watermark': lazyEngine(() => import('./impl/PdfWatermarkTool'), 'PdfWatermarkTool'),
  'photo-exif-frame': lazyEngine(
    () => import('./impl/PhotoExifFrameTool'),
    'PhotoExifFrameTool',
  ),
  'pii-text-redactor': lazyEngine(
    () => import('./impl/PiiTextRedactorTool'),
    'PiiTextRedactorTool',
  ),
  'pinball-marble-picker': lazyEngine(
    () => import('./impl/PinballMarblePickerTool'),
    'PinballMarblePickerTool',
  ),
  'plinko-drop-picker': lazyEngine(
    () => import('./impl/PlinkoDropPickerTool'),
    'PlinkoDropPickerTool',
  ),
  'pomodoro-timer': lazyEngine(() => import('./impl/PomodoroTimerTool'), 'PomodoroTimerTool'),
  'printable-grid-paper-pdf': lazyEngine(
    () => import('./impl/PrintableGridPaperPdfTool'),
    'PrintableGridPaperPdfTool',
  ),
  'prompt-template-batch': lazyEngine(
    () => import('./impl/PromptTemplateBatchTool'),
    'PromptTemplateBatchTool',
  ),
  'protobuf-raw-decoder': lazyEngine(
    () => import('./impl/ProtobufRawDecoderTool'),
    'ProtobufRawDecoderTool',
  ),
  'punycode-idn-converter': lazyEngine(
    () => import('./impl/PunycodeIdnConverterTool'),
    'PunycodeIdnConverterTool',
  ),
  'qr-code': lazyEngine(() => import('./impl/QrCodeTool'), 'QrCodeTool'),
  'rag-chunk-visualizer': lazyEngine(
    () => import('./impl/RagChunkVisualizerTool'),
    'RagChunkVisualizerTool',
  ),
  'random-date-coord': lazyEngine(() => import('./impl/RandomDateCoordTool'), 'RandomDateCoordTool'),
  'random-number': lazyEngine(() => import('./impl/RandomNumberTool'), 'RandomNumberTool'),
  'random-palette': lazyEngine(() => import('./impl/RandomPaletteTool'), 'RandomPaletteTool'),
  'random-picker': lazyEngine(() => import('./impl/RandomPickerTool'), 'RandomPickerTool'),
  'random-race-picker': lazyEngine(
    () => import('./impl/RandomRacePickerTool'),
    'RandomRacePickerTool',
  ),
  'random-word-emoji': lazyEngine(() => import('./impl/RandomWordEmojiTool'), 'RandomWordEmojiTool'),
  'rate-limit-backoff-lab': lazyEngine(
    () => import('./impl/RateLimitBackoffLabTool'),
    'RateLimitBackoffLabTool',
  ),
  'redirect-rules-generator': lazyEngine(
    () => import('./impl/RedirectRulesGeneratorTool'),
    'RedirectRulesGeneratorTool',
  ),
  'regex-tester': lazyEngine(() => import('./impl/RegexTester'), 'RegexTester'),
  'regression-correlation-lab': lazyEngine(
    () => import('./impl/RegressionCorrelationLabTool'),
    'RegressionCorrelationLabTool',
  ),
  'robots-sitemap-generator': lazyEngine(
    () => import('./impl/RobotsSitemapTool'),
    'RobotsSitemapTool',
  ),
  'roman-numeral-converter': lazyEngine(
    () => import('./impl/RomanNumeralTool'),
    'RomanNumeralTool',
  ),
  'rsa-ecdsa-keygen': lazyEngine(
    () => import('./impl/RsaEcdsaKeygenTool'),
    'RsaEcdsaKeygenTool',
  ),
  'running-pace-splits': lazyEngine(
    () => import('./impl/RunningPaceSplitsTool'),
    'RunningPaceSplitsTool',
  ),
  'scoreboard-tally-counter': lazyEngine(
    () => import('./impl/ScoreboardTallyTool'),
    'ScoreboardTallyTool',
  ),
  'scratch-card-raffle': lazyEngine(
    () => import('./impl/ScratchCardRaffleTool'),
    'ScratchCardRaffleTool',
  ),
  'screen-recorder': lazyEngine(
    () => import('./impl/ScreenRecorderTool'),
    'ScreenRecorderTool',
  ),
  'seating-chart-generator': lazyEngine(
    () => import('./impl/SeatingChartGeneratorTool'),
    'SeatingChartGeneratorTool',
  ),
  'secret-santa-matcher': lazyEngine(
    () => import('./impl/SecretSantaMatcherTool'),
    'SecretSantaMatcherTool',
  ),
  'semver-range-tester': lazyEngine(
    () => import('./impl/SemverRangeTesterTool'),
    'SemverRangeTesterTool',
  ),
  'shamir-secret-sharing': lazyEngine(
    () => import('./impl/ShamirSecretSharingTool'),
    'ShamirSecretSharingTool',
  ),
  'shift-roster-calendar': lazyEngine(
    () => import('./impl/ShiftRosterCalendarTool'),
    'ShiftRosterCalendarTool',
  ),
  'shipping-label-4x6-cropper': lazyEngine(
    () => import('./impl/ShippingLabelCropperTool'),
    'ShippingLabelCropperTool',
  ),
  'signature-pad': lazyEngine(() => import('./impl/SignaturePadTool'), 'SignaturePadTool'),
  'sla-slo-budget-calculator': lazyEngine(
    () => import('./impl/SlaSloBudgetCalculatorTool'),
    'SlaSloBudgetCalculatorTool',
  ),
  'sleep-cycle-calculator': lazyEngine(
    () => import('./impl/SleepCycleCalculatorTool'),
    'SleepCycleCalculatorTool',
  ),
  'slot-machine-picker': lazyEngine(
    () => import('./impl/SlotMachinePickerTool'),
    'SlotMachinePickerTool',
  ),
  'slug-lorem': lazyEngine(() => import('./impl/SlugLoremTool'), 'SlugLoremTool'),
  'smart-typography-fixer': lazyEngine(
    () => import('./impl/SmartTypographyFixerTool'),
    'SmartTypographyFixerTool',
  ),
  'smpte-timecode-calculator': lazyEngine(
    () => import('./impl/SmpteTimecodeCalculatorTool'),
    'SmpteTimecodeCalculatorTool',
  ),
  'speech-cue-timer': lazyEngine(
    () => import('./impl/SpeechCueTimerTool'),
    'SpeechCueTimerTool',
  ),
  'spin-the-bottle-picker': lazyEngine(
    () => import('./impl/SpinTheBottlePickerTool'),
    'SpinTheBottlePickerTool',
  ),
  'spin-wheel': lazyEngine(() => import('./impl/SpinWheelTool'), 'SpinWheelTool'),
  'sql-ddl-to-erd-types': lazyEngine(
    () => import('./impl/SqlDdlToErdTool'),
    'SqlDdlToErdTool',
  ),
  'sql-formatter-dialect': lazyEngine(
    () => import('./impl/SqlFormatterTool'),
    'SqlFormatterTool',
  ),
  'sri-hash-generator': lazyEngine(
    () => import('./impl/SriHashGeneratorTool'),
    'SriHashGeneratorTool',
  ),
  'ssh-config-generator': lazyEngine(
    () => import('./impl/SshConfigGeneratorTool'),
    'SshConfigGeneratorTool',
  ),
  'ssh-key-inspector': lazyEngine(
    () => import('./impl/SshKeyInspectorTool'),
    'SshKeyInspectorTool',
  ),
  'statistics-descriptive-calc': lazyEngine(
    () => import('./impl/StatisticsDescriptiveCalcTool'),
    'StatisticsDescriptiveCalcTool',
  ),
  stopwatch: lazyEngine(() => import('./impl/StopwatchTool'), 'StopwatchTool'),
  'string-escape-unescape': lazyEngine(
    () => import('./impl/StringEscapeTool'),
    'StringEscapeTool',
  ),
  'subtitle-converter-sync': lazyEngine(
    () => import('./impl/SubtitleConverterSyncTool'),
    'SubtitleConverterSyncTool',
  ),
  'subtitle-editor': lazyEngine(
    () => import('./impl/SubtitleEditorTool'),
    'SubtitleEditorTool',
  ),
  'sun-moon-golden-hour': lazyEngine(
    () => import('./impl/SunMoonGoldenHourTool'),
    'SunMoonGoldenHourTool',
  ),
  'svg-badge-generator': lazyEngine(
    () => import('./impl/SvgBadgeGeneratorTool'),
    'SvgBadgeGeneratorTool',
  ),
  'svg-path-visualizer': lazyEngine(
    () => import('./impl/SvgPathVisualizerTool'),
    'SvgPathVisualizerTool',
  ),
  'svg-pattern-background': lazyEngine(
    () => import('./impl/SvgPatternBackgroundTool'),
    'SvgPatternBackgroundTool',
  ),
  'svg-to-png-batch': lazyEngine(
    () => import('./impl/SvgToPngBatchTool'),
    'SvgToPngBatchTool',
  ),
  'svg-wave-divider': lazyEngine(
    () => import('./impl/SvgWaveDividerTool'),
    'SvgWaveDividerTool',
  ),
  'systemd-service-builder': lazyEngine(
    () => import('./impl/SystemdServiceBuilderTool'),
    'SystemdServiceBuilderTool',
  ),
  'tailwind-color-shades': lazyEngine(
    () => import('./impl/TailwindColorShadesTool'),
    'TailwindColorShadesTool',
  ),
  'team-shuffler': lazyEngine(() => import('./impl/TeamShufflerTool'), 'TeamShufflerTool'),
  'text-column-extractor': lazyEngine(
    () => import('./impl/TextColumnExtractorTool'),
    'TextColumnExtractorTool',
  ),
  'text-line-tools': lazyEngine(() => import('./impl/TextLineTools'), 'TextLineTools'),
  'text-magnifier': lazyEngine(
    () => import('./impl/TextMagnifierTool'),
    'TextMagnifierTool',
  ),
  'text-similarity-analyzer': lazyEngine(
    () => import('./impl/TextSimilarityAnalyzerTool'),
    'TextSimilarityAnalyzerTool',
  ),
  'text-splitter-chunks': lazyEngine(
    () => import('./impl/TextSplitterChunksTool'),
    'TextSplitterChunksTool',
  ),
  'three-way-merge-resolver': lazyEngine(
    () => import('./impl/ThreeWayMergeResolverTool'),
    'ThreeWayMergeResolverTool',
  ),
  'time-duration': lazyEngine(() => import('./impl/TimeDurationTool'), 'TimeDurationTool'),
  'timeline-gantt-planner': lazyEngine(
    () => import('./impl/TimelineGanttPlannerTool'),
    'TimelineGanttPlannerTool',
  ),
  timestamp: lazyEngine(() => import('./impl/TimestampTool'), 'TimestampTool'),
  'toml-converter': lazyEngine(() => import('./impl/TomlConverterTool'), 'TomlConverterTool'),
  'totp-2fa-generator': lazyEngine(
    () => import('./impl/TotpGeneratorTool'),
    'TotpGeneratorTool',
  ),
  'tournament-bracket-gen': lazyEngine(
    () => import('./impl/TournamentBracketTool'),
    'TournamentBracketTool',
  ),
  'traditional-color-dict': lazyEngine(
    () => import('./impl/TraditionalColorDictTool'),
    'TraditionalColorDictTool',
  ),
  'transcript-cleaner': lazyEngine(
    () => import('./impl/TranscriptCleanerTool'),
    'TranscriptCleanerTool',
  ),
  'ulid-ksuid-snowflake': lazyEngine(
    () => import('./impl/UlidKsuidSnowflakeTool'),
    'UlidKsuidSnowflakeTool',
  ),
  'unicode-inspector': lazyEngine(
    () => import('./impl/UnicodeInspectorTool'),
    'UnicodeInspectorTool',
  ),
  'unit-converter': lazyEngine(
    () => import('./impl/UnitConverterTool'),
    'UnitConverterTool',
  ),
  'url-parser': lazyEngine(() => import('./impl/UrlTool'), 'UrlTool'),
  'user-agent-parser': lazyEngine(
    () => import('./impl/UserAgentParserTool'),
    'UserAgentParserTool',
  ),
  'utm-link-builder': lazyEngine(() => import('./impl/UtmBuilderTool'), 'UtmBuilderTool'),
  'uuid-generator': lazyEngine(() => import('./impl/UuidGenerator'), 'UuidGenerator'),
  'varint-endian-codec': lazyEngine(
    () => import('./impl/VarintEndianCodecTool'),
    'VarintEndianCodecTool',
  ),
  'video-boomerang-loop': lazyEngine(
    () => import('./impl/VideoBoomerangLoopTool'),
    'VideoBoomerangLoopTool',
  ),
  'video-chapter-marker': lazyEngine(
    () => import('./impl/VideoChapterMarkerTool'),
    'VideoChapterMarkerTool',
  ),
  'video-compare-player': lazyEngine(
    () => import('./impl/VideoComparePlayerTool'),
    'VideoComparePlayerTool',
  ),
  'video-compressor': lazyEngine(() => import('./impl/VideoCompressorTool'), 'VideoCompressorTool'),
  'video-converter': lazyEngine(() => import('./impl/VideoConverterTool'), 'VideoConverterTool'),
  'video-inspector': lazyEngine(() => import('./impl/VideoInspectorTool'), 'VideoInspectorTool'),
  'video-resize-crop': lazyEngine(() => import('./impl/VideoResizeCropTool'), 'VideoResizeCropTool'),
  'video-speed-mute': lazyEngine(() => import('./impl/VideoSpeedMuteTool'), 'VideoSpeedMuteTool'),
  'video-teleprompter': lazyEngine(
    () => import('./impl/VideoTeleprompterTool'),
    'VideoTeleprompterTool',
  ),
  'video-to-audio': lazyEngine(() => import('./impl/VideoToAudioTool'), 'VideoToAudioTool'),
  'video-to-frames': lazyEngine(() => import('./impl/VideoToFramesTool'), 'VideoToFramesTool'),
  'video-to-gif': lazyEngine(() => import('./impl/VideoToGifTool'), 'VideoToGifTool'),
  'video-transform': lazyEngine(() => import('./impl/VideoTransformTool'), 'VideoTransformTool'),
  'video-trimmer': lazyEngine(() => import('./impl/VideoTrimmerTool'), 'VideoTrimmerTool'),
  'video-watermark-overlay': lazyEngine(
    () => import('./impl/VideoWatermarkOverlayTool'),
    'VideoWatermarkOverlayTool',
  ),
  'voice-recorder-studio': lazyEngine(
    () => import('./impl/VoiceRecorderStudioTool'),
    'VoiceRecorderStudioTool',
  ),
  'webcam-recorder': lazyEngine(() => import('./impl/WebcamRecorderTool'), 'WebcamRecorderTool'),
  'webhook-signature-verifier': lazyEngine(
    () => import('./impl/WebhookSignatureVerifierTool'),
    'WebhookSignatureVerifierTool',
  ),
  'word-frequency-readability': lazyEngine(
    () => import('./impl/WordFrequencyReadabilityTool'),
    'WordFrequencyReadabilityTool',
  ),
  'word-merger': lazyEngine(() => import('./impl/WordMergerTool'), 'WordMergerTool'),
  'world-clock': lazyEngine(() => import('./impl/WorldClockTool'), 'WorldClockTool'),
  'x509-pem-cert-decoder': lazyEngine(
    () => import('./impl/X509CertDecoderTool'),
    'X509CertDecoderTool',
  ),
  'x509-self-signed-cert-gen': lazyEngine(
    () => import('./impl/X509SelfSignedCertGenTool'),
    'X509SelfSignedCertGenTool',
  ),
  'xml-formatter-converter': lazyEngine(
    () => import('./impl/XmlFormatterTool'),
    'XmlFormatterTool',
  ),
  'yes-no-oracle': lazyEngine(() => import('./impl/YesNoOracleTool'), 'YesNoOracleTool'),
}

export function useToolEngine(
  engineId: string | undefined,
): ToolEngineComponent | undefined {
  return useMemo(() => {
    if (!engineId) return undefined
    const entry = ENGINE_REGISTRY[engineId]
    if (!entry) return undefined
    // Return the already-loaded component directly so preloaded / SSR / revisited tools
    // render synchronously without a 1-frame React.lazy Suspense fallback flash.
    // Memoizing by engineId keeps the element type stable for the mounted tool so
    // it never flips from lazy -> resolved mid-lifecycle.
    return entry.resolved ?? entry.component
  }, [engineId])
}

export async function preloadToolEngineAsync(engineId: string): Promise<void> {
  const entry = ENGINE_REGISTRY[engineId]
  if (!entry) return
  try {
    await entry.preload()
  } catch {
    // Ignore transient preload errors; Suspense / chunkRecovery handles real navigations.
  }
}

export function preloadToolEngine(engineId: string): void {
  void preloadToolEngineAsync(engineId)
}
