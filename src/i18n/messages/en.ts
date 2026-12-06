import type { Messages } from '../types'

export const EN_MESSAGES: Messages = {
  brand: {
    subtitle: 'EVERYDAY TOOLBOX',
    localBadge: 'LOCAL',
  },
  nav: {
    primaryAria: 'Primary navigation',
    catalog: 'Catalog',
    saved: 'Saved',
    search: 'Search',
    settings: 'Settings',
    privacy: 'Privacy Policy',
    searchToolsAria: 'Search tools',
    toggleNavAria: 'Toggle navigation',
    openSettingsAria: 'Open settings',
  },
  common: {
    copy: 'Copy',
    copied: 'Copied',
    copyTitle: 'Copy to clipboard',
    outputPlaceholder: 'Output will appear here…',
    active: 'Active',
    light: 'Light',
    dark: 'Dark',
    system: 'System',
    backToCatalog: 'Return to Catalog',
    openTool: 'Open Tool',
    saveTool: 'Save Tool',
    saved: 'Saved',
    removeBookmark: 'Remove bookmark',
    resetFilter: 'Reset Filter',
  },
  catalog: {
    clientSideUtilities: (count) => `${count} CLIENT-SIDE UTILITIES`,
    heroHeadline: 'Craft every pixel & byte.',
    heroDescription:
      'A fast, local-first everyday toolbox for image compression, conversion, cropping, watermarks, data, and text—zero uploads, instant in-browser use, seamless multi-style themes without layout shift, and customizable tool visibility.',
    browseCatalog: 'Browse Catalog',
    appearanceSettings: 'Appearance & Settings',
    quickJump: 'Quick Jump ⌘K',
    pillars: {
      localTop: '100% LOCAL',
      localSub: 'BROWSER ONLY',
      toolsTop: (count) => `${count} TOOLS`,
      toolsSub: 'EIGHT CHAPTERS',
      latencyTop: 'ZERO LATENCY',
      latencySub: 'LIVE OUTPUT',
      cssTop: 'MULTI-STYLE',
      cssSub: 'FIXED LAYOUT',
    },
    currentEdition: 'Current Edition',
    workbenchLine1: 'PaneTool',
    workbenchLine2: 'Workbench',
    handcraftedUtilities: (count) => `${count} handcrafted utilities`,
    developerDisciplines: (count) => `${count} tool categories`,
    savedBookmarks: (count) => `${count} saved bookmarks`,
    styleWorld: 'Style World',
    styleCardNote:
      'Same fixed layout, completely distinct ink, paper, and typographic voice.',
    openStyleSettings: 'Configure in Settings',
    switchStyleShortcut: 'Switch Style (Alt+T)',
    completeIndex: 'Complete Index',
    savedCollection: 'Saved Collection',
    sectionZone: (zone) => `Section ${zone}`,
    allDeveloperTools: 'All Tools',
    bookmarkedTools: 'Bookmarked Tools',
    searchPlaceholder: 'Filter tools, keywords, or codes (A-01)…',
    tabAll: (count) => `All (${count})`,
    tabSaved: (count) => `Saved (${count})`,
    noMatchingTools: 'No tools match your current filter.',
    allToolsHidden: 'All tools are currently hidden. Enable the tools you want in Settings.',
    manageToolsInSettings: 'Manage in Settings',
  },
  workspace: {
    inCategory: (name) => `In ${name}:`,
    notFoundEyebrow: '404',
    notFoundTitle: 'Tool Not Found',
    notFoundMessage: (toolId) => `No tool registered under identifier ${toolId}.`,
    categoryNotFoundTitle: 'Category Not Found',
    categoryNotFoundMessage: (categoryId) =>
      `No tool category registered under path /${categoryId}.`,
  },
  commandPalette: {
    placeholder: 'Jump to tool, booth code (A-01), or keyword…',
    closeAria: 'Close quick jump',
    quickPreferences: 'Preferences',
    openSettings: 'Settings Page',
    noResults: (query) => `No matching tools found for “${query}”.`,
    allToolsHidden: 'All tools are currently hidden. Open Settings to enable tools.',
    footerNavigate: '↑↓ NAVIGATE · ↵ OPEN TOOL · ESC CLOSE',
    footerShortcuts: 'ALT+T STYLE · ALT+D DARK',
  },
  settings: {
    eyebrow: 'Preferences',
    title: 'Settings',
    description:
      'Configure visual style worlds, light/dark color mode, display language, visible tools, and local workspace preferences.',
    styleEyebrow: 'Visual World',
    styleTitle: 'Visual Style',
    styleDescription:
      'Every style shares the exact same layout geometry — switching only swaps paper palette, borders, ornaments, and typography.',
    colorModeEyebrow: 'Luminance',
    colorModeTitle: 'Color Mode',
    colorModeDescription:
      'Choose light paper, nocturnal dark press, or automatically follow your operating system.',
    colorModeOptions: {
      light: {
        label: 'Light',
        description: 'Warm kozo washi & newsprint daylight palette',
      },
      dark: {
        label: 'Dark',
        description: 'Nocturnal indigo & midnight carbon press',
      },
      system: {
        label: 'System',
        description: 'Automatically sync with OS appearance',
      },
    },
    systemDetected: (mode) => `OS currently: ${mode === 'dark' ? 'Dark' : 'Light'}`,
    languageEyebrow: 'Localization',
    languageTitle: 'Language',
    languageDescription:
      'Switch interface text, catalog metadata, and search keywords instantly.',
    toolsEyebrow: 'Tool Catalog',
    toolsTitle: 'Supported Tools',
    toolsDescription:
      'Choose which tools appear in the catalog, sidebar, and quick search by category. Changes are saved locally.',
    toolsCountBadge: (visible, total) => `${visible} / ${total} shown`,
    showAllTools: 'Show All',
    hideAllTools: 'Hide All',
    categoryShowAll: 'Show category',
    categoryHideAll: 'Hide category',
    allToolsHiddenHint: 'All tools are currently hidden from the catalog and quick search.',
    previewEyebrow: 'Live Swatch',
    previewTitle: 'Active Appearance Preview',
    previewSampleTitle: 'Woodblock & Ink Check',
    previewSampleBody:
      'Typography, button borders, accent ink, and input contrast update immediately with your selection.',
    previewPrimaryBtn: 'Primary Action',
    previewSecondaryBtn: 'Secondary',
    previewGhostBtn: 'Ghost',
    previewInputPlaceholder: 'Sample monospace input…',
    workspaceEyebrow: 'Local Storage',
    workspaceTitle: 'Shortcuts & Workspace Data',
    shortcutsLabel: 'Keyboard Shortcuts',
    shortcutCommand: 'Open Quick Jump',
    shortcutStyle: 'Cycle Visual Style',
    shortcutDarkMode: 'Toggle Light / Dark',
    savedCountLabel: 'Saved Bookmarks',
    recentCountLabel: 'Recent Visits',
    clearRecent: 'Clear Recent History',
    recentCleared: 'Recent history cleared',
    resetDefaults: 'Reset Appearance Defaults',
    defaultsRestored: 'Defaults restored',
  },
  themes: {
    ukiyoe: {
      name: 'Ukiyo-e Press',
      tagline: 'Kozo paper, kento corner notches, stepped cartouche & double-line woodblock frames',
      details: ['Kento Corner Marks', 'Notched Cartouche', 'Double Hairline Rules'],
    },
    doujin: {
      name: 'Doujin Catalog',
      tagline: 'Newsprint pulp, hard-offset zine cards, dashed tear-off rules & blue pen bookmarks',
      details: ['Offset Print Shadows', 'Dashed Stub Rules', 'Blue Pen Bookmarks'],
    },
    'ansi-bbs': {
      name: 'ANSI BBS',
      tagline: 'CRT phosphor cyan, corner-node terminal boxes, cobalt [BRACKET] buttons & scanlines',
      details: ['Corner-Node Boxes', '[ BRACKET ] Buttons', 'Double-Beam & Scanlines'],
    },
  },
  categories: {
    crypto: {
      name: 'Crypto & Security',
      shortName: 'Crypto',
      description: 'Hashing, UUIDs, tokens, JWT inspection, and HMAC signatures.',
    },
    encoders: {
      name: 'Encoders & Radix',
      shortName: 'Encoders',
      description: 'UTF-8 Base64, Data URI, URL parsing, and arbitrary radix number conversion.',
    },
    data: {
      name: 'Data & Diff',
      shortName: 'Data',
      description: 'JSON formatting, YAML/CSV conversion, and line-level code diffing.',
    },
    web: {
      name: 'Web & Network',
      shortName: 'Network',
      description: 'Cron expressions, HTTP status codes, chmod permissions, and CIDR subnets.',
    },
    text: {
      name: 'Text & Regex',
      shortName: 'Text',
      description: 'Regular expressions, case transforms, slugs, and placeholder copy.',
    },
    time: {
      name: 'Time & Clocks',
      shortName: 'Time',
      description:
        'Countdown timers, fullscreen flip clock, Pomodoro, stopwatch, world clock, alarms, HIIT intervals, date & duration math, and timestamps.',
    },
    random: {
      name: 'Random & Chance',
      shortName: 'Random',
      description:
        'Dice roller, coin flip, spin wheel, raffle picker, team shuffler, playing cards, oracle, random numbers, lottery, and gacha simulator.',
    },
    generators: {
      name: 'Design & Generators',
      shortName: 'Generators',
      description:
        'Random color palettes, WCAG color lab, vector QR codes, mock datasets, random words & emoji, and dates or coordinates.',
    },
    images: {
      name: 'Images & Graphics',
      shortName: 'Images',
      description: 'Compress, convert, resize, crop, filter, watermark, and inspect images locally.',
    },
    videos: {
      name: 'Videos & Motion',
      shortName: 'Videos',
      description:
        'Convert, compress, extract frames, make GIFs, trim, crop, rotate, adjust speed, and extract audio locally.',
    },
  },
  tools: {
    'hash-generator': {
      name: 'Hash Generator',
      shortName: 'Hash Text',
      description: 'Compute MD5, SHA-1, SHA-256, SHA-384, and SHA-512 digests in HEX or Base64.',
    },
    'uuid-generator': {
      name: 'UUID & NanoID Generator',
      shortName: 'UUID / NanoID',
      description: 'Generate bulk UUID v4, time-ordered UUID v7, and compact NanoID strings.',
    },
    'password-generator': {
      name: 'Token & Password Generator',
      shortName: 'Token Gen',
      description: 'Cryptographically secure passwords and API tokens with entropy scoring.',
    },
    'jwt-decoder': {
      name: 'JWT Decoder & Inspector',
      shortName: 'JWT Decoder',
      description: 'Decode JWT headers, payload claims, expiration windows, and signatures locally.',
    },
    'hmac-generator': {
      name: 'HMAC Signature Generator',
      shortName: 'HMAC Signer',
      description: 'Sign webhook payloads using HMAC-SHA256, SHA-512, or SHA-1 with a secret key.',
    },
    base64: {
      name: 'Base64 Encoder & Decoder',
      shortName: 'Base64 Codec',
      description: 'UTF-8 safe Base64 and Base64URL codec plus local file-to-Data-URI encoder.',
    },
    'url-parser': {
      name: 'URL Parser & Codec',
      shortName: 'URL Parser',
      description: 'Inspect URL segments, query parameters, and encode/decode URI components.',
    },
    'number-base': {
      name: 'Number Base Converter',
      shortName: 'Radix Base',
      description: 'Convert huge integers across Binary, Octal, Decimal, Hex, and custom radix 2–36.',
    },
    'color-converter': {
      name: 'Color Converter & Contrast',
      shortName: 'Color Lab',
      description: 'Convert HEX, RGB, HSL, and CMYK values with instant WCAG AA/AAA contrast ratios.',
    },
    'json-formatter': {
      name: 'JSON Formatter & Minifier',
      shortName: 'JSON Format',
      description: 'Prettify, minify, validate, and sort keys in JSON with size and depth metrics.',
    },
    'json-yaml-csv': {
      name: 'JSON ↔ YAML & CSV',
      shortName: 'JSON/YAML/CSV',
      description: 'Convert cleanly between JSON, YAML configs, and tabular CSV datasets.',
    },
    'text-diff': {
      name: 'Text & Code Diff Checker',
      shortName: 'Diff Checker',
      description: 'Compare two snippets side-by-side with line-level or inline word highlighting.',
    },
    'cron-explainer': {
      name: 'Cron Expression Explainer',
      shortName: 'Cron Parser',
      description: 'Translate 5-field cron schedules into plain English and preview upcoming runs.',
    },
    'http-status': {
      name: 'HTTP Status Reference',
      shortName: 'HTTP Codes',
      description: 'Fast searchable reference for HTTP 1xx through 5xx status codes and semantics.',
    },
    'chmod-calculator': {
      name: 'Chmod Permission Calculator',
      shortName: 'Chmod Calc',
      description: 'Build Unix file permission octals, symbolic flags, and ready-to-run CLI commands.',
    },
    'ipv4-subnet': {
      name: 'IPv4 / CIDR Subnet Calculator',
      shortName: 'IPv4 Subnet',
      description: 'Calculate network, broadcast, usable host range, mask, and binary representation.',
    },
    'regex-tester': {
      name: 'Regex Tester & Replacer',
      shortName: 'Regex Lab',
      description: 'Test regular expressions with live match highlights, capture groups, and replace.',
    },
    'case-converter': {
      name: 'Case Converter & Stats',
      shortName: 'Case & Stats',
      description: 'Switch between camelCase, snake_case, kebab-case, PascalCase, and count bytes.',
    },
    'slug-lorem': {
      name: 'Slug & Copy Generator',
      shortName: 'Slug & Copy',
      description: 'Turn titles into clean URL slugs and generate editorial placeholder paragraphs.',
    },
    timestamp: {
      name: 'Unix Timestamp Converter',
      shortName: 'Timestamps',
      description: 'Live Unix clock and instant converter between epoch seconds, ms, ISO, and local time.',
    },
    'qr-code': {
      name: 'Vector QR Code Generator',
      shortName: 'QR Generator',
      description: 'Create crisp SVG QR codes with custom ink/paper palettes and instant download.',
    },
    'image-compressor': {
      name: 'Image Compressor',
      shortName: 'Image Compress',
      description:
        'Shrink PNG, JPEG, and WebP file sizes with quality slider, target KB auto-fit, and split compare.',
    },
    'image-converter': {
      name: 'Image Format Converter',
      shortName: 'Image Convert',
      description:
        'Batch convert images (and SVG) between PNG, JPEG, WebP, AVIF, BMP, and multi-size ICO locally.',
    },
    'image-resizer': {
      name: 'Image Resizer & Presets',
      shortName: 'Image Resize',
      description:
        'Scale images by exact pixels, percentage, or social presets with cover/contain fit and pixel-art mode.',
    },
    'image-cropper': {
      name: 'Image Cropper & Avatar Mask',
      shortName: 'Image Crop',
      description:
        'Interactive crop frame with aspect ratio locks, pixel coordinates, and circular avatar cutout.',
    },
    'image-transform': {
      name: 'Rotate, Flip & Round Corners',
      shortName: 'Rotate & Round',
      description:
        'Rotate by 90° or free angle, mirror horizontally/vertically, round corners, and add canvas padding.',
    },
    'image-filters': {
      name: 'Photo Filters & Adjustments',
      shortName: 'Photo Filters',
      description:
        'Adjust brightness, contrast, saturation, hue, sepia, blur, and vignette with instant presets.',
    },
    'image-watermark': {
      name: 'Image Watermark Studio',
      shortName: 'Watermark',
      description:
        'Stamp custom text or logo watermarks with 9-point placement or diagonal tiled protection.',
    },
    'image-favicon': {
      name: 'Favicon & App Icon Generator',
      shortName: 'Favicon Gen',
      description:
        'Build real multi-size favicon.ico and Apple/PWA PNG icons from any logo, letters, or emoji.',
    },
    'image-palette': {
      name: 'Image Color Picker & Palette',
      shortName: 'Image Palette',
      description:
        'Pick exact pixel colors and extract dominant palettes ready for CSS variables, Tailwind, or JSON.',
    },
    'image-metadata': {
      name: 'Image EXIF Inspector & Stripper',
      shortName: 'EXIF & Base64',
      description:
        'Inspect EXIF camera/GPS metadata, scrub hidden privacy tags losslessly, and export Data URI snippets.',
    },
    'video-converter': {
      name: 'Video Format Converter',
      shortName: 'Video Convert',
      description:
        'Convert videos between MP4, WebM, MOV, and MKV locally with WebCodecs hardware acceleration and FFmpeg fallback.',
    },
    'video-compressor': {
      name: 'Video Compressor',
      shortName: 'Video Compress',
      description:
        'Reduce video file size by quality preset, target MB bitrate auto-fit, resolution cap, and FPS limit.',
    },
    'video-to-frames': {
      name: 'Video to Frames Extractor',
      shortName: 'To Frames',
      description:
        'Extract PNG, JPEG, or WebP image sequences by FPS, fixed frame count, or single snapshot with one-click ZIP download.',
    },
    'video-to-gif': {
      name: 'Video to GIF Maker',
      shortName: 'Video to GIF',
      description:
        'Turn any video clip into an optimized looping animated GIF with custom FPS, width, and palette colors.',
    },
    'video-trimmer': {
      name: 'Video Trimmer & Cutter',
      shortName: 'Video Trim',
      description:
        'Cut video clips accurately with timeline sliders, playhead in/out points, and fast lossless copy or re-encode.',
    },
    'video-resize-crop': {
      name: 'Video Resizer & Cropper',
      shortName: 'Resize & Crop',
      description:
        'Crop videos to 16:9, 9:16, 1:1, or 4:5 with live framing preview and scale to 4K, 1080p, 720p, or custom pixels.',
    },
    'video-transform': {
      name: 'Video Rotate & Flip',
      shortName: 'Rotate & Flip',
      description:
        'Rotate videos by 90°, 180°, or 270° and mirror horizontally or vertically with live preview.',
    },
    'video-speed-mute': {
      name: 'Video Speed & Mute',
      shortName: 'Speed & Mute',
      description:
        'Change video playback speed from 0.25× to 4× with synced audio or strip the audio track completely.',
    },
    'video-to-audio': {
      name: 'Video to Audio Extractor',
      shortName: 'Extract Audio',
      description:
        'Extract audio tracks from video files into WAV, MP3, M4A (AAC), or OGG with optional clip trimming.',
    },
    'video-inspector': {
      name: 'Video Inspector & Contact Sheet',
      shortName: 'Video Info & Grid',
      description:
        'Inspect codecs, bitrate, FPS, color space, and audio streams, plus generate downloadable thumbnail contact sheets.',
    },
    'countdown-timer': {
      name: 'Countdown Timer',
      shortName: 'Countdown',
      description:
        'Run one or multiple countdown timers with presets, synthesized alert chimes, tab sync, and fullscreen display.',
    },
    'fullscreen-clock': {
      name: 'Fullscreen Clock & Flip Clock',
      shortName: 'Fullscreen Clock',
      description:
        'Distraction-free fullscreen flip, digital, editorial, and analog clock with Wake Lock and theme styling.',
    },
    'pomodoro-timer': {
      name: 'Pomodoro Focus Timer',
      shortName: 'Pomodoro',
      description:
        'Structured 25/5 focus sessions with custom intervals, local ambient noise, task queue, and daily stats.',
    },
    stopwatch: {
      name: 'Stopwatch & Lap Timer',
      shortName: 'Stopwatch',
      description:
        'Millisecond-precision online stopwatch with split laps, fastest/slowest highlights, fullscreen mode, and CSV export.',
    },
    'world-clock': {
      name: 'World Clock & Timezone Converter',
      shortName: 'World Clock',
      description:
        'Compare live city clocks and slide through 24 hours to plan global meetings with automatic DST handling.',
    },
    'date-calculator': {
      name: 'Date Calculator & Day Counter',
      shortName: 'Date Calc',
      description:
        'Count calendar and working days between dates, add or subtract periods, and track saved event countdowns.',
    },
    'alarm-clock': {
      name: 'Online Alarm Clock',
      shortName: 'Alarm Clock',
      description:
        'Schedule browser alarms with custom labels, synthesized ringtones, weekday repeats, snooze, and notifications.',
    },
    'interval-timer': {
      name: 'Interval & HIIT Timer',
      shortName: 'Interval / HIIT',
      description:
        'Tabata, HIIT, EMOM, and custom work/rest interval timer with 3-2-1 audio cues and fullscreen display.',
    },
    'time-duration': {
      name: 'Time Duration & Work Hours Calc',
      shortName: 'Time Duration',
      description:
        'Add or subtract multiple HH:MM:SS durations and calculate weekly work hours with break deductions and pay.',
    },
    'dice-roller': {
      name: 'Dice Roller & TRPG Formula',
      shortName: 'Dice Roller',
      description:
        'Roll standard d6 and polyhedral TRPG dice (d4–d100) with expressions like 2d6+3, advantage/disadvantage, audio, and stats.',
    },
    'coin-flip': {
      name: 'Coin Flip & Batch Simulator',
      shortName: 'Coin Flip',
      description:
        'Flip a fair CSPRNG coin with custom labels, single or 1,000× batch simulation, streak tracking, and distribution stats.',
    },
    'spin-wheel': {
      name: 'Spin the Wheel Picker',
      shortName: 'Spin Wheel',
      description:
        'Interactive weighted decision wheel with custom slices, auto-remove winners, fullscreen mode, presets, and peg click audio.',
    },
    'random-picker': {
      name: 'Random Name Picker & Raffle',
      shortName: 'Name Picker',
      description:
        'Draw one or multiple winners from any list with weighted tickets, elimination mode, live rolling reveal, and round history.',
    },
    'team-shuffler': {
      name: 'Team Generator & List Shuffler',
      shortName: 'Teams & Shuffle',
      description:
        'Split rosters into balanced random teams, shuffle turn order, or generate single-cycle Secret Santa gift pairings.',
    },
    'card-drawer': {
      name: 'Playing Card Drawer & Shuffler',
      shortName: 'Card Drawer',
      description:
        'Shuffle 1–8 decks of 52 or 54 playing cards with Fisher-Yates CSPRNG, deal hands, and track remaining cards by suit.',
    },
    'yes-no-oracle': {
      name: 'Yes / No & Fortune Oracle',
      shortName: 'Yes / No Oracle',
      description:
        'Quick unbiased Yes/No coin decisions, classic Magic 8-Ball replies, and traditional Omikuji fortune slips with reading history.',
    },
    'random-number': {
      name: 'Random Number Generator',
      shortName: 'Random Number',
      description:
        'Generate unbiased CSPRNG integers or decimals in uniform or normal Gaussian distributions with no-repeat mode, histogram, and CSV.',
    },
    'lottery-generator': {
      name: 'Lottery Number Generator',
      shortName: 'Lottery Picker',
      description:
        'Quick-pick lottery combinations for Powerball, Mega Millions, EuroMillions, Loto 6/7, Double Color Ball, Super Lotto, or custom rules.',
    },
    'gacha-simulator': {
      name: 'Weighted & Gacha Simulator',
      shortName: 'Gacha Sim',
      description:
        'Configure custom weighted loot tables with optional hard pity guarantees and run 1×, 10×, or 10,000× Monte Carlo rate checks.',
    },
    'random-palette': {
      name: 'Random Color & Palette Generator',
      shortName: 'Color Palette',
      description:
        'Generate harmonious palettes (analogous, complementary, triadic, pastel, earthy), lock swatches, and export CSS, Tailwind, or JSON.',
    },
    'mock-data-generator': {
      name: 'Mock Data Generator',
      shortName: 'Mock Data',
      description:
        'Build custom schemas with names, emails, UUIDs, dates, IPs, cities, and prices; export up to 500 rows to JSON, CSV, SQL, or Markdown.',
    },
    'random-word-emoji': {
      name: 'Random Word, Letter & Emoji',
      shortName: 'Words & Emoji',
      description:
        'Generate random English or Chinese prompt words, letters with ambiguous-char filtering, and themed emoji batches for brainstorming.',
    },
    'random-date-coord': {
      name: 'Random Date & Coordinates',
      shortName: 'Date & Coords',
      description:
        'Generate random dates within custom bounds (weekdays optional) and area-uniform spherical geographic coordinates with map links and CSV.',
    },
  },
}
