import {
  AlertTriangle,
  ArrowLeftRight,
  ChevronDown,
  ChevronUp,
  Download,
  Grip,
  KeyRound,
  Layers,
  Plus,
  Printer,
  Radio,
  RotateCcw,
  Sparkles,
  Square,
  Trash2,
  Volume2,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  CodeOutput,
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolTextarea,
  ToolToggle,
  cn,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

/* ============================================================================
   TYPES
   ============================================================================ */

type WorkbenchTab = 'caesar' | 'classical' | 'nato' | 'braille'
type CipherDirection = 'encode' | 'decode'
type CaesarVariant = 'caesar' | 'rot5' | 'rot18' | 'rot47'
type ClassicalCipherId = 'vigenere' | 'beaufort' | 'atbash' | 'affine' | 'railfence'
type ForeignCharMode = 'keep' | 'strip'
type CrackerSort = 'rank' | 'shift'

interface CopyBundle {
  tabs: Record<WorkbenchTab, { label: string; short: string; desc: string }>
  common: {
    encode: string
    decode: string
    input: string
    output: string
    swap: string
    download: string
    clear: string
    presets: string
    inputLen: string
    outputLen: string
    chars: string
    modeLabel: string
    icLabel: string
    entropyLabel: string
    icSub: (entropy: string) => string
    noOutput: string
    copiedTable: string
  }
  caesar: {
    variantLabel: string
    shiftLabel: string
    caesarOption: string
    selfInverseNote: string
    crackerEyebrow: string
    crackerTitle: string
    crackerSubtitle: string
    topMatch: string
    applyShift: string
    chiSquared: string
    confidence: Record<'high' | 'medium' | 'low', string>
    needLetters: string
    freqChartTitle: string
    freqChartObserved: string
    freqChartEnglish: string
    bruteTableTitle: string
    sortByRank: string
    sortByShift: string
    colShift: string
    colChiSq: string
    colPreview: string
    activeTag: string
    bestTag: string
    presets: {
      secret: string
      rot13: string
      rot47: string
    }
  }
  classical: {
    cipherNames: Record<ClassicalCipherId, string>
    keywordLabel: string
    keywordHint: string
    keywordEmptyWarn: string
    reciprocalNote: string
    atbashMirrorNote: string
    affineALabel: string
    affineBLabel: string
    affineCoprimeOk: (inv: number) => string
    affineCoprimeErr: (gcdVal: number) => string
    railsLabel: string
    foreignKeep: string
    foreignStrip: string
    foreignModeLabel: string
    previewEyebrow: string
    previewMappingTitle: string
    previewRailTitle: string
    rowIndex: string
    rowInput: string
    rowKey: string
    rowOutput: string
    railRowLabel: (n: number) => string
    truncatedNote: (shown: number, total: number) => string
    emptyPreview: string
    presets: {
      vigenere: string
      railfence: string
      affine: string
      atbash: string
    }
  }
  nato: {
    dirEncode: string
    dirDecode: string
    icaoDigitsLabel: string
    markCaseLabel: string
    readAloud: string
    stopSpeech: string
    speechRate: string
    speechUnsupported: string
    speakingNow: string
    tilesEyebrow: string
    tilesTitle: string
    tilesHint: string
    tokensStat: string
    ambiguousStat: string
    unknownTokensNote: (count: number) => string
    badges: {
      digitZero: string
      letterO: string
      digitOne: string
      upperI: string
      lowerL: string
      digitFive: string
      letterS: string
      digitTwo: string
      letterZ: string
      digitEight: string
      letterB: string
      upper: string
      lower: string
      digit: string
      symbol: string
      space: string
    }
    refEyebrow: string
    refTitle: string
    showRef: string
    hideRef: string
    copyRef: string
    printRef: string
    colChar: string
    colWord: string
    colPronunciation: string
    colMorse: string
    presets: {
      serial: string
      wifi: string
      booking: string
      decode: string
    }
  }
  braille: {
    dirEncode: string
    dirDecode: string
    useBlankLabel: string
    cellsStat: string
    dotDensityStat: string
    builderEyebrow: string
    builderTitle: string
    builderHint: string
    activeDots: string
    noneDots: string
    meaningLabel: string
    meaningUnknown: string
    meaningBlank: string
    meaningCap: string
    meaningNum: string
    meaningLetterSign: string
    appendCell: string
    resetDots: string
    inspectorEyebrow: string
    inspectorTitle: string
    inspectorHint: string
    truncatedCells: (shown: number, total: number) => string
    presets: {
      greeting: string
      alphanum: string
      decode: string
    }
  }
}

/* ============================================================================
   TRILINGUAL COPY (en, zh-CN, ja)
   ============================================================================ */

const COPY: Record<LocaleId, CopyBundle> = {
  en: {
    tabs: {
      caesar: {
        label: 'Caesar & ROT',
        short: 'Caesar / ROT',
        desc: 'Caesar 0–25, ROT5/13/18/47 & Chi-Squared English Auto-Cracker',
      },
      classical: {
        label: 'Classical Ciphers',
        short: 'Classical',
        desc: 'Vigenère, Beaufort, Atbash, Affine & Rail Fence with visual trace',
      },
      nato: {
        label: 'NATO Phonetic',
        short: 'NATO (ICAO)',
        desc: 'Bidirectional ICAO spelling, ambiguity badges & voice readout',
      },
      braille: {
        label: 'Unicode Braille',
        short: 'Braille ⠀–⠿',
        desc: 'Bidirectional Grade-1 Unicode Braille & 6-dot interactive builder',
      },
    },
    common: {
      encode: 'Encode',
      decode: 'Decode',
      input: 'Input',
      output: 'Output',
      swap: 'Swap ↔',
      download: 'Download .txt',
      clear: 'Clear',
      presets: 'Sample Presets',
      inputLen: 'Input Length',
      outputLen: 'Output Length',
      chars: 'chars',
      modeLabel: 'Active Config',
      icLabel: 'Index of Coincidence',
      entropyLabel: 'Shannon Entropy',
      icSub: (h) => `Entropy ${h} bits/char`,
      noOutput: 'Result will appear here...',
      copiedTable: 'Copy Table',
    },
    caesar: {
      variantLabel: 'Transform Mode',
      shiftLabel: 'Caesar Shift',
      caesarOption: 'Caesar (0–25)',
      selfInverseNote: 'Self-inverse: encoding and decoding produce the same transform.',
      crackerEyebrow: 'Frequency Cryptanalysis',
      crackerTitle: 'English Chi-Squared Auto-Cracker',
      crackerSubtitle:
        'Tests all 26 Caesar decryption shifts against standard English frequencies (ETAOIN...). Lower χ² indicates a closer English match.',
      topMatch: 'Best Candidate',
      applyShift: 'Apply Shift',
      chiSquared: 'χ² Score',
      confidence: {
        high: 'High Confidence',
        medium: 'Medium Confidence',
        low: 'Low Confidence',
      },
      needLetters: 'Enter English A–Z text to run automatic Chi-Squared frequency cracking.',
      freqChartTitle: 'A–Z Letter Frequency vs. Standard English (%)',
      freqChartObserved: 'Decoded Text',
      freqChartEnglish: 'Standard English',
      bruteTableTitle: 'All 26 Shifts — Click Any Row to Apply',
      sortByRank: 'Best Match First',
      sortByShift: 'Shift 0 → 25',
      colShift: 'Shift',
      colChiSq: 'χ²',
      colPreview: 'Decoded Preview',
      activeTag: 'Active',
      bestTag: 'Best',
      presets: {
        secret: 'Secret Caesar Ciphertext to Crack',
        rot13: 'ROT13 Classic',
        rot47: 'ROT47 Printable ASCII',
      },
    },
    classical: {
      cipherNames: {
        vigenere: 'Vigenère',
        beaufort: 'Beaufort',
        atbash: 'Atbash (A↔Z)',
        affine: 'Affine (ax+b)',
        railfence: 'Rail Fence',
      },
      keywordLabel: 'Keyword (A–Z)',
      keywordHint: 'Letters only; repeats over plaintext',
      keywordEmptyWarn: 'Enter at least one A–Z letter for the keyword.',
      reciprocalNote: 'Reciprocal cipher: Encode and Decode use the exact same operation.',
      atbashMirrorNote: 'Mirror substitution: A↔Z, B↔Y, C↔X ... M↔N (self-inverse).',
      affineALabel: 'Multiplier a (coprime to 26)',
      affineBLabel: 'Offset b (0–25)',
      affineCoprimeOk: (inv) => `Valid · gcd(a, 26) = 1 · a⁻¹ mod 26 = ${inv}`,
      affineCoprimeErr: (g) => `Invalid · gcd(a, 26) = ${g} (must be 1 to invert)`,
      railsLabel: 'Rails (2–12)',
      foreignKeep: 'Keep non-letters',
      foreignStrip: 'Strip non-letters',
      foreignModeLabel: 'Foreign Characters',
      previewEyebrow: 'Step-by-Step Visualizer',
      previewMappingTitle: 'Aligned Plaintext / Keystream / Ciphertext',
      previewRailTitle: 'Rail Fence Zigzag Matrix',
      rowIndex: '#',
      rowInput: 'In',
      rowKey: 'Key / Rule',
      rowOutput: 'Out',
      railRowLabel: (n) => `R${n}`,
      truncatedNote: (shown, total) => `Showing first ${shown} of ${total} characters`,
      emptyPreview: 'Type or load a preset to inspect the step-by-step trace.',
      presets: {
        vigenere: 'Vigenère Classic',
        railfence: 'Rail Fence Zigzag',
        affine: 'Affine (5x + 8)',
        atbash: 'Atbash Mirror',
      },
    },
    nato: {
      dirEncode: 'Text → NATO',
      dirDecode: 'NATO → Text',
      icaoDigitsLabel: 'ICAO digits (Fower / Fife / Ait / Niner)',
      markCaseLabel: 'Prefix uppercase with "Capital"',
      readAloud: 'Read Aloud',
      stopSpeech: 'Stop',
      speechRate: 'Voice Rate',
      speechUnsupported: 'Web Speech API unavailable in this browser.',
      speakingNow: 'Speaking…',
      tilesEyebrow: 'Phone Dictation Grid',
      tilesTitle: 'Per-Character Phonetic & Ambiguity Tiles',
      tilesHint: 'Click any tile to pronounce that character alone.',
      tokensStat: 'Phonetic Tokens',
      ambiguousStat: 'Ambiguous Chars',
      unknownTokensNote: (count) => `${count} unrecognized token(s) preserved or skipped.`,
      badges: {
        digitZero: 'DIGIT 0 ≠ O',
        letterO: 'LETTER O ≠ 0',
        digitOne: 'DIGIT 1 ≠ I/l',
        upperI: 'UPPER I ≠ 1/l',
        lowerL: 'LOWER l ≠ 1/I',
        digitFive: 'DIGIT 5 ≠ S',
        letterS: 'LETTER S ≠ 5',
        digitTwo: 'DIGIT 2 ≠ Z',
        letterZ: 'LETTER Z ≠ 2',
        digitEight: 'DIGIT 8 ≠ B',
        letterB: 'LETTER B ≠ 8',
        upper: 'UPPER',
        lower: 'LOWER',
        digit: 'DIGIT',
        symbol: 'SYMBOL',
        space: 'SPACE',
      },
      refEyebrow: 'ICAO Standard Reference',
      refTitle: '26 NATO Code Words, Digits & Morse Equivalents',
      showRef: 'Show Reference Table',
      hideRef: 'Hide Reference Table',
      copyRef: 'Copy Table',
      printRef: 'Print Sheet',
      colChar: 'Char',
      colWord: 'ICAO Word',
      colPronunciation: 'Pronunciation',
      colMorse: 'Morse',
      presets: {
        serial: 'Serial Number A0O1-Il9Z',
        wifi: 'Wi-Fi Password',
        booking: 'Booking Code',
        decode: 'NATO Phrase to Decode',
      },
    },
    braille: {
      dirEncode: 'Text → Braille',
      dirDecode: 'Braille → Text',
      useBlankLabel: 'Use Braille Blank (⠀) for spaces',
      cellsStat: 'Braille Cells',
      dotDensityStat: 'Raised Dot Density',
      builderEyebrow: 'Interactive 6-Dot Matrix',
      builderTitle: 'Braille Cell Composer',
      builderHint: 'Toggle dots 1–6 to build any Braille cell, then append it to your input.',
      activeDots: 'Active Dots',
      noneDots: 'None (Blank)',
      meaningLabel: 'Grade-1 Meaning',
      meaningUnknown: 'Custom / Unmapped pattern',
      meaningBlank: 'Space / Blank cell',
      meaningCap: 'Capital sign (next letter uppercase)',
      meaningNum: 'Number sign (digits follow)',
      meaningLetterSign: 'Letter sign (exits number mode)',
      appendCell: 'Append Cell',
      resetDots: 'Clear Dots',
      inspectorEyebrow: 'Per-Cell Breakdown',
      inspectorTitle: '6-Dot Braille Cell Inspector',
      inspectorHint: 'Click any cell to load its dot pattern into the composer.',
      truncatedCells: (shown, total) => `Showing first ${shown} of ${total} Braille cells`,
      presets: {
        greeting: 'Braille Greeting',
        alphanum: 'Letters & Numbers',
        decode: 'Braille to Decode',
      },
    },
  },
  'zh-CN': {
    tabs: {
      caesar: {
        label: '凯撒 & ROT',
        short: '凯撒 / ROT',
        desc: '凯撒 0–25、ROT5/13/18/47 与英文卡方词频自动破译',
      },
      classical: {
        label: '古典密码',
        short: '古典密码',
        desc: '维吉尼亚、博福特、阿特巴希、仿射与栅栏密码及可视化追踪',
      },
      nato: {
        label: '北约音标',
        short: '北约音标',
        desc: 'ICAO 音标双向转换、易混字符徽章与本地语音朗读',
      },
      braille: {
        label: 'Unicode 盲文',
        short: '盲文 ⠀–⠿',
        desc: '一级 Unicode 盲文双向转换与交互式六点拼字矩阵',
      },
    },
    common: {
      encode: '加密 / 编码',
      decode: '解密 / 解码',
      input: '输入文本',
      output: '输出结果',
      swap: '互换 ↔',
      download: '下载 .txt',
      clear: '清空',
      presets: '示例预设',
      inputLen: '输入长度',
      outputLen: '输出长度',
      chars: '字符',
      modeLabel: '当前配置',
      icLabel: '重合指数 (IC)',
      entropyLabel: '香农熵',
      icSub: (h) => `信息熵 ${h} bits/字符`,
      noOutput: '转换结果将显示在这里...',
      copiedTable: '复制速查表',
    },
    caesar: {
      variantLabel: '变换模式',
      shiftLabel: '凯撒偏移量',
      caesarOption: '凯撒 (0–25)',
      selfInverseNote: '自反变换：加密与解密执行相同的操作。',
      crackerEyebrow: '词频密码分析',
      crackerTitle: '英文卡方检验 (Chi-Squared) 自动破译',
      crackerSubtitle:
        '对全部 26 种凯撒偏移进行解密并与标准英文字母频率（ETAOIN...）做卡方检验，χ² 越低越接近真实英文明文。',
      topMatch: '最佳候选',
      applyShift: '应用该偏移',
      chiSquared: 'χ² 得分',
      confidence: {
        high: '高置信度',
        medium: '中置信度',
        low: '低置信度',
      },
      needLetters: '请输入包含 A–Z 英文字母的密文以启动卡方自动破译。',
      freqChartTitle: 'A–Z 字母频率对比：当前解码 vs 标准英文 (%)',
      freqChartObserved: '解码文本',
      freqChartEnglish: '标准英文',
      bruteTableTitle: '26 组全偏移枚举表 — 点击任意行即可应用',
      sortByRank: '按匹配度排序',
      sortByShift: '按偏移 0 → 25',
      colShift: '偏移',
      colChiSq: 'χ²',
      colPreview: '解码预览',
      activeTag: '当前',
      bestTag: '最佳',
      presets: {
        secret: '待破译凯撒密文',
        rot13: '经典 ROT13',
        rot47: 'ROT47 可打印 ASCII',
      },
    },
    classical: {
      cipherNames: {
        vigenere: '维吉尼亚',
        beaufort: '博福特',
        atbash: '阿特巴希 (A↔Z)',
        affine: '仿射 (ax+b)',
        railfence: '栅栏密码',
      },
      keywordLabel: '密钥词 (A–Z)',
      keywordHint: '仅取英文字母循环对齐',
      keywordEmptyWarn: '请至少输入一个 A–Z 英文字母作为密钥。',
      reciprocalNote: '对合密码：加密与解密使用完全相同的运算公式。',
      atbashMirrorNote: '镜像替换：A↔Z、B↔Y、C↔X … M↔N（自反）。',
      affineALabel: '乘数 a（须与 26 互素）',
      affineBLabel: '平移 b (0–25)',
      affineCoprimeOk: (inv) => `有效 · gcd(a, 26) = 1 · 模逆元 a⁻¹ = ${inv}`,
      affineCoprimeErr: (g) => `无效 · gcd(a, 26) = ${g}（必须为 1 才可逆）`,
      railsLabel: '栅栏行数 (2–12)',
      foreignKeep: '保留非字母字符',
      foreignStrip: '剔除非字母字符',
      foreignModeLabel: '非字母处理',
      previewEyebrow: '逐位过程可视化',
      previewMappingTitle: '明文 / 密钥流 / 密文 对齐映射',
      previewRailTitle: '栅栏锯齿轨迹矩阵',
      rowIndex: '位',
      rowInput: '输入',
      rowKey: '密钥/规则',
      rowOutput: '输出',
      railRowLabel: (n) => `第${n}轨`,
      truncatedNote: (shown, total) => `仅展示前 ${shown} 个字符（共 ${total} 个）`,
      emptyPreview: '输入文本或加载示例后可查看逐位变换轨迹。',
      presets: {
        vigenere: '维吉尼亚经典',
        railfence: '栅栏锯齿示例',
        affine: '仿射密码 (5x+8)',
        atbash: '阿特巴希镜像',
      },
    },
    nato: {
      dirEncode: '文本 → 北约音标',
      dirDecode: '北约音标 → 文本',
      icaoDigitsLabel: 'ICAO 航空数字读法 (Fower / Fife / Ait / Niner)',
      markCaseLabel: '大写字母前添加 "Capital"',
      readAloud: '本地语音朗读',
      stopSpeech: '停止朗读',
      speechRate: '语速',
      speechUnsupported: '当前浏览器不支持 Web Speech API 语音合成。',
      speakingNow: '正在朗读…',
      tilesEyebrow: '电话报读辅助卡片',
      tilesTitle: '逐字符音标与易混字符识别卡',
      tilesHint: '点击任意卡片可单独朗读该字符音标，清晰区分 0/O 与 1/I/l。',
      tokensStat: '音标词数',
      ambiguousStat: '易混字符数',
      unknownTokensNote: (count) => `有 ${count} 个未识别词元已跳过或保留。`,
      badges: {
        digitZero: '数字 0 ≠ 字母 O',
        letterO: '字母 O ≠ 数字 0',
        digitOne: '数字 1 ≠ I/l',
        upperI: '大写 I ≠ 1/l',
        lowerL: '小写 l ≠ 1/I',
        digitFive: '数字 5 ≠ S',
        letterS: '字母 S ≠ 5',
        digitTwo: '数字 2 ≠ Z',
        letterZ: '字母 Z ≠ 2',
        digitEight: '数字 8 ≠ B',
        letterB: '字母 B ≠ 8',
        upper: '大写',
        lower: '小写',
        digit: '数字',
        symbol: '符号',
        space: '空格',
      },
      refEyebrow: 'ICAO 标准速查表',
      refTitle: '26 个北约音标词、数字与摩斯电码对照',
      showRef: '展开速查表',
      hideRef: '收起速查表',
      copyRef: '复制对照表',
      printRef: '打印速查页',
      colChar: '字符',
      colWord: 'ICAO 音标',
      colPronunciation: '航空读音',
      colMorse: '摩斯码',
      presets: {
        serial: '序列号 A0O1-Il9Z',
        wifi: 'Wi-Fi 密码',
        booking: '航班/预订码',
        decode: '北约音标还原文本',
      },
    },
    braille: {
      dirEncode: '文本 → 盲文',
      dirDecode: '盲文 → 文本',
      useBlankLabel: '空格使用盲文空白符 (⠀)',
      cellsStat: '盲文格数',
      dotDensityStat: '凸点密度',
      builderEyebrow: '交互式六点矩阵',
      builderTitle: '六点盲文拼字器',
      builderHint: '点击 1–6 号点位自由组合盲文字符，并一键追加到输入框。',
      activeDots: '点亮位',
      noneDots: '无（空白格）',
      meaningLabel: '一级盲文含义',
      meaningUnknown: '自定义 / 未映射点型',
      meaningBlank: '空格 / 空白格',
      meaningCap: '大写引导符（后续字母大写）',
      meaningNum: '数字符号（后续进入数字模式）',
      meaningLetterSign: '字母符号（退出数字模式）',
      appendCell: '追加到输入',
      resetDots: '重置点阵',
      inspectorEyebrow: '逐格结构检查',
      inspectorTitle: '六点盲文点阵检查器',
      inspectorHint: '点击任意盲文格可将其点阵加载到上方拼字器中查看或修改。',
      truncatedCells: (shown, total) => `仅展示前 ${shown} 格（共 ${total} 格）`,
      presets: {
        greeting: '盲文问候语',
        alphanum: '字母与数字',
        decode: '盲文解码示例',
      },
    },
  },
  ja: {
    tabs: {
      caesar: {
        label: 'シーザー & ROT',
        short: 'シーザー / ROT',
        desc: 'シーザー 0〜25・ROT5/13/18/47・英語カイ二乗自動解読',
      },
      classical: {
        label: '古典暗号',
        short: '古典暗号',
        desc: 'ヴィジュネル・ボーフォート・アトバシュ・アフィン・レールフェンス可視化',
      },
      nato: {
        label: 'NATO 音標',
        short: 'NATO (ICAO)',
        desc: '双方向 ICAO フォネティック・識別バッジ・音声読み上げ',
      },
      braille: {
        label: 'Unicode 点字',
        short: '点字 ⠀–⠿',
        desc: 'Grade-1 Unicode 点字双方向変換＆6点セルビルダー',
      },
    },
    common: {
      encode: '暗号化 / 変換',
      decode: '復号 / 逆変換',
      input: '入力テキスト',
      output: '出力結果',
      swap: '入替 ↔',
      download: '.txt 保存',
      clear: 'クリア',
      presets: 'サンプルプリセット',
      inputLen: '入力文字数',
      outputLen: '出力文字数',
      chars: '文字',
      modeLabel: '現在の設定',
      icLabel: '一致指数 (IC)',
      entropyLabel: 'シャノンエントロピー',
      icSub: (h) => `エントロピー ${h} bits/文字`,
      noOutput: '変換結果がここに表示されます...',
      copiedTable: '表をコピー',
    },
    caesar: {
      variantLabel: '変換モード',
      shiftLabel: 'シーザーシフト量',
      caesarOption: 'シーザー (0–25)',
      selfInverseNote: '自己逆変換：暗号化と復号で同じ結果になります。',
      crackerEyebrow: '頻度暗号解析',
      crackerTitle: '英語カイ二乗 (χ²) 自動解読器',
      crackerSubtitle:
        '全26通りのシフトを復号し、標準英語の文字頻度（ETAOIN...）とのカイ二乗値を計算します。χ² が小さいほど自然な英語に近づきます。',
      topMatch: '最有力候補',
      applyShift: 'このシフトを適用',
      chiSquared: 'χ² スコア',
      confidence: {
        high: '高信頼度',
        medium: '中信頼度',
        low: '低信頼度',
      },
      needLetters: 'カイ二乗自動解読を行うには A–Z の英字を入力してください。',
      freqChartTitle: 'A–Z 文字頻度比較：復号結果 vs 標準英語 (%)',
      freqChartObserved: '復号テキスト',
      freqChartEnglish: '標準英語',
      bruteTableTitle: '全26シフト一覧 — 行をクリックして即適用',
      sortByRank: '一致順に表示',
      sortByShift: 'シフト 0 → 25',
      colShift: 'シフト',
      colChiSq: 'χ²',
      colPreview: '復号プレビュー',
      activeTag: '適用中',
      bestTag: '最有力',
      presets: {
        secret: '自動解読用シーザー暗号文',
        rot13: '定番 ROT13',
        rot47: 'ROT47 印字可能 ASCII',
      },
    },
    classical: {
      cipherNames: {
        vigenere: 'ヴィジュネル',
        beaufort: 'ボーフォート',
        atbash: 'アトバシュ (A↔Z)',
        affine: 'アフィン (ax+b)',
        railfence: 'レールフェンス',
      },
      keywordLabel: '鍵語キーワード (A–Z)',
      keywordHint: '英字のみ抽出して繰り返し適用',
      keywordEmptyWarn: '鍵語には少なくとも1文字の A–Z 英字を入力してください。',
      reciprocalNote: '対合暗号：暗号化と復号はまったく同じ演算です。',
      atbashMirrorNote: '鏡像置換：A↔Z, B↔Y, C↔X ... M↔N（自己逆変換）。',
      affineALabel: '乗数 a（26 と互いに素）',
      affineBLabel: '加算 b (0–25)',
      affineCoprimeOk: (inv) => `有効 · gcd(a, 26) = 1 · 逆元 a⁻¹ = ${inv}`,
      affineCoprimeErr: (g) => `無効 · gcd(a, 26) = ${g}（復号には 1 が必須）`,
      railsLabel: 'レール段数 (2–12)',
      foreignKeep: '非英字を保持',
      foreignStrip: '非英字を除去',
      foreignModeLabel: '非英字の扱い',
      previewEyebrow: 'ステップ可視化',
      previewMappingTitle: '平文 / 鍵ストリーム / 暗号文 の対応表',
      previewRailTitle: 'レールフェンス ジグザグ行列',
      rowIndex: '#',
      rowInput: '入力',
      rowKey: '鍵/規則',
      rowOutput: '出力',
      railRowLabel: (n) => `段${n}`,
      truncatedNote: (shown, total) => `先頭 ${shown} 文字を表示中（全 ${total} 文字）`,
      emptyPreview: 'テキストを入力するとステップごとの変換トレースが表示されます。',
      presets: {
        vigenere: 'ヴィジュネル定番',
        railfence: 'レールフェンス波形',
        affine: 'アフィン暗号 (5x+8)',
        atbash: 'アトバシュ鏡像',
      },
    },
    nato: {
      dirEncode: 'テキスト → NATO',
      dirDecode: 'NATO → テキスト',
      icaoDigitsLabel: 'ICAO 航空数字発音 (Fower / Fife / Ait / Niner)',
      markCaseLabel: '大文字の前に "Capital" を付与',
      readAloud: '音声読み上げ',
      stopSpeech: '停止',
      speechRate: '読み上げ速度',
      speechUnsupported: 'このブラウザでは Web Speech API が利用できません。',
      speakingNow: '読み上げ中…',
      tilesEyebrow: '電話読み上げ支援グリッド',
      tilesTitle: '文字別フォネティック＆紛らわしい文字識別タイル',
      tilesHint: 'タイルをクリックすると1文字だけ発音します。0/O や 1/I/l を明確に区別できます。',
      tokensStat: '音標トークン数',
      ambiguousStat: '紛らわしい文字',
      unknownTokensNote: (count) => `未認識トークン ${count} 件をスキップ／保持しました。`,
      badges: {
        digitZero: '数字 0 ≠ 英字 O',
        letterO: '英字 O ≠ 数字 0',
        digitOne: '数字 1 ≠ I/l',
        upperI: '大文字 I ≠ 1/l',
        lowerL: '小文字 l ≠ 1/I',
        digitFive: '数字 5 ≠ S',
        letterS: '英字 S ≠ 5',
        digitTwo: '数字 2 ≠ Z',
        letterZ: '英字 Z ≠ 2',
        digitEight: '数字 8 ≠ B',
        letterB: '英字 B ≠ 8',
        upper: '大文字',
        lower: '小文字',
        digit: '数字',
        symbol: '記号',
        space: '空白',
      },
      refEyebrow: 'ICAO 標準リファレンス',
      refTitle: 'NATO 26語・数字・モールス符号 対照表',
      showRef: '対照表を表示',
      hideRef: '対照表を隠す',
      copyRef: '表をコピー',
      printRef: '印刷する',
      colChar: '文字',
      colWord: 'ICAO 単語',
      colPronunciation: '発音ガイド',
      colMorse: 'モールス',
      presets: {
        serial: 'シリアル番号 A0O1-Il9Z',
        wifi: 'Wi-Fi パスワード',
        booking: '予約番号',
        decode: 'NATO 語から復号',
      },
    },
    braille: {
      dirEncode: 'テキスト → 点字',
      dirDecode: '点字 → テキスト',
      useBlankLabel: '空白に点字スペース (⠀) を使用',
      cellsStat: '点字セル数',
      dotDensityStat: '凸点密度',
      builderEyebrow: '対話型6点マトリクス',
      builderTitle: '6点点字セルビルダー',
      builderHint: '点1〜6をクリックして任意の点字を組み立て、入力欄へ追加できます。',
      activeDots: '選択中の点',
      noneDots: 'なし（空白）',
      meaningLabel: 'Grade-1 の意味',
      meaningUnknown: 'カスタム／未割り当てパターン',
      meaningBlank: 'スペース／空白セル',
      meaningCap: '大文字前置符（次の英字を大文字化）',
      meaningNum: '数符（以降の英字 a–j を数字扱い）',
      meaningLetterSign: '外字／英字復帰符（数符解除）',
      appendCell: '入力に追加',
      resetDots: '点クリア',
      inspectorEyebrow: 'セル別ドット解析',
      inspectorTitle: '6点点字セルインスペクター',
      inspectorHint: '各セルをクリックすると上部のビルダーに点パターンを読み込みます。',
      truncatedCells: (shown, total) => `先頭 ${shown} セルを表示中（全 ${total} セル）`,
      presets: {
        greeting: '点字グリーティング',
        alphanum: '英字＆数字サンプル',
        decode: '点字からの復号',
      },
    },
  },
}

/* ============================================================================
   TAB 1: CAESAR, ROT5/13/18/47 & CHI-SQUARED CRACKER ENGINE
   ============================================================================ */

const ENGLISH_FREQ_PERCENT: readonly number[] = [
  8.167, // A
  1.492, // B
  2.782, // C
  4.253, // D
  12.702, // E
  2.228, // F
  2.015, // G
  6.094, // H
  6.966, // I
  0.153, // J
  0.772, // K
  4.025, // L
  2.406, // M
  6.749, // N
  7.507, // O
  1.929, // P
  0.095, // Q
  5.987, // R
  6.327, // S
  9.056, // T
  2.758, // U
  0.978, // V
  2.36, // W
  0.15, // X
  1.974, // Y
  0.074, // Z
]

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'

function caesarTransform(text: string, shift: number, mode: CipherDirection): string {
  const effectiveShift = (((mode === 'encode' ? shift : -shift) % 26) + 26) % 26
  let out = ''
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i)
    if (code >= 65 && code <= 90) {
      out += String.fromCharCode(65 + ((code - 65 + effectiveShift) % 26))
    } else if (code >= 97 && code <= 122) {
      out += String.fromCharCode(97 + ((code - 97 + effectiveShift) % 26))
    } else {
      out += text[i]
    }
  }
  return out
}

function rot5Transform(text: string): string {
  let out = ''
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i)
    if (code >= 48 && code <= 57) {
      out += String.fromCharCode(48 + ((code - 48 + 5) % 10))
    } else {
      out += text[i]
    }
  }
  return out
}

function rot18Transform(text: string): string {
  return rot5Transform(caesarTransform(text, 13, 'encode'))
}

function rot47Transform(text: string): string {
  let out = ''
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i)
    if (code >= 33 && code <= 126) {
      out += String.fromCharCode(33 + ((code - 33 + 47) % 94))
    } else {
      out += text[i]
    }
  }
  return out
}

function computeLetterFrequencies(text: string): { counts: number[]; total: number; percents: number[] } {
  const counts = new Array<number>(26).fill(0)
  let total = 0
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i)
    if (code >= 65 && code <= 90) {
      counts[code - 65] += 1
      total += 1
    } else if (code >= 97 && code <= 122) {
      counts[code - 97] += 1
      total += 1
    }
  }
  const percents = counts.map((c) => (total > 0 ? (c / total) * 100 : 0))
  return { counts, total, percents }
}

interface CrackerCandidate {
  shift: number
  chiSq: number
  decoded: string
  preview: string
}

interface CrackerAnalysis {
  totalLetters: number
  candidates: CrackerCandidate[]
  best: CrackerCandidate | null
  confidence: 'high' | 'medium' | 'low'
}

function crackCaesarChiSquared(input: string): CrackerAnalysis {
  const rawFreq = computeLetterFrequencies(input)
  if (rawFreq.total === 0) {
    return { totalLetters: 0, candidates: [], best: null, confidence: 'low' }
  }

  const candidates: CrackerCandidate[] = []
  for (let shift = 0; shift < 26; shift++) {
    let chiSq = 0
    for (let i = 0; i < 26; i++) {
      // Decoding with -shift maps ciphertext letter (i + shift) % 26 to plaintext letter i
      const observed = rawFreq.counts[(i + shift) % 26]
      const expected = rawFreq.total * (ENGLISH_FREQ_PERCENT[i] / 100)
      const diff = observed - expected
      chiSq += (diff * diff) / expected
    }
    const decoded = caesarTransform(input, shift, 'decode')
    const compact = decoded.replace(/\s+/g, ' ').trim()
    const preview = compact.length > 84 ? `${compact.slice(0, 84)}…` : compact
    candidates.push({ shift, chiSq, decoded, preview })
  }

  const ranked = [...candidates].sort((a, b) => a.chiSq - b.chiSq)
  const best = ranked[0] ?? null
  const second = ranked[1] ?? null

  let confidence: 'high' | 'medium' | 'low' = 'low'
  if (best && second) {
    const gap = second.chiSq > 0 ? (second.chiSq - best.chiSq) / second.chiSq : 0
    const normalizedChi = best.chiSq / rawFreq.total
    if (rawFreq.total >= 20 && normalizedChi < 1.35 && gap >= 0.35) {
      confidence = 'high'
    } else if (rawFreq.total >= 8 && gap >= 0.16) {
      confidence = 'medium'
    }
  }

  return {
    totalLetters: rawFreq.total,
    candidates: ranked,
    best,
    confidence,
  }
}

function computeIndexOfCoincidence(text: string): number {
  const { counts, total } = computeLetterFrequencies(text)
  if (total < 2) return 0
  let num = 0
  for (let i = 0; i < 26; i++) {
    num += counts[i] * (counts[i] - 1)
  }
  return num / (total * (total - 1))
}

function computeShannonEntropy(text: string): number {
  if (!text.length) return 0
  const map = new Map<string, number>()
  let total = 0
  for (const ch of text) {
    map.set(ch, (map.get(ch) ?? 0) + 1)
    total += 1
  }
  let entropy = 0
  for (const count of map.values()) {
    const p = count / total
    entropy -= p * Math.log2(p)
  }
  return entropy
}

const CAESAR_SECRET_PLAIN =
  'Classical ciphers laid the foundations of modern cryptography. Every Caesar shift leaves a statistical fingerprint in English letter frequency.'
const CAESAR_SECRET_CIPHER = caesarTransform(CAESAR_SECRET_PLAIN, 7, 'encode')
const ROT13_SAMPLE = caesarTransform(
  'Hello PaneTool! ROT13 is a famous self-inverse Caesar shift used to hide spoilers and puzzle hints.',
  13,
  'encode',
)
const ROT47_SAMPLE = rot47Transform('PaneTool Studio #2026 — ASCII [33..126] codec!')

/* ============================================================================
   TAB 2: VIGENÈRE, BEAUFORT, ATBASH, AFFINE & RAIL FENCE ENGINE
   ============================================================================ */

const AFFINE_VALID_A = [1, 3, 5, 7, 9, 11, 15, 17, 19, 21, 23, 25] as const

function gcd(a: number, b: number): number {
  if (!Number.isFinite(a) || !Number.isFinite(b)) return 0
  let x = Math.abs(Math.trunc(a))
  let y = Math.abs(Math.trunc(b))
  while (y !== 0) {
    const t = y
    y = x % y
    x = t
  }
  return x
}

function modInverse26(a: number): number | null {
  if (!Number.isFinite(a)) return null
  const norm = ((Math.trunc(a) % 26) + 26) % 26
  for (let inv = 1; inv < 26; inv++) {
    if ((norm * inv) % 26 === 1) return inv
  }
  return null
}

function sanitizeKeyAZ(key: string): string {
  return key.toUpperCase().replace(/[^A-Z]/g, '')
}

interface MappingStep {
  index: number
  inputChar: string
  outputChar: string
  keyLabel: string
  transformed: boolean
}

interface RailCell {
  col: number
  row: number
  char: string
}

interface ClassicalResult {
  output: string
  steps: MappingStep[]
  railMatrix: { rails: number; cols: number; cells: RailCell[] } | null
  error: string | null
}

function runClassicalCipher(params: {
  cipher: ClassicalCipherId
  mode: CipherDirection
  input: string
  key: string
  affineA: number
  affineB: number
  rails: number
  foreignMode: ForeignCharMode
}): ClassicalResult {
  const { cipher, mode, foreignMode } = params
  const source =
    foreignMode === 'strip'
      ? params.input.replace(/[^A-Za-z]/g, '')
      : params.input

  if (cipher === 'railfence') {
    const rails = Math.max(2, Math.min(12, Math.floor(params.rails || 3)))
    const chars = Array.from(source)
    const len = chars.length
    if (len === 0) {
      return { output: '', steps: [], railMatrix: { rails, cols: 0, cells: [] }, error: null }
    }
    if (len <= 1 || rails >= len) {
      const cells: RailCell[] = chars.map((char, col) => ({
        col,
        row: Math.min(col, rails - 1),
        char,
      }))
      return { output: source, steps: [], railMatrix: { rails, cols: len, cells }, error: null }
    }

    const pattern: number[] = []
    let row = 0
    let dir = 1
    for (let i = 0; i < len; i++) {
      pattern.push(row)
      if (row === 0) dir = 1
      else if (row === rails - 1) dir = -1
      row += dir
    }

    if (mode === 'encode') {
      const railStrings: string[] = Array.from({ length: rails }, () => '')
      const cells: RailCell[] = []
      for (let i = 0; i < len; i++) {
        const ch = chars[i]
        const r = pattern[i]
        railStrings[r] += ch
        cells.push({ col: i, row: r, char: ch })
      }
      return {
        output: railStrings.join(''),
        steps: [],
        railMatrix: { rails, cols: len, cells },
        error: null,
      }
    } else {
      const counts = new Array<number>(rails).fill(0)
      for (const r of pattern) counts[r] += 1

      const railSlices: string[][] = []
      let cursor = 0
      for (let r = 0; r < rails; r++) {
        railSlices.push(chars.slice(cursor, cursor + counts[r]))
        cursor += counts[r]
      }

      const pointers = new Array<number>(rails).fill(0)
      let decoded = ''
      const cells: RailCell[] = []
      for (let i = 0; i < len; i++) {
        const r = pattern[i]
        const ch = railSlices[r][pointers[r]] ?? ''
        pointers[r] += 1
        decoded += ch
        cells.push({ col: i, row: r, char: ch })
      }
      return {
        output: decoded,
        steps: [],
        railMatrix: { rails, cols: len, cells },
        error: null,
      }
    }
  }

  // Substitution / Polyalphabetic ciphers
  const cleanKey = sanitizeKeyAZ(params.key)
  if ((cipher === 'vigenere' || cipher === 'beaufort') && cleanKey.length === 0) {
    return { output: '', steps: [], railMatrix: null, error: 'empty-key' }
  }

  const invA = cipher === 'affine' ? modInverse26(params.affineA) : 1
  if (cipher === 'affine' && invA === null) {
    return { output: '', steps: [], railMatrix: null, error: 'invalid-affine' }
  }

  const normA = ((Math.trunc(params.affineA) % 26) + 26) % 26
  const normB = ((Math.trunc(params.affineB) % 26) + 26) % 26

  let out = ''
  const steps: MappingStep[] = []
  let keyIdx = 0

  for (let i = 0; i < source.length; i++) {
    const ch = source[i]
    const code = ch.charCodeAt(0)
    const isUpper = code >= 65 && code <= 90
    const isLower = code >= 97 && code <= 122

    if (!isUpper && !isLower) {
      out += ch
      steps.push({
        index: i + 1,
        inputChar: ch === ' ' ? '␣' : ch,
        outputChar: ch === ' ' ? '␣' : ch,
        keyLabel: '·',
        transformed: false,
      })
      continue
    }

    const base = isUpper ? 65 : 97
    const x = code - base
    let y = x
    let keyLabel = ''

    if (cipher === 'vigenere') {
      const kChar = cleanKey[keyIdx % cleanKey.length]
      const k = kChar.charCodeAt(0) - 65
      y = mode === 'encode' ? (x + k) % 26 : (x - k + 26) % 26
      keyLabel = `${kChar}(${mode === 'encode' ? '+' : '-'}${k})`
      keyIdx += 1
    } else if (cipher === 'beaufort') {
      const kChar = cleanKey[keyIdx % cleanKey.length]
      const k = kChar.charCodeAt(0) - 65
      y = (k - x + 26) % 26
      keyLabel = `${kChar}(${k}-x)`
      keyIdx += 1
    } else if (cipher === 'atbash') {
      y = 25 - x
      keyLabel = '25-x'
    } else if (cipher === 'affine') {
      if (mode === 'encode') {
        y = (normA * x + normB) % 26
        keyLabel = `${normA}x+${normB}`
      } else {
        y = ((invA ?? 1) * (x - normB + 26)) % 26
        keyLabel = `${invA}(y-${normB})`
      }
    }

    const outChar = String.fromCharCode(base + y)
    out += outChar
    steps.push({
      index: i + 1,
      inputChar: ch,
      outputChar: outChar,
      keyLabel,
      transformed: true,
    })
  }

  return { output: out, steps, railMatrix: null, error: null }
}

/* ============================================================================
   TAB 3: ICAO NATO PHONETIC ALPHABET ENGINE
   ============================================================================ */

interface IcaoEntry {
  char: string
  word: string
  pronunciation: string
  morse: string
}

const ICAO_LETTERS: readonly IcaoEntry[] = [
  { char: 'A', word: 'Alfa', pronunciation: 'AL-FAH', morse: '.-' },
  { char: 'B', word: 'Bravo', pronunciation: 'BRAH-VOH', morse: '-...' },
  { char: 'C', word: 'Charlie', pronunciation: 'CHAR-LEE', morse: '-.-.' },
  { char: 'D', word: 'Delta', pronunciation: 'DELL-TAH', morse: '-..' },
  { char: 'E', word: 'Echo', pronunciation: 'ECK-OH', morse: '.' },
  { char: 'F', word: 'Foxtrot', pronunciation: 'FOKS-TROT', morse: '..-.' },
  { char: 'G', word: 'Golf', pronunciation: 'GOLF', morse: '--.' },
  { char: 'H', word: 'Hotel', pronunciation: 'HOH-TEL', morse: '....' },
  { char: 'I', word: 'India', pronunciation: 'IN-DEE-AH', morse: '..' },
  { char: 'J', word: 'Juliett', pronunciation: 'JEW-LEE-ETT', morse: '.---' },
  { char: 'K', word: 'Kilo', pronunciation: 'KEY-LOH', morse: '-.-' },
  { char: 'L', word: 'Lima', pronunciation: 'LEE-MAH', morse: '.-..' },
  { char: 'M', word: 'Mike', pronunciation: 'MIKE', morse: '--' },
  { char: 'N', word: 'November', pronunciation: 'NO-VEM-BER', morse: '-.' },
  { char: 'O', word: 'Oscar', pronunciation: 'OSS-CAH', morse: '---' },
  { char: 'P', word: 'Papa', pronunciation: 'PAH-PAH', morse: '.--.' },
  { char: 'Q', word: 'Quebec', pronunciation: 'KEH-BECK', morse: '--.-' },
  { char: 'R', word: 'Romeo', pronunciation: 'ROW-ME-OH', morse: '.-.' },
  { char: 'S', word: 'Sierra', pronunciation: 'SEE-AIR-RAH', morse: '...' },
  { char: 'T', word: 'Tango', pronunciation: 'TANG-GO', morse: '-' },
  { char: 'U', word: 'Uniform', pronunciation: 'YOU-NEE-FORM', morse: '..-' },
  { char: 'V', word: 'Victor', pronunciation: 'VIK-TAH', morse: '...-' },
  { char: 'W', word: 'Whiskey', pronunciation: 'WISS-KEY', morse: '.--' },
  { char: 'X', word: 'X-ray', pronunciation: 'ECKS-RAY', morse: '-..-' },
  { char: 'Y', word: 'Yankee', pronunciation: 'YANG-KEY', morse: '-.--' },
  { char: 'Z', word: 'Zulu', pronunciation: 'ZOO-LOO', morse: '--..' },
]

const ICAO_DIGITS: readonly IcaoEntry[] = [
  { char: '0', word: 'Zero', pronunciation: 'ZEE-RO', morse: '-----' },
  { char: '1', word: 'One', pronunciation: 'WUN', morse: '.----' },
  { char: '2', word: 'Two', pronunciation: 'TOO', morse: '..---' },
  { char: '3', word: 'Three', pronunciation: 'TREE', morse: '...--' },
  { char: '4', word: 'Fower', pronunciation: 'FOW-ER', morse: '....-' },
  { char: '5', word: 'Fife', pronunciation: 'FIFE', morse: '.....' },
  { char: '6', word: 'Six', pronunciation: 'SIX', morse: '-....' },
  { char: '7', word: 'Seven', pronunciation: 'SEV-EN', morse: '--...' },
  { char: '8', word: 'Ait', pronunciation: 'AIT', morse: '---..' },
  { char: '9', word: 'Niner', pronunciation: 'NIN-ER', morse: '----.' },
]

const STANDARD_DIGITS: Record<string, string> = {
  '0': 'Zero',
  '1': 'One',
  '2': 'Two',
  '3': 'Three',
  '4': 'Four',
  '5': 'Five',
  '6': 'Six',
  '7': 'Seven',
  '8': 'Eight',
  '9': 'Nine',
}

const NATO_PUNCTUATION: Record<string, string> = {
  '-': 'Dash',
  _: 'Underscore',
  '.': 'Stop',
  ',': 'Comma',
  '/': 'Slash',
  '\\': 'Backslash',
  ':': 'Colon',
  ';': 'Semicolon',
  '@': 'At',
  '#': 'Hash',
  $: 'Dollar',
  '%': 'Percent',
  '&': 'Ampersand',
  '*': 'Asterisk',
  '+': 'Plus',
  '=': 'Equals',
  '?': 'Question',
  '!': 'Exclamation',
  '(': 'Open-Paren',
  ')': 'Close-Paren',
  '[': 'Open-Bracket',
  ']': 'Close-Bracket',
  "'": 'Apostrophe',
  '"': 'Quote',
}

const LETTER_TO_ICAO: Record<string, string> = Object.fromEntries(
  ICAO_LETTERS.map((e) => [e.char, e.word]),
)

const DIGIT_TO_ICAO: Record<string, string> = Object.fromEntries(
  ICAO_DIGITS.map((e) => [e.char, e.word]),
)

const NATO_DECODE_MAP: Record<string, string> = {
  alfa: 'A',
  alpha: 'A',
  bravo: 'B',
  charlie: 'C',
  delta: 'D',
  echo: 'E',
  foxtrot: 'F',
  golf: 'G',
  hotel: 'H',
  india: 'I',
  juliett: 'J',
  juliet: 'J',
  kilo: 'K',
  lima: 'L',
  mike: 'M',
  november: 'N',
  oscar: 'O',
  papa: 'P',
  quebec: 'Q',
  romeo: 'R',
  sierra: 'S',
  tango: 'T',
  uniform: 'U',
  victor: 'V',
  whiskey: 'W',
  'x-ray': 'X',
  xray: 'X',
  yankee: 'Y',
  zulu: 'Z',
  zero: '0',
  one: '1',
  wun: '1',
  two: '2',
  three: '3',
  tree: '3',
  four: '4',
  fower: '4',
  five: '5',
  fife: '5',
  six: '6',
  seven: '7',
  eight: '8',
  ait: '8',
  nine: '9',
  niner: '9',
  dash: '-',
  hyphen: '-',
  minus: '-',
  underscore: '_',
  stop: '.',
  period: '.',
  dot: '.',
  decimal: '.',
  comma: ',',
  slash: '/',
  backslash: '\\',
  colon: ':',
  semicolon: ';',
  at: '@',
  hash: '#',
  pound: '#',
  dollar: '$',
  percent: '%',
  ampersand: '&',
  asterisk: '*',
  star: '*',
  plus: '+',
  equals: '=',
  question: '?',
  exclamation: '!',
  'open-paren': '(',
  'close-paren': ')',
  'open-bracket': '[',
  'close-bracket': ']',
  apostrophe: "'",
  quote: '"',
  space: ' ',
  '(space)': ' ',
  '/': ' ',
  '|': ' ',
}

type AmbiguityKind =
  | 'digitZero'
  | 'letterO'
  | 'digitOne'
  | 'upperI'
  | 'lowerL'
  | 'digitFive'
  | 'letterS'
  | 'digitTwo'
  | 'letterZ'
  | 'digitEight'
  | 'letterB'
  | null

interface NatoTile {
  index: number
  char: string
  word: string
  spoken: string
  kind: 'upper' | 'lower' | 'digit' | 'symbol' | 'space'
  ambiguity: AmbiguityKind
}

function getAmbiguityKind(ch: string): AmbiguityKind {
  if (ch === '0') return 'digitZero'
  if (ch === 'O' || ch === 'o') return 'letterO'
  if (ch === '1') return 'digitOne'
  if (ch === 'I') return 'upperI'
  if (ch === 'l') return 'lowerL'
  if (ch === '5') return 'digitFive'
  if (ch === 'S' || ch === 's') return 'letterS'
  if (ch === '2') return 'digitTwo'
  if (ch === 'Z' || ch === 'z') return 'letterZ'
  if (ch === '8') return 'digitEight'
  if (ch === 'B') return 'letterB'
  return null
}

function encodeTextToNato(
  text: string,
  useIcaoDigits: boolean,
  markCase: boolean,
): { output: string; tiles: NatoTile[]; ambiguousCount: number } {
  const tiles: NatoTile[] = []
  const outputTokens: string[] = []
  let ambiguousCount = 0

  for (const ch of text) {
    if (ch === '\n' || ch === '\r') {
      continue
    }
    if (ch === ' ' || ch === '\t') {
      tiles.push({
        index: tiles.length,
        char: '␣',
        word: '(Space)',
        spoken: 'space',
        kind: 'space',
        ambiguity: null,
      })
      outputTokens.push('/')
      continue
    }

    const code = ch.codePointAt(0) ?? 0
    const isUpper = code >= 65 && code <= 90
    const isLower = code >= 97 && code <= 122
    const isDigit = code >= 48 && code <= 57
    const ambiguity = getAmbiguityKind(ch)
    if (ambiguity) ambiguousCount += 1

    if (isUpper || isLower) {
      const baseWord = LETTER_TO_ICAO[ch.toUpperCase()] ?? ch
      const formatted = markCase && isUpper ? `Capital ${baseWord}` : baseWord
      outputTokens.push(formatted)
      tiles.push({
        index: tiles.length,
        char: ch,
        word: baseWord,
        spoken: isUpper ? `Capital ${baseWord}` : baseWord,
        kind: isUpper ? 'upper' : 'lower',
        ambiguity,
      })
    } else if (isDigit) {
      const word = useIcaoDigits ? DIGIT_TO_ICAO[ch] : STANDARD_DIGITS[ch]
      outputTokens.push(word)
      tiles.push({
        index: tiles.length,
        char: ch,
        word,
        spoken: `Digit ${word}`,
        kind: 'digit',
        ambiguity,
      })
    } else {
      const punct = NATO_PUNCTUATION[ch]
      const word = punct ?? ch
      outputTokens.push(word)
      tiles.push({
        index: tiles.length,
        char: ch,
        word,
        spoken: punct ? punct.replace(/-/g, ' ') : ch,
        kind: 'symbol',
        ambiguity: null,
      })
    }
  }

  return {
    output: outputTokens.join(' '),
    tiles,
    ambiguousCount,
  }
}

function decodeNatoToText(input: string): {
  output: string
  tokenCount: number
  unknownCount: number
} {
  const rawTokens = input
    .trim()
    .split(/[\s,]+/)
    .filter(Boolean)

  const hasUpperMarker = rawTokens.some((tok) => {
    const l = tok.toLowerCase()
    return l === 'capital' || l === 'uppercase' || l === 'upper'
  })
  const hasLowerMarker = rawTokens.some((tok) => {
    const l = tok.toLowerCase()
    return l === 'lowercase' || l === 'lower'
  })
  const defaultLower = hasUpperMarker && !hasLowerMarker

  let output = ''
  let unknownCount = 0
  let tokenCount = 0
  let nextCase: 'upper' | 'lower' | null = null

  for (const raw of rawTokens) {
    const lower = raw.toLowerCase()
    if (lower === 'capital' || lower === 'uppercase' || lower === 'upper') {
      nextCase = 'upper'
      continue
    }
    if (lower === 'lowercase' || lower === 'lower') {
      nextCase = 'lower'
      continue
    }

    const mapped = Object.prototype.hasOwnProperty.call(NATO_DECODE_MAP, lower)
      ? NATO_DECODE_MAP[lower]
      : undefined
    if (mapped !== undefined) {
      tokenCount += 1
      if (/^[A-Z]$/.test(mapped) && (nextCase === 'lower' || (nextCase === null && defaultLower))) {
        output += mapped.toLowerCase()
      } else {
        output += mapped
      }
      nextCase = null
    } else if (Array.from(raw).length === 1) {
      tokenCount += 1
      output += raw
      nextCase = null
    } else {
      unknownCount += 1
      nextCase = null
    }
  }

  return { output, tokenCount, unknownCount }
}

function buildNatoReferenceMarkdown(): string {
  const lines = [
    '| Char | ICAO Word | Pronunciation | Morse |',
    '|------|-----------|---------------|-------|',
    ...ICAO_LETTERS.map((e) => `| ${e.char} | ${e.word} | ${e.pronunciation} | \`${e.morse}\` |`),
    ...ICAO_DIGITS.map((e) => `| ${e.char} | ${e.word} | ${e.pronunciation} | \`${e.morse}\` |`),
  ]
  return lines.join('\n')
}

/* ============================================================================
   TAB 4: GRADE-1 UNICODE BRAILLE (⠀–⠿) ENGINE
   ============================================================================ */

// Bitmask helper: dot 1 = 0x01, dot 2 = 0x02, dot 3 = 0x04, dot 4 = 0x08, dot 5 = 0x10, dot 6 = 0x20
function dotsToMask(dots: readonly number[]): number {
  let mask = 0
  for (const d of dots) {
    if (d >= 1 && d <= 6) mask |= 1 << (d - 1)
  }
  return mask
}

function maskToDots(mask: number): number[] {
  const dots: number[] = []
  for (let d = 1; d <= 6; d++) {
    if ((mask & (1 << (d - 1))) !== 0) dots.push(d)
  }
  return dots
}

function maskToBrailleChar(mask: number): string {
  return String.fromCharCode(0x2800 + (mask & 0x3f))
}

function brailleCharToMask(ch: string): number | null {
  const code = ch.charCodeAt(0)
  if (code >= 0x2800 && code <= 0x28ff) {
    return code - 0x2800
  }
  return null
}

const BRAILLE_CAP_MASK = dotsToMask([6]) // ⠠
const BRAILLE_NUM_MASK = dotsToMask([3, 4, 5, 6]) // ⠼
const BRAILLE_LETTER_MASK = dotsToMask([5, 6]) // ⠰

const BRAILLE_LETTER_MASKS: Record<string, number> = {
  a: dotsToMask([1]),
  b: dotsToMask([1, 2]),
  c: dotsToMask([1, 4]),
  d: dotsToMask([1, 4, 5]),
  e: dotsToMask([1, 5]),
  f: dotsToMask([1, 2, 4]),
  g: dotsToMask([1, 2, 4, 5]),
  h: dotsToMask([1, 2, 5]),
  i: dotsToMask([2, 4]),
  j: dotsToMask([2, 4, 5]),
  k: dotsToMask([1, 3]),
  l: dotsToMask([1, 2, 3]),
  m: dotsToMask([1, 3, 4]),
  n: dotsToMask([1, 3, 4, 5]),
  o: dotsToMask([1, 3, 5]),
  p: dotsToMask([1, 2, 3, 4]),
  q: dotsToMask([1, 2, 3, 4, 5]),
  r: dotsToMask([1, 2, 3, 5]),
  s: dotsToMask([2, 3, 4]),
  t: dotsToMask([2, 3, 4, 5]),
  u: dotsToMask([1, 3, 6]),
  v: dotsToMask([1, 2, 3, 6]),
  w: dotsToMask([2, 4, 5, 6]),
  x: dotsToMask([1, 3, 4, 6]),
  y: dotsToMask([1, 3, 4, 5, 6]),
  z: dotsToMask([1, 3, 5, 6]),
}

const BRAILLE_DIGIT_TO_LETTER: Record<string, string> = {
  '1': 'a',
  '2': 'b',
  '3': 'c',
  '4': 'd',
  '5': 'e',
  '6': 'f',
  '7': 'g',
  '8': 'h',
  '9': 'i',
  '0': 'j',
}

const BRAILLE_LETTER_TO_DIGIT: Record<string, string> = Object.fromEntries(
  Object.entries(BRAILLE_DIGIT_TO_LETTER).map(([d, l]) => [l, d]),
)

const BRAILLE_PUNCT_MASKS: Record<string, number> = {
  '.': dotsToMask([2, 5, 6]), // ⠲
  ',': dotsToMask([2]), // ⠂
  '?': dotsToMask([2, 3, 6]), // ⠦
  '!': dotsToMask([2, 3, 5]), // ⠖
  ';': dotsToMask([2, 3]), // ⠆
  ':': dotsToMask([2, 5]), // ⠒
  '-': dotsToMask([3, 6]), // ⠤
  "'": dotsToMask([3]), // ⠄
  '/': dotsToMask([3, 4]), // ⠌
  '(': dotsToMask([2, 3, 5, 6]), // ⠶
  ')': dotsToMask([2, 3, 5, 6]), // ⠶
  '"': dotsToMask([3, 5, 6]), // ⠴
}

const MASK_TO_LETTER: Record<number, string> = Object.fromEntries(
  Object.entries(BRAILLE_LETTER_MASKS).map(([ch, m]) => [m, ch]),
)

const MASK_TO_PUNCT: Record<number, string> = {
  [dotsToMask([2, 5, 6])]: '.',
  [dotsToMask([2])]: ',',
  [dotsToMask([2, 3, 6])]: '?',
  [dotsToMask([2, 3, 5])]: '!',
  [dotsToMask([2, 3])]: ';',
  [dotsToMask([2, 5])]: ':',
  [dotsToMask([3, 6])]: '-',
  [dotsToMask([3])]: "'",
  [dotsToMask([3, 4])]: '/',
  [dotsToMask([2, 3, 5, 6])]: '()',
  [dotsToMask([3, 5, 6])]: '"',
}

interface BrailleCellInfo {
  index: number
  brailleChar: string
  mask: number
  dots: number[]
  meaning: string
  role: 'letter' | 'digit' | 'indicator' | 'punct' | 'space' | 'other'
}

function encodeTextToBraille(
  text: string,
  useBrailleBlank: boolean,
): { output: string; cells: BrailleCellInfo[] } {
  let out = ''
  const cells: BrailleCellInfo[] = []
  let inNumberMode = false

  const pushCell = (mask: number, meaning: string, role: BrailleCellInfo['role']) => {
    const ch = maskToBrailleChar(mask)
    out += ch
    cells.push({
      index: cells.length,
      brailleChar: ch,
      mask,
      dots: maskToDots(mask),
      meaning,
      role,
    })
  }

  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (ch === '\n') {
      out += '\n'
      inNumberMode = false
      continue
    }
    if (ch === ' ') {
      inNumberMode = false
      if (useBrailleBlank) {
        pushCell(0, '␣', 'space')
      } else {
        out += ' '
        cells.push({
          index: cells.length,
          brailleChar: '⠀',
          mask: 0,
          dots: [],
          meaning: '␣',
          role: 'space',
        })
      }
      continue
    }

    const code = ch.charCodeAt(0)
    const isUpper = code >= 65 && code <= 90
    const isLower = code >= 97 && code <= 122
    const isDigit = code >= 48 && code <= 57

    if (isDigit) {
      if (!inNumberMode) {
        pushCell(BRAILLE_NUM_MASK, '#', 'indicator')
        inNumberMode = true
      }
      const letterKey = BRAILLE_DIGIT_TO_LETTER[ch]
      const mask = BRAILLE_LETTER_MASKS[letterKey]
      pushCell(mask, ch, 'digit')
      continue
    }

    if (isUpper || isLower) {
      const lower = ch.toLowerCase()
      if (inNumberMode) {
        if (lower >= 'a' && lower <= 'j' && !isUpper) {
          pushCell(BRAILLE_LETTER_MASK, 'abc', 'indicator')
        }
        inNumberMode = false
      }
      if (isUpper) {
        pushCell(BRAILLE_CAP_MASK, 'CAP', 'indicator')
      }
      pushCell(BRAILLE_LETTER_MASKS[lower], ch, 'letter')
      continue
    }

    if (ch !== '.' && ch !== ',') {
      inNumberMode = false
    }
    const punctMask = BRAILLE_PUNCT_MASKS[ch]
    if (punctMask !== undefined) {
      pushCell(punctMask, ch, 'punct')
    } else {
      out += ch
    }
  }

  return { output: out, cells }
}

function decodeBrailleToText(input: string): { output: string; cells: BrailleCellInfo[] } {
  let out = ''
  const cells: BrailleCellInfo[] = []
  let nextCap = false
  let wordCaps = false
  let inNumberMode = false
  let parenOpen = true

  for (let i = 0; i < input.length; i++) {
    const ch = input[i]
    if (ch === '\n') {
      out += '\n'
      nextCap = false
      wordCaps = false
      inNumberMode = false
      continue
    }
    if (ch === ' ') {
      out += ' '
      nextCap = false
      wordCaps = false
      inNumberMode = false
      cells.push({
        index: cells.length,
        brailleChar: '⠀',
        mask: 0,
        dots: [],
        meaning: '␣',
        role: 'space',
      })
      continue
    }

    const mask = brailleCharToMask(ch)
    if (mask === null) {
      out += ch
      nextCap = false
      wordCaps = false
      inNumberMode = false
      continue
    }

    const mask6 = mask & 0x3f

    if (mask6 === 0) {
      out += ' '
      nextCap = false
      wordCaps = false
      inNumberMode = false
      cells.push({
        index: cells.length,
        brailleChar: ch,
        mask: 0,
        dots: [],
        meaning: '␣',
        role: 'space',
      })
      continue
    }

    if (mask6 === BRAILLE_CAP_MASK) {
      if (nextCap) {
        wordCaps = true
        nextCap = false
      } else {
        nextCap = true
      }
      inNumberMode = false
      cells.push({
        index: cells.length,
        brailleChar: ch,
        mask: mask6,
        dots: maskToDots(mask6),
        meaning: wordCaps ? 'CAPS' : 'CAP',
        role: 'indicator',
      })
      continue
    }

    if (mask6 === BRAILLE_NUM_MASK) {
      inNumberMode = true
      nextCap = false
      wordCaps = false
      cells.push({
        index: cells.length,
        brailleChar: ch,
        mask: mask6,
        dots: maskToDots(mask6),
        meaning: '#',
        role: 'indicator',
      })
      continue
    }

    if (mask6 === BRAILLE_LETTER_MASK) {
      inNumberMode = false
      cells.push({
        index: cells.length,
        brailleChar: ch,
        mask: mask6,
        dots: maskToDots(mask6),
        meaning: 'abc',
        role: 'indicator',
      })
      continue
    }

    const letter = MASK_TO_LETTER[mask6]
    if (letter) {
      if (inNumberMode && BRAILLE_LETTER_TO_DIGIT[letter]) {
        const digit = BRAILLE_LETTER_TO_DIGIT[letter]
        out += digit
        cells.push({
          index: cells.length,
          brailleChar: ch,
          mask: mask6,
          dots: maskToDots(mask6),
          meaning: digit,
          role: 'digit',
        })
      } else {
        inNumberMode = false
        const resolved = nextCap || wordCaps ? letter.toUpperCase() : letter
        nextCap = false
        out += resolved
        cells.push({
          index: cells.length,
          brailleChar: ch,
          mask: mask6,
          dots: maskToDots(mask6),
          meaning: resolved,
          role: 'letter',
        })
      }
      continue
    }

    const punct = MASK_TO_PUNCT[mask6]
    if (punct) {
      if (punct !== '.' && punct !== ',') {
        inNumberMode = false
      }
      nextCap = false
      wordCaps = false
      const resolvedPunct = punct === '()' ? (parenOpen ? '(' : ')') : punct
      if (punct === '()') parenOpen = !parenOpen
      out += resolvedPunct
      cells.push({
        index: cells.length,
        brailleChar: ch,
        mask: mask6,
        dots: maskToDots(mask6),
        meaning: resolvedPunct,
        role: 'punct',
      })
      continue
    }

    out += ch
    cells.push({
      index: cells.length,
      brailleChar: ch,
      mask: mask6,
      dots: maskToDots(mask6),
      meaning: '?',
      role: 'other',
    })
  }

  return { output: out, cells }
}

const BRAILLE_DECODE_SAMPLE = encodeTextToBraille('Hello World 2026!', true).output

/* ============================================================================
   HELPER: DOWNLOAD TEXT FILE (CLIENT-ONLY EVENT HANDLER)
   ============================================================================ */

function downloadTextFile(filename: string, content: string) {
  if (typeof window === 'undefined' || !content) return
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' })
  const url = window.URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  window.URL.revokeObjectURL(url)
}

/* ============================================================================
   SMALL VISUAL SUB-COMPONENTS
   ============================================================================ */

function MiniBrailleDots({ mask, size = 'sm' }: { mask: number; size?: 'sm' | 'md' }) {
  const dotSize = size === 'sm' ? 'h-2 w-2' : 'h-3 w-3'
  const gap = size === 'sm' ? 'gap-1' : 'gap-1.5'
  // Grid order visually: left column [1, 2, 3], right column [4, 5, 6] -> rows: (1,4), (2,5), (3,6)
  const order = [1, 4, 2, 5, 3, 6]
  return (
    <div className={cn('grid grid-cols-2', gap)} aria-hidden="true">
      {order.map((dotNum) => {
        const active = (mask & (1 << (dotNum - 1))) !== 0
        return (
          <span
            key={dotNum}
            className={cn(
              'rounded-full border transition-colors',
              dotSize,
              active
                ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)]'
                : 'border-[var(--pt-border-subtle)] bg-transparent opacity-45',
            )}
          />
        )
      })}
    </div>
  )
}

/* ============================================================================
   MAIN COMPONENT
   ============================================================================ */

const SAMPLE_CLASSIC_INPUT = 'ATTACK AT DAWN WITH PANETOOL'
const SAMPLE_NATO_INPUT = 'A0O1-Il9Z'
const SAMPLE_BRAILLE_INPUT = 'Hello PaneTool 2026!'

export function ClassicalCipherPhoneticCodecTool() {
  const t = useLocalizedCopy(COPY)
  const [activeTab, setActiveTab] = useState<WorkbenchTab>('caesar')

  // Tab 1: Caesar & ROT
  const [caesarInput, setCaesarInput] = useState<string>('')
  const [caesarMode, setCaesarMode] = useState<CipherDirection>('decode')
  const [caesarVariant, setCaesarVariant] = useState<CaesarVariant>('caesar')
  const [caesarShift, setCaesarShift] = useState<number>(7)
  const [crackerSort, setCrackerSort] = useState<CrackerSort>('rank')

  // Tab 2: Classical Ciphers
  const [classicInput, setClassicInput] = useState<string>('')
  const [classicCipher, setClassicCipher] = useState<ClassicalCipherId>('vigenere')
  const [classicMode, setClassicMode] = useState<CipherDirection>('encode')
  const [classicKey, setClassicKey] = useState<string>('LEMON')
  const [affineA, setAffineA] = useState<number>(5)
  const [affineB, setAffineB] = useState<number>(8)
  const [railCount, setRailCount] = useState<number>(3)
  const [foreignMode, setForeignMode] = useState<ForeignCharMode>('keep')

  // Tab 3: NATO Phonetic
  const [natoInput, setNatoInput] = useState<string>('')
  const [natoDirection, setNatoDirection] = useState<CipherDirection>('encode')
  const [natoIcaoDigits, setNatoIcaoDigits] = useState<boolean>(true)
  const [natoMarkCase, setNatoMarkCase] = useState<boolean>(false)
  const [speechSupported, setSpeechSupported] = useState<boolean>(false)
  const [speechRate, setSpeechRate] = useState<number>(0.9)
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false)
  const [activeSpeechTile, setActiveSpeechTile] = useState<number | null>(null)
  const [showNatoRef, setShowNatoRef] = useState<boolean>(false)
  const speechSessionRef = useRef<number>(0)

  // Tab 4: Unicode Braille
  const [brailleInput, setBrailleInput] = useState<string>('')
  const [brailleDirection, setBrailleDirection] = useState<CipherDirection>('encode')
  const [brailleUseBlank, setBrailleUseBlank] = useState<boolean>(true)
  const [builderMask, setBuilderMask] = useState<number>(dotsToMask([1, 2, 4])) // f = ⠋

  // SSR-safe feature detection for Web Speech API
  useEffect(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      setSpeechSupported(true)
    }
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel()
        } catch {
          // ignore
        }
      }
    }
  }, [])

  const stopSpeech = useCallback(() => {
    speechSessionRef.current += 1
    setIsSpeaking(false)
    setActiveSpeechTile(null)
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel()
      } catch {
        // ignore
      }
    }
  }, [])

  // Stop speech when switching away from NATO tab
  useEffect(() => {
    if (activeTab !== 'nato' && isSpeaking) {
      stopSpeech()
    }
  }, [activeTab, isSpeaking, stopSpeech])

  /* --------------------------------------------------------------------------
     TAB 1 COMPUTATIONS
     -------------------------------------------------------------------------- */

  const caesarOutput = useMemo(() => {
    if (!caesarInput) return ''
    if (caesarVariant === 'rot5') return rot5Transform(caesarInput)
    if (caesarVariant === 'rot18') return rot18Transform(caesarInput)
    if (caesarVariant === 'rot47') return rot47Transform(caesarInput)
    return caesarTransform(caesarInput, caesarShift, caesarMode)
  }, [caesarInput, caesarMode, caesarShift, caesarVariant])

  const crackerAnalysis = useMemo(() => crackCaesarChiSquared(caesarInput), [caesarInput])

  const caesarDisplayedFreq = useMemo(
    () => computeLetterFrequencies(caesarOutput || caesarInput),
    [caesarOutput, caesarInput],
  )

  const crackerRows = useMemo(() => {
    if (crackerSort === 'shift') {
      return [...crackerAnalysis.candidates].sort((a, b) => a.shift - b.shift)
    }
    return crackerAnalysis.candidates
  }, [crackerAnalysis.candidates, crackerSort])

  /* --------------------------------------------------------------------------
     TAB 2 COMPUTATIONS
     -------------------------------------------------------------------------- */

  const affineGcd = useMemo(() => gcd(affineA, 26), [affineA])
  const affineInv = useMemo(() => modInverse26(affineA), [affineA])
  const sanitizedClassicKey = useMemo(() => sanitizeKeyAZ(classicKey), [classicKey])

  const classicalResult = useMemo(
    () =>
      runClassicalCipher({
        cipher: classicCipher,
        mode: classicMode,
        input: classicInput,
        key: classicKey,
        affineA,
        affineB,
        rails: railCount,
        foreignMode,
      }),
    [classicCipher, classicMode, classicInput, classicKey, affineA, affineB, railCount, foreignMode],
  )

  /* --------------------------------------------------------------------------
     TAB 3 COMPUTATIONS
     -------------------------------------------------------------------------- */

  const natoEncoded = useMemo(
    () => encodeTextToNato(natoInput, natoIcaoDigits, natoMarkCase),
    [natoInput, natoIcaoDigits, natoMarkCase],
  )

  const natoDecoded = useMemo(() => decodeNatoToText(natoInput), [natoInput])

  const natoOutput = natoDirection === 'encode' ? natoEncoded.output : natoDecoded.output

  // Tiles always reflect the underlying plaintext (input when encoding, decoded output when decoding)
  const natoDisplayTiles = useMemo(() => {
    if (natoDirection === 'encode') return natoEncoded
    return encodeTextToNato(natoDecoded.output, natoIcaoDigits, natoMarkCase)
  }, [natoDirection, natoEncoded, natoDecoded.output, natoIcaoDigits, natoMarkCase])

  const natoRefMarkdown = useMemo(() => buildNatoReferenceMarkdown(), [])

  const speakSingleTile = useCallback(
    (tile: NatoTile) => {
      if (!speechSupported || typeof window === 'undefined' || !('speechSynthesis' in window)) return
      stopSpeech()
      const session = ++speechSessionRef.current
      const utter = new window.SpeechSynthesisUtterance(tile.spoken)
      utter.lang = 'en-US'
      utter.rate = speechRate
      setIsSpeaking(true)
      setActiveSpeechTile(tile.index)
      utter.onend = () => {
        if (speechSessionRef.current === session) {
          setIsSpeaking(false)
          setActiveSpeechTile(null)
        }
      }
      utter.onerror = () => {
        if (speechSessionRef.current === session) {
          setIsSpeaking(false)
          setActiveSpeechTile(null)
        }
      }
      window.speechSynthesis.speak(utter)
    },
    [speechSupported, speechRate, stopSpeech],
  )

  const speakAllTiles = useCallback(() => {
    if (!speechSupported || typeof window === 'undefined' || !('speechSynthesis' in window)) return
    const tiles = natoDisplayTiles.tiles.filter((tile) => tile.kind !== 'space')
    if (tiles.length === 0) return

    stopSpeech()
    const session = ++speechSessionRef.current
    setIsSpeaking(true)

    const speakStep = (idx: number) => {
      if (speechSessionRef.current !== session || idx >= tiles.length) {
        if (speechSessionRef.current === session) {
          setIsSpeaking(false)
          setActiveSpeechTile(null)
        }
        return
      }
      const tile = tiles[idx]
      setActiveSpeechTile(tile.index)
      const utter = new window.SpeechSynthesisUtterance(tile.spoken)
      utter.lang = 'en-US'
      utter.rate = speechRate
      utter.onend = () => speakStep(idx + 1)
      utter.onerror = () => {
        if (speechSessionRef.current === session) {
          setIsSpeaking(false)
          setActiveSpeechTile(null)
        }
      }
      window.speechSynthesis.speak(utter)
    }

    speakStep(0)
  }, [speechSupported, natoDisplayTiles.tiles, speechRate, stopSpeech])

  /* --------------------------------------------------------------------------
     TAB 4 COMPUTATIONS
     -------------------------------------------------------------------------- */

  const brailleResult = useMemo(() => {
    if (brailleDirection === 'encode') {
      return encodeTextToBraille(brailleInput, brailleUseBlank)
    }
    return decodeBrailleToText(brailleInput)
  }, [brailleInput, brailleDirection, brailleUseBlank])

  const brailleDotDensity = useMemo(() => {
    const cells = brailleResult.cells
    if (cells.length === 0) return 0
    const totalRaised = cells.reduce((acc, c) => acc + c.dots.length, 0)
    return Math.round((totalRaised / (cells.length * 6)) * 100)
  }, [brailleResult.cells])

  const builderMeaning = useMemo(() => {
    if (builderMask === 0) return t.braille.meaningBlank
    if (builderMask === BRAILLE_CAP_MASK) return t.braille.meaningCap
    if (builderMask === BRAILLE_NUM_MASK) return t.braille.meaningNum
    if (builderMask === BRAILLE_LETTER_MASK) return t.braille.meaningLetterSign
    const letter = MASK_TO_LETTER[builderMask]
    if (letter) {
      const digit = BRAILLE_LETTER_TO_DIGIT[letter]
      return digit ? `${letter} / ${letter.toUpperCase()}  (# → ${digit})` : `${letter} / ${letter.toUpperCase()}`
    }
    const punct = MASK_TO_PUNCT[builderMask]
    if (punct) return punct
    return t.braille.meaningUnknown
  }, [builderMask, t.braille])

  /* --------------------------------------------------------------------------
     ACTIVE TAB AGGREGATED METRICS & ACTIONS
     -------------------------------------------------------------------------- */

  const activeInput =
    activeTab === 'caesar'
      ? caesarInput
      : activeTab === 'classical'
        ? classicInput
        : activeTab === 'nato'
          ? natoInput
          : brailleInput

  const activeOutput =
    activeTab === 'caesar'
      ? caesarOutput
      : activeTab === 'classical'
        ? classicalResult.output
        : activeTab === 'nato'
          ? natoOutput
          : brailleResult.output

  const activeIC = useMemo(
    () => computeIndexOfCoincidence(activeOutput || activeInput),
    [activeOutput, activeInput],
  )
  const activeEntropy = useMemo(
    () => computeShannonEntropy(activeOutput || activeInput),
    [activeOutput, activeInput],
  )

  const handleSwap = () => {
    if (!activeOutput) return
    if (activeTab === 'caesar') {
      setCaesarInput(caesarOutput)
      if (caesarVariant === 'caesar') {
        setCaesarMode((m) => (m === 'encode' ? 'decode' : 'encode'))
      }
    } else if (activeTab === 'classical') {
      setClassicInput(classicalResult.output)
      if (classicCipher !== 'beaufort' && classicCipher !== 'atbash') {
        setClassicMode((m) => (m === 'encode' ? 'decode' : 'encode'))
      }
    } else if (activeTab === 'nato') {
      stopSpeech()
      setNatoInput(natoOutput)
      setNatoDirection((d) => (d === 'encode' ? 'decode' : 'encode'))
    } else {
      setBrailleInput(brailleResult.output)
      setBrailleDirection((d) => (d === 'encode' ? 'decode' : 'encode'))
    }
  }

  const handleClear = () => {
    if (activeTab === 'caesar') setCaesarInput('')
    else if (activeTab === 'classical') setClassicInput('')
    else if (activeTab === 'nato') {
      stopSpeech()
      setNatoInput('')
    } else setBrailleInput('')
  }

  const handleDownload = () => {
    if (!activeOutput) return
    downloadTextFile(`panetool-${activeTab}-output.txt`, activeOutput)
  }

  const activeModeBadgeText = useMemo(() => {
    if (activeTab === 'caesar') {
      if (caesarVariant === 'caesar') {
        return `${caesarMode === 'encode' ? '+' : '-'}${caesarShift}`
      }
      return caesarVariant.toUpperCase()
    }
    if (activeTab === 'classical') {
      const name = t.classical.cipherNames[classicCipher]
      if (classicCipher === 'vigenere' || classicCipher === 'beaufort') {
        return `${name} · ${sanitizedClassicKey || '—'}`
      }
      if (classicCipher === 'affine') return `${name} (${affineA}, ${affineB})`
      if (classicCipher === 'railfence') return `${name} · ${railCount}`
      return name
    }
    if (activeTab === 'nato') {
      return natoDirection === 'encode' ? t.nato.dirEncode : t.nato.dirDecode
    }
    return brailleDirection === 'encode' ? t.braille.dirEncode : t.braille.dirDecode
  }, [
    activeTab,
    caesarMode,
    caesarShift,
    caesarVariant,
    classicCipher,
    sanitizedClassicKey,
    affineA,
    affineB,
    railCount,
    natoDirection,
    brailleDirection,
    t,
  ])

  /* --------------------------------------------------------------------------
     RENDER HELPERS
     -------------------------------------------------------------------------- */

  const renderAmbiguityBadge = (ambiguity: AmbiguityKind) => {
    if (!ambiguity) return null
    const highAlert =
      ambiguity === 'digitZero' ||
      ambiguity === 'letterO' ||
      ambiguity === 'digitOne' ||
      ambiguity === 'upperI' ||
      ambiguity === 'lowerL'
    return (
      <ToolBadge
        tone={highAlert ? 'accent' : 'accent2'}
        className="text-[0.75rem] tracking-normal"
      >
        {t.nato.badges[ambiguity]}
      </ToolBadge>
    )
  }

  const tabMeta: Array<{ id: WorkbenchTab; icon: typeof KeyRound }> = [
    { id: 'caesar', icon: KeyRound },
    { id: 'classical', icon: Layers },
    { id: 'nato', icon: Radio },
    { id: 'braille', icon: Grip },
  ]

  return (
    <div className="flex flex-col gap-4">
      {/* =====================================================================
          MODE NAVIGATION BAR
         ===================================================================== */}
      <ToolPanel className="!p-2.5 sm:!p-3">
        <div
          role="tablist"
          aria-label="Cipher & Phonetic Workbench Modes"
          className="grid grid-cols-2 gap-2 lg:grid-cols-4"
        >
          {tabMeta.map(({ id, icon: Icon }) => {
            const active = activeTab === id
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(id)}
                className={cn(
                  'flex cursor-pointer flex-col items-start gap-1 border px-3 py-2.5 text-left transition-colors',
                  active
                    ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                    : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface-elevated)] text-[var(--pt-ink)] hover:border-[var(--pt-border)] hover:bg-[var(--pt-surface-alt)]',
                )}
                style={{ borderRadius: 'var(--pt-radius-btn)' }}
              >
                <div className="flex items-center gap-1.5 text-xs font-bold tracking-wide">
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{t.tabs[id].label}</span>
                </div>
                <span
                  className={cn(
                    'line-clamp-1 text-xs leading-snug',
                    active ? 'opacity-90' : 'text-[var(--pt-ink-muted)]',
                  )}
                >
                  {t.tabs[id].desc}
                </span>
              </button>
            )
          })}
        </div>
      </ToolPanel>

      {/* =====================================================================
          STATS BAR
         ===================================================================== */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile
          label={t.common.inputLen}
          value={activeInput.length}
          sub={t.common.chars}
        />
        <StatTile
          label={t.common.outputLen}
          value={activeOutput.length}
          sub={t.common.chars}
        />
        <StatTile label={t.common.modeLabel} value={activeModeBadgeText} />
        {activeTab === 'caesar' || activeTab === 'classical' ? (
          <StatTile
            label={t.common.icLabel}
            value={activeIC.toFixed(4)}
            sub={t.common.icSub(activeEntropy.toFixed(2))}
          />
        ) : activeTab === 'nato' ? (
          <StatTile
            label={t.nato.tokensStat}
            value={
              natoDirection === 'encode'
                ? natoEncoded.tiles.filter((x) => x.kind !== 'space').length
                : natoDecoded.tokenCount
            }
            sub={`${t.nato.ambiguousStat}: ${natoDisplayTiles.ambiguousCount}`}
          />
        ) : (
          <StatTile
            label={t.braille.cellsStat}
            value={brailleResult.cells.length}
            sub={`${t.braille.dotDensityStat}: ${brailleDotDensity}%`}
          />
        )}
      </div>

      {/* =====================================================================
          MAIN CONTROLS + INPUT / OUTPUT PANEL
         ===================================================================== */}
      <ToolPanel
        eyebrow={t.tabs[activeTab].short}
        title={t.tabs[activeTab].label}
        actions={
          <div className="flex flex-wrap items-center gap-1.5">
            <ToolButton variant="secondary" size="sm" onClick={handleSwap} disabled={!activeOutput}>
              <ArrowLeftRight className="h-3.5 w-3.5" />
              <span>{t.common.swap}</span>
            </ToolButton>
            <CopyButton value={activeOutput} />
            <ToolButton
              variant="ghost"
              size="sm"
              onClick={handleDownload}
              disabled={!activeOutput}
            >
              <Download className="h-3.5 w-3.5" />
              <span>{t.common.download}</span>
            </ToolButton>
            <ToolButton variant="ghost" size="sm" onClick={handleClear} disabled={!activeInput}>
              <Trash2 className="h-3.5 w-3.5" />
              <span>{t.common.clear}</span>
            </ToolButton>
          </div>
        }
      >
        {/* Presets Row */}
        <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-[var(--pt-border-subtle)] pb-3">
          <span className="pt-label inline-flex items-center gap-1">
            <Sparkles className="h-3 w-3 text-[var(--pt-accent)]" />
            {t.common.presets}:
          </span>
          {activeTab === 'caesar' && (
            <>
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => {
                  setCaesarVariant('caesar')
                  setCaesarMode('decode')
                  setCaesarShift(7)
                  setCaesarInput(CAESAR_SECRET_CIPHER)
                }}
              >
                {t.caesar.presets.secret}
              </ToolButton>
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => {
                  setCaesarVariant('caesar')
                  setCaesarMode('decode')
                  setCaesarShift(13)
                  setCaesarInput(ROT13_SAMPLE)
                }}
              >
                {t.caesar.presets.rot13}
              </ToolButton>
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => {
                  setCaesarVariant('rot47')
                  setCaesarInput(ROT47_SAMPLE)
                }}
              >
                {t.caesar.presets.rot47}
              </ToolButton>
            </>
          )}

          {activeTab === 'classical' && (
            <>
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => {
                  setClassicCipher('vigenere')
                  setClassicMode('encode')
                  setClassicKey('LEMON')
                  setForeignMode('keep')
                  setClassicInput('ATTACK AT DAWN WITH PANETOOL')
                }}
              >
                {t.classical.presets.vigenere}
              </ToolButton>
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => {
                  setClassicCipher('railfence')
                  setClassicMode('encode')
                  setRailCount(3)
                  setForeignMode('keep')
                  setClassicInput('WE ARE DISCOVERED RUN AT ONCE')
                }}
              >
                {t.classical.presets.railfence}
              </ToolButton>
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => {
                  setClassicCipher('affine')
                  setClassicMode('encode')
                  setAffineA(5)
                  setAffineB(8)
                  setForeignMode('keep')
                  setClassicInput('AFFINE CIPHER MATH 2026')
                }}
              >
                {t.classical.presets.affine}
              </ToolButton>
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => {
                  setClassicCipher('atbash')
                  setClassicMode('encode')
                  setForeignMode('keep')
                  setClassicInput('THE QUICK BROWN FOX JUMPS OVER THE LAZY DOG')
                }}
              >
                {t.classical.presets.atbash}
              </ToolButton>
            </>
          )}

          {activeTab === 'nato' && (
            <>
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => {
                  stopSpeech()
                  setNatoDirection('encode')
                  setNatoInput('A0O1-Il9Z')
                }}
              >
                {t.nato.presets.serial}
              </ToolButton>
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => {
                  stopSpeech()
                  setNatoDirection('encode')
                  setNatoInput('S5B8-z2Q0!')
                }}
              >
                {t.nato.presets.wifi}
              </ToolButton>
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => {
                  stopSpeech()
                  setNatoDirection('encode')
                  setNatoInput('PNR-7K4X9')
                }}
              >
                {t.nato.presets.booking}
              </ToolButton>
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => {
                  stopSpeech()
                  setNatoDirection('decode')
                  setNatoInput('Alfa Zero Oscar One Dash India Lowercase Lima Niner Zulu')
                }}
              >
                {t.nato.presets.decode}
              </ToolButton>
            </>
          )}

          {activeTab === 'braille' && (
            <>
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => {
                  setBrailleDirection('encode')
                  setBrailleInput('Hello PaneTool 2026!')
                }}
              >
                {t.braille.presets.greeting}
              </ToolButton>
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => {
                  setBrailleDirection('encode')
                  setBrailleInput('ABC xyz 0123456789')
                }}
              >
                {t.braille.presets.alphanum}
              </ToolButton>
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => {
                  setBrailleDirection('decode')
                  setBrailleInput(BRAILLE_DECODE_SAMPLE)
                }}
              >
                {t.braille.presets.decode}
              </ToolButton>
            </>
          )}
        </div>

        {/* Mode-Specific Parameter Controls */}
        {activeTab === 'caesar' && (
          <div className="mb-4 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              {/* Encode / Decode toggle */}
              <div className="flex flex-wrap items-center gap-1.5">
                <ToolButton
                  variant={caesarMode === 'encode' ? 'primary' : 'ghost'}
                  size="sm"
                  onClick={() => setCaesarMode('encode')}
                  disabled={caesarVariant !== 'caesar'}
                >
                  {t.common.encode}
                </ToolButton>
                <ToolButton
                  variant={caesarMode === 'decode' ? 'primary' : 'ghost'}
                  size="sm"
                  onClick={() => setCaesarMode('decode')}
                  disabled={caesarVariant !== 'caesar'}
                >
                  {t.common.decode}
                </ToolButton>
              </div>

              {/* Quick ROT buttons */}
              <div className="flex flex-wrap items-center gap-1.5">
                <ToolButton
                  variant={caesarVariant === 'caesar' && caesarShift === 13 ? 'primary' : 'secondary'}
                  size="sm"
                  onClick={() => {
                    setCaesarVariant('caesar')
                    setCaesarShift(13)
                  }}
                >
                  ROT13
                </ToolButton>
                <ToolButton
                  variant={caesarVariant === 'rot5' ? 'primary' : 'secondary'}
                  size="sm"
                  onClick={() => setCaesarVariant('rot5')}
                >
                  ROT5 (0–9)
                </ToolButton>
                <ToolButton
                  variant={caesarVariant === 'rot18' ? 'primary' : 'secondary'}
                  size="sm"
                  onClick={() => setCaesarVariant('rot18')}
                >
                  ROT18
                </ToolButton>
                <ToolButton
                  variant={caesarVariant === 'rot47' ? 'primary' : 'secondary'}
                  size="sm"
                  onClick={() => setCaesarVariant('rot47')}
                >
                  ROT47 (ASCII)
                </ToolButton>
              </div>
            </div>

            {/* Interactive Shift Slider */}
            <div
              className="flex flex-wrap items-center gap-3 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-elevated)] px-3 py-2.5"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              <span className="pt-label whitespace-nowrap">{t.caesar.shiftLabel}</span>
              <ToolButton
                variant="ghost"
                size="sm"
                className="!px-2 !py-1"
                onClick={() => {
                  setCaesarVariant('caesar')
                  setCaesarShift((s) => (s + 25) % 26)
                }}
                aria-label="Decrease shift"
              >
                −1
              </ToolButton>
              <input
                type="range"
                min={0}
                max={25}
                value={caesarShift}
                onChange={(e) => {
                  setCaesarVariant('caesar')
                  setCaesarShift(Number(e.target.value))
                }}
                className="min-w-[140px] flex-1 accent-[var(--pt-accent)]"
                aria-label={t.caesar.shiftLabel}
              />
              <ToolButton
                variant="ghost"
                size="sm"
                className="!px-2 !py-1"
                onClick={() => {
                  setCaesarVariant('caesar')
                  setCaesarShift((s) => (s + 1) % 26)
                }}
                aria-label="Increase shift"
              >
                +1
              </ToolButton>
              <ToolBadge tone={caesarVariant === 'caesar' ? 'accent' : 'neutral'}>
                {caesarVariant === 'caesar'
                  ? `${caesarMode === 'encode' ? '+' : '−'}${caesarShift} (A→${ALPHABET[(((caesarMode === 'encode' ? caesarShift : -caesarShift) % 26) + 26) % 26]})`
                  : caesarVariant.toUpperCase()}
              </ToolBadge>
              {caesarVariant !== 'caesar' && (
                <span className="text-xs text-[var(--pt-ink-muted)]">
                  {t.caesar.selfInverseNote}
                </span>
              )}
            </div>
          </div>
        )}

        {activeTab === 'classical' && (
          <div className="mb-4 flex flex-col gap-3">
            {/* Cipher selector pills */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {(['vigenere', 'beaufort', 'atbash', 'affine', 'railfence'] as ClassicalCipherId[]).map(
                  (cid) => (
                    <ToolButton
                      key={cid}
                      variant={classicCipher === cid ? 'primary' : 'secondary'}
                      size="sm"
                      onClick={() => setClassicCipher(cid)}
                    >
                      {t.classical.cipherNames[cid]}
                    </ToolButton>
                  ),
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <ToolButton
                  variant={classicMode === 'encode' ? 'primary' : 'ghost'}
                  size="sm"
                  onClick={() => setClassicMode('encode')}
                  disabled={classicCipher === 'beaufort' || classicCipher === 'atbash'}
                >
                  {t.common.encode}
                </ToolButton>
                <ToolButton
                  variant={classicMode === 'decode' ? 'primary' : 'ghost'}
                  size="sm"
                  onClick={() => setClassicMode('decode')}
                  disabled={classicCipher === 'beaufort' || classicCipher === 'atbash'}
                >
                  {t.common.decode}
                </ToolButton>
              </div>
            </div>

            {/* Cipher parameters box */}
            <div
              className="grid gap-3 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-elevated)] p-3 md:grid-cols-2"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              {(classicCipher === 'vigenere' || classicCipher === 'beaufort') && (
                <ToolField
                  label={t.classical.keywordLabel}
                  hint={t.classical.keywordHint}
                  actions={
                    sanitizedClassicKey ? (
                      <ToolBadge tone="accent2">{sanitizedClassicKey}</ToolBadge>
                    ) : (
                      <ToolBadge tone="danger">!</ToolBadge>
                    )
                  }
                >
                  <ToolInput
                    value={classicKey}
                    onChange={(e) => setClassicKey(e.target.value)}
                    placeholder="LEMON"
                    className="pt-mono uppercase"
                  />
                  {!sanitizedClassicKey && (
                    <p className="text-xs text-[var(--pt-danger)]">
                      {t.classical.keywordEmptyWarn}
                    </p>
                  )}
                  {classicCipher === 'beaufort' && (
                    <p className="text-xs text-[var(--pt-ink-muted)]">
                      {t.classical.reciprocalNote}
                    </p>
                  )}
                </ToolField>
              )}

              {classicCipher === 'atbash' && (
                <div className="flex flex-col justify-center gap-1">
                  <span className="pt-label">Atbash Mirror</span>
                  <p className="pt-mono text-xs text-[var(--pt-ink)]">
                    {t.classical.atbashMirrorNote}
                  </p>
                </div>
              )}

              {classicCipher === 'affine' && (
                <div className="flex flex-col gap-2.5 md:col-span-2">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <ToolField label={t.classical.affineALabel}>
                      <div className="flex items-center gap-2">
                        <ToolInput
                          type="number"
                          min={1}
                          max={25}
                          value={affineA}
                          onChange={(e) => {
                            const val = Number(e.target.value)
                            if (Number.isFinite(val)) {
                              setAffineA(Math.max(-999999, Math.min(999999, Math.trunc(val))))
                            }
                          }}
                          className="w-24 pt-mono"
                        />
                        {affineInv !== null ? (
                          <ToolBadge tone="success">
                            {t.classical.affineCoprimeOk(affineInv)}
                          </ToolBadge>
                        ) : (
                          <ToolBadge tone="danger">
                            <AlertTriangle className="h-3 w-3" />
                            {t.classical.affineCoprimeErr(affineGcd)}
                          </ToolBadge>
                        )}
                      </div>
                      <div className="mt-1 flex flex-wrap gap-1">
                        {AFFINE_VALID_A.map((v) => (
                          <button
                            key={v}
                            type="button"
                            onClick={() => setAffineA(v)}
                            className={cn(
                              'cursor-pointer border px-1.5 py-0.5 pt-mono text-xs transition-colors',
                              affineA === v
                                ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                                : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] text-[var(--pt-ink)] hover:border-[var(--pt-border)]',
                            )}
                          >
                            {v}
                          </button>
                        ))}
                      </div>
                    </ToolField>

                    <ToolField
                      label={t.classical.affineBLabel}
                      actions={<ToolBadge tone="accent2">b = {affineB}</ToolBadge>}
                    >
                      <div className="flex items-center gap-3 pt-1">
                        <input
                          type="range"
                          min={0}
                          max={25}
                          value={affineB}
                          onChange={(e) => setAffineB(Number(e.target.value))}
                          className="flex-1 accent-[var(--pt-accent)]"
                        />
                        <ToolInput
                          type="number"
                          min={0}
                          max={25}
                          value={affineB}
                          onChange={(e) =>
                            setAffineB(Math.max(0, Math.min(25, Number(e.target.value) || 0)))
                          }
                          className="w-20 pt-mono"
                        />
                      </div>
                    </ToolField>
                  </div>
                </div>
              )}

              {classicCipher === 'railfence' && (
                <ToolField
                  label={t.classical.railsLabel}
                  actions={<ToolBadge tone="accent">{railCount}</ToolBadge>}
                >
                  <div className="flex items-center gap-3 pt-1">
                    <input
                      type="range"
                      min={2}
                      max={12}
                      value={railCount}
                      onChange={(e) => setRailCount(Number(e.target.value))}
                      className="flex-1 accent-[var(--pt-accent)]"
                    />
                  </div>
                </ToolField>
              )}

              <ToolField label={t.classical.foreignModeLabel}>
                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  <ToolButton
                    variant={foreignMode === 'keep' ? 'primary' : 'ghost'}
                    size="sm"
                    onClick={() => setForeignMode('keep')}
                  >
                    {t.classical.foreignKeep}
                  </ToolButton>
                  <ToolButton
                    variant={foreignMode === 'strip' ? 'primary' : 'ghost'}
                    size="sm"
                    onClick={() => setForeignMode('strip')}
                  >
                    {t.classical.foreignStrip}
                  </ToolButton>
                </div>
              </ToolField>
            </div>
          </div>
        )}

        {activeTab === 'nato' && (
          <div className="mb-4 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <ToolButton
                  variant={natoDirection === 'encode' ? 'primary' : 'ghost'}
                  size="sm"
                  onClick={() => {
                    stopSpeech()
                    setNatoDirection('encode')
                  }}
                >
                  {t.nato.dirEncode}
                </ToolButton>
                <ToolButton
                  variant={natoDirection === 'decode' ? 'primary' : 'ghost'}
                  size="sm"
                  onClick={() => {
                    stopSpeech()
                    setNatoDirection('decode')
                  }}
                >
                  {t.nato.dirDecode}
                </ToolButton>
              </div>

              <div className="flex flex-wrap items-center gap-4">
                {natoDirection === 'encode' && (
                  <>
                    <ToolToggle
                      checked={natoIcaoDigits}
                      onChange={setNatoIcaoDigits}
                      label={t.nato.icaoDigitsLabel}
                    />
                    <ToolToggle
                      checked={natoMarkCase}
                      onChange={setNatoMarkCase}
                      label={t.nato.markCaseLabel}
                    />
                  </>
                )}
              </div>
            </div>

            {/* Speech Synthesis Bar */}
            <div
              className="flex flex-wrap items-center justify-between gap-3 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-elevated)] px-3 py-2"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              <div className="flex flex-wrap items-center gap-2">
                {speechSupported ? (
                  <>
                    {!isSpeaking ? (
                      <ToolButton
                        variant="primary"
                        size="sm"
                        onClick={speakAllTiles}
                        disabled={natoDisplayTiles.tiles.length === 0}
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                        <span>{t.nato.readAloud}</span>
                      </ToolButton>
                    ) : (
                      <ToolButton variant="secondary" size="sm" onClick={stopSpeech}>
                        <Square className="h-3.5 w-3.5" />
                        <span>{t.nato.stopSpeech}</span>
                      </ToolButton>
                    )}
                    {isSpeaking && <ToolBadge tone="accent">{t.nato.speakingNow}</ToolBadge>}
                  </>
                ) : (
                  <span className="text-xs text-[var(--pt-ink-muted)]">
                    {t.nato.speechUnsupported}
                  </span>
                )}
              </div>

              {speechSupported && (
                <div className="flex items-center gap-2">
                  <span className="pt-label">{t.nato.speechRate}</span>
                  <input
                    type="range"
                    min={0.6}
                    max={1.5}
                    step={0.1}
                    value={speechRate}
                    onChange={(e) => setSpeechRate(Number(e.target.value))}
                    className="w-24 accent-[var(--pt-accent)]"
                    aria-label={t.nato.speechRate}
                  />
                  <span className="pt-mono text-xs font-semibold text-[var(--pt-ink)]">
                    {speechRate.toFixed(1)}×
                  </span>
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'braille' && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <ToolButton
                variant={brailleDirection === 'encode' ? 'primary' : 'ghost'}
                size="sm"
                onClick={() => setBrailleDirection('encode')}
              >
                {t.braille.dirEncode}
              </ToolButton>
              <ToolButton
                variant={brailleDirection === 'decode' ? 'primary' : 'ghost'}
                size="sm"
                onClick={() => setBrailleDirection('decode')}
              >
                {t.braille.dirDecode}
              </ToolButton>
            </div>
            {brailleDirection === 'encode' && (
              <ToolToggle
                checked={brailleUseBlank}
                onChange={setBrailleUseBlank}
                label={t.braille.useBlankLabel}
              />
            )}
          </div>
        )}

        {/* Dual Pane Input / Output */}
        <div className="grid gap-4 lg:grid-cols-2">
          <ToolField label={t.common.input}>
            <ToolTextarea
              rows={5}
              value={activeInput}
              onChange={(e) => {
                const v = e.target.value
                if (activeTab === 'caesar') setCaesarInput(v)
                else if (activeTab === 'classical') setClassicInput(v)
                else if (activeTab === 'nato') setNatoInput(v)
                else setBrailleInput(v)
              }}
              className={cn(
                'pt-mono text-sm leading-relaxed',
                activeTab === 'braille' && brailleDirection === 'decode' && 'text-lg tracking-wider',
              )}
              placeholder={
                activeTab === 'caesar'
                  ? CAESAR_SECRET_CIPHER
                  : activeTab === 'classical'
                    ? SAMPLE_CLASSIC_INPUT
                    : activeTab === 'nato'
                      ? SAMPLE_NATO_INPUT
                      : SAMPLE_BRAILLE_INPUT
              }
            />
          </ToolField>

          <ToolField
            label={t.common.output}
            actions={
              activeTab === 'nato' && natoDirection === 'decode' && natoDecoded.unknownCount > 0 ? (
                <ToolBadge tone="neutral">
                  {t.nato.unknownTokensNote(natoDecoded.unknownCount)}
                </ToolBadge>
              ) : undefined
            }
          >
            <CodeOutput
              value={activeOutput}
              placeholder={t.common.noOutput}
              className={cn(
                'min-h-[132px]',
                activeTab === 'braille' && brailleDirection === 'encode'
                  ? '!text-2xl !leading-loose tracking-wider'
                  : 'text-sm',
              )}
            />
          </ToolField>
        </div>
      </ToolPanel>

      {/* =====================================================================
          TAB 1 VISUALS: CHI-SQUARED AUTO-CRACKER + A–Z FREQUENCY CHART
         ===================================================================== */}
      {activeTab === 'caesar' && (
        <ToolPanel
          eyebrow={t.caesar.crackerEyebrow}
          title={t.caesar.crackerTitle}
          actions={
            crackerAnalysis.best && (
              <ToolButton
                variant="primary"
                size="sm"
                onClick={() => {
                  if (!crackerAnalysis.best) return
                  setCaesarVariant('caesar')
                  setCaesarMode('decode')
                  setCaesarShift(crackerAnalysis.best.shift)
                }}
              >
                {t.caesar.applyShift} (+{crackerAnalysis.best.shift})
              </ToolButton>
            )
          }
        >
          <p className="mb-3 text-xs text-[var(--pt-ink-muted)]">{t.caesar.crackerSubtitle}</p>

          {!crackerAnalysis.best ? (
            <div className="border border-dashed border-[var(--pt-border-subtle)] p-4 text-center text-xs text-[var(--pt-ink-muted)]">
              {t.caesar.needLetters}
            </div>
          ) : (
            <div className="flex flex-col gap-5">
              {/* Top Candidate Highlight */}
              <div
                className="flex flex-col gap-2 border border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] p-3.5"
                style={{ borderRadius: 'var(--pt-radius-card)' }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="pt-label">{t.caesar.topMatch}</span>
                    <ToolBadge tone="accent">Shift +{crackerAnalysis.best.shift}</ToolBadge>
                    <ToolBadge
                      tone={
                        crackerAnalysis.confidence === 'high'
                          ? 'success'
                          : crackerAnalysis.confidence === 'medium'
                            ? 'accent2'
                            : 'neutral'
                      }
                    >
                      {t.caesar.confidence[crackerAnalysis.confidence]}
                    </ToolBadge>
                  </div>
                  <span className="pt-mono text-xs font-semibold text-[var(--pt-ink)]">
                    {t.caesar.chiSquared}: {crackerAnalysis.best.chiSq.toFixed(2)}
                  </span>
                </div>
                <p className="pt-mono break-words text-xs leading-relaxed text-[var(--pt-ink)]">
                  {crackerAnalysis.best.preview}
                </p>
              </div>

              {/* A–Z Letter Frequency Bar Chart */}
              <div className="flex flex-col gap-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="pt-label">{t.caesar.freqChartTitle}</span>
                  <div className="flex items-center gap-3 text-xs text-[var(--pt-ink-muted)]">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="inline-block h-2.5 w-2.5 bg-[var(--pt-accent)]" />
                      {t.caesar.freqChartObserved}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="inline-block h-2.5 w-2.5 bg-[var(--pt-accent-2)] opacity-55" />
                      {t.caesar.freqChartEnglish}
                    </span>
                  </div>
                </div>

                <div
                  className="overflow-x-auto border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-elevated)] p-3"
                  style={{ borderRadius: 'var(--pt-radius-input)' }}
                >
                  <div className="flex h-36 min-w-[540px] items-end gap-1">
                    {Array.from(ALPHABET).map((letter, idx) => {
                      const obs = caesarDisplayedFreq.percents[idx] ?? 0
                      const eng = ENGLISH_FREQ_PERCENT[idx]
                      const maxVal = Math.max(
                        14,
                        ...caesarDisplayedFreq.percents,
                      )
                      const obsH = Math.min(100, (obs / maxVal) * 100)
                      const engH = Math.min(100, (eng / maxVal) * 100)
                      return (
                        <div
                          key={letter}
                          className="flex h-full flex-1 flex-col items-center justify-end gap-1"
                          title={`${letter}: ${t.caesar.freqChartObserved} ${obs.toFixed(1)}% · ${t.caesar.freqChartEnglish} ${eng.toFixed(1)}%`}
                        >
                          <div className="flex h-full w-full items-end justify-center gap-[2px]">
                            <div
                              className="w-1/2 bg-[var(--pt-accent)] transition-all"
                              style={{ height: `${obsH}%`, minHeight: obs > 0 ? '2px' : '0px' }}
                            />
                            <div
                              className="w-1/2 bg-[var(--pt-accent-2)] opacity-50 transition-all"
                              style={{ height: `${engH}%`, minHeight: '2px' }}
                            />
                          </div>
                          <span className="pt-mono text-[0.75rem] font-bold text-[var(--pt-ink-muted)]">
                            {letter}
                          </span>
                        </div>
                      )
                    })}
                  </div>
                </div>
              </div>

              {/* 26-Shift Brute Force Table */}
              <div className="flex flex-col gap-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="pt-label">{t.caesar.bruteTableTitle}</span>
                  <div className="flex items-center gap-1.5">
                    <ToolButton
                      variant={crackerSort === 'rank' ? 'primary' : 'ghost'}
                      size="sm"
                      onClick={() => setCrackerSort('rank')}
                    >
                      {t.caesar.sortByRank}
                    </ToolButton>
                    <ToolButton
                      variant={crackerSort === 'shift' ? 'primary' : 'ghost'}
                      size="sm"
                      onClick={() => setCrackerSort('shift')}
                    >
                      {t.caesar.sortByShift}
                    </ToolButton>
                  </div>
                </div>

                <div
                  className="max-h-72 overflow-auto border border-[var(--pt-border-subtle)]"
                  style={{ borderRadius: 'var(--pt-radius-input)' }}
                >
                  <table className="w-full border-collapse text-left text-xs">
                    <thead className="sticky top-0 bg-[var(--pt-surface-alt)] text-[var(--pt-ink)]">
                      <tr>
                        <th className="px-3 py-2 pt-label">{t.caesar.colShift}</th>
                        <th className="px-3 py-2 pt-label">{t.caesar.colChiSq}</th>
                        <th className="px-3 py-2 pt-label">{t.caesar.colPreview}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {crackerRows.map((row) => {
                        const isBest = row.shift === crackerAnalysis.best?.shift
                        const isActive =
                          caesarVariant === 'caesar' &&
                          caesarMode === 'decode' &&
                          caesarShift === row.shift
                        return (
                          <tr
                            key={row.shift}
                            onClick={() => {
                              setCaesarVariant('caesar')
                              setCaesarMode('decode')
                              setCaesarShift(row.shift)
                            }}
                            className={cn(
                              'cursor-pointer border-t border-[var(--pt-border-subtle)] transition-colors hover:bg-[var(--pt-surface-alt)]',
                              isActive
                                ? 'bg-[var(--pt-accent-soft)]'
                                : isBest
                                  ? 'bg-[var(--pt-surface-elevated)]'
                                  : 'bg-[var(--pt-surface)]',
                            )}
                          >
                            <td className="whitespace-nowrap px-3 py-2 pt-mono font-bold text-[var(--pt-ink)]">
                              <span className="inline-flex items-center gap-1.5">
                                +{row.shift}
                                {isBest && (
                                  <ToolBadge tone="accent" className="!py-0 !text-[0.75rem]">
                                    {t.caesar.bestTag}
                                  </ToolBadge>
                                )}
                                {isActive && (
                                  <ToolBadge tone="accent2" className="!py-0 !text-[0.75rem]">
                                    {t.caesar.activeTag}
                                  </ToolBadge>
                                )}
                              </span>
                            </td>
                            <td className="whitespace-nowrap px-3 py-2 pt-mono text-[var(--pt-ink-muted)]">
                              {row.chiSq.toFixed(2)}
                            </td>
                            <td className="px-3 py-2 pt-mono text-[var(--pt-ink)]">
                              {row.preview}
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </ToolPanel>
      )}

      {/* =====================================================================
          TAB 2 VISUALS: STEP-BY-STEP KEYSTREAM MAPPING OR RAIL ZIGZAG MATRIX
         ===================================================================== */}
      {activeTab === 'classical' && (
        <ToolPanel
          eyebrow={t.classical.previewEyebrow}
          title={
            classicCipher === 'railfence'
              ? t.classical.previewRailTitle
              : t.classical.previewMappingTitle
          }
        >
          {classicCipher === 'railfence' ? (
            classicalResult.railMatrix && classicalResult.railMatrix.cols > 0 ? (
              <div className="flex flex-col gap-2">
                {classicalResult.railMatrix.cols > 60 && (
                  <p className="text-xs text-[var(--pt-ink-muted)]">
                    {t.classical.truncatedNote(60, classicalResult.railMatrix.cols)}
                  </p>
                )}
                <div
                  className="overflow-x-auto border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-elevated)] p-3"
                  style={{ borderRadius: 'var(--pt-radius-input)' }}
                >
                  {(() => {
                    const matrix = classicalResult.railMatrix
                    const maxCols = Math.min(matrix.cols, 60)
                    const lookup = new Map<string, string>()
                    for (const cell of matrix.cells) {
                      if (cell.col < maxCols) {
                        lookup.set(`${cell.row}:${cell.col}`, cell.char)
                      }
                    }
                    return (
                      <table className="border-collapse pt-mono text-xs">
                        <tbody>
                          {Array.from({ length: matrix.rails }, (_, r) => (
                            <tr key={r}>
                              <th className="whitespace-nowrap pr-3 text-left text-[0.75rem] font-bold uppercase text-[var(--pt-ink-muted)]">
                                {t.classical.railRowLabel(r + 1)}
                              </th>
                              {Array.from({ length: maxCols }, (_, c) => {
                                const ch = lookup.get(`${r}:${c}`)
                                return (
                                  <td key={c} className="p-0.5 text-center">
                                    {ch !== undefined ? (
                                      <span className="inline-flex h-6 w-6 items-center justify-center border border-[var(--pt-accent)] bg-[var(--pt-accent)] text-xs font-bold text-[var(--pt-accent-ink)]">
                                        {ch === ' ' ? '␣' : ch}
                                      </span>
                                    ) : (
                                      <span className="inline-flex h-6 w-6 items-center justify-center text-[var(--pt-ink-muted)] opacity-35">
                                        ·
                                      </span>
                                    )}
                                  </td>
                                )
                              })}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )
                  })()}
                </div>
              </div>
            ) : (
              <p className="text-xs text-[var(--pt-ink-muted)]">{t.classical.emptyPreview}</p>
            )
          ) : classicalResult.steps.length > 0 ? (
            <div className="flex flex-col gap-2">
              {classicalResult.steps.length > 64 && (
                <p className="text-xs text-[var(--pt-ink-muted)]">
                  {t.classical.truncatedNote(64, classicalResult.steps.length)}
                </p>
              )}
              <div
                className="overflow-x-auto border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-elevated)] p-3"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                <div className="inline-flex gap-1.5">
                  {/* Row headers */}
                  <div className="flex flex-col justify-between gap-1 pr-2 text-right">
                    <span className="h-5 pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                      {t.classical.rowIndex}
                    </span>
                    <span className="h-6 pt-mono text-[0.75rem] font-bold text-[var(--pt-ink-muted)]">
                      {t.classical.rowInput}
                    </span>
                    <span className="h-6 pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                      {t.classical.rowKey}
                    </span>
                    <span className="h-6 pt-mono text-[0.75rem] font-bold text-[var(--pt-accent)]">
                      {t.classical.rowOutput}
                    </span>
                  </div>

                  {classicalResult.steps.slice(0, 64).map((step) => (
                    <div
                      key={step.index}
                      className={cn(
                        'flex min-w-[44px] flex-col items-center gap-1 border px-1.5 py-1 pt-mono text-xs',
                        step.transformed
                          ? 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface)]'
                          : 'border-transparent bg-transparent opacity-60',
                      )}
                    >
                      <span className="text-[0.75rem] text-[var(--pt-ink-muted)]">{step.index}</span>
                      <span className="font-semibold text-[var(--pt-ink)]">{step.inputChar}</span>
                      <span className="text-[0.75rem] text-[var(--pt-ink-muted)]">
                        {step.keyLabel}
                      </span>
                      <span
                        className={cn(
                          'w-full text-center font-bold',
                          step.transformed
                            ? 'bg-[var(--pt-accent-soft)] text-[var(--pt-accent)]'
                            : 'text-[var(--pt-ink-muted)]',
                        )}
                      >
                        {step.outputChar}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <p className="text-xs text-[var(--pt-ink-muted)]">{t.classical.emptyPreview}</p>
          )}
        </ToolPanel>
      )}

      {/* =====================================================================
          TAB 3 VISUALS: PER-CHARACTER PHONETIC TILES + ICAO REFERENCE TABLE
         ===================================================================== */}
      {activeTab === 'nato' && (
        <>
          <ToolPanel
            eyebrow={t.nato.tilesEyebrow}
            title={t.nato.tilesTitle}
            actions={
              <ToolBadge tone="accent2">
                {t.nato.ambiguousStat}: {natoDisplayTiles.ambiguousCount}
              </ToolBadge>
            }
          >
            {speechSupported && (
              <p className="mb-3 text-xs text-[var(--pt-ink-muted)]">{t.nato.tilesHint}</p>
            )}

            {natoDisplayTiles.tiles.length === 0 ? (
              <p className="text-xs text-[var(--pt-ink-muted)]">{t.common.noOutput}</p>
            ) : (
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
                {natoDisplayTiles.tiles.map((tile) => {
                  const isSpoken = activeSpeechTile === tile.index
                  const isSpace = tile.kind === 'space'
                  return (
                    <button
                      key={tile.index}
                      type="button"
                      onClick={() => !isSpace && speakSingleTile(tile)}
                      disabled={isSpace || !speechSupported}
                      className={cn(
                        'flex flex-col items-center justify-between gap-1.5 border p-2.5 text-center transition-all',
                        !isSpace && speechSupported && 'cursor-pointer hover:border-[var(--pt-accent)]',
                        isSpoken
                          ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] ring-2 ring-[var(--pt-accent)]'
                          : isSpace
                            ? 'border-dashed border-[var(--pt-border-subtle)] bg-transparent opacity-65'
                            : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface-elevated)]',
                      )}
                      style={{ borderRadius: 'var(--pt-radius-card)' }}
                    >
                      <span
                        className="pt-mono text-2xl font-bold text-[var(--pt-ink)]"
                        style={{ fontVariantNumeric: 'slashed-zero' }}
                      >
                        {tile.char}
                      </span>
                      <span className="pt-mono text-xs font-bold tracking-wide text-[var(--pt-accent)]">
                        {tile.word}
                      </span>
                      <div className="flex flex-wrap items-center justify-center gap-1">
                        {tile.ambiguity ? (
                          renderAmbiguityBadge(tile.ambiguity)
                        ) : (
                          <span className="pt-mono text-[0.75rem] uppercase text-[var(--pt-ink-muted)]">
                            {t.nato.badges[tile.kind]}
                          </span>
                        )}
                      </div>
                    </button>
                  )
                })}
              </div>
            )}
          </ToolPanel>

          {/* Reference Table Panel */}
          <ToolPanel
            eyebrow={t.nato.refEyebrow}
            title={t.nato.refTitle}
            actions={
              <div className="flex flex-wrap items-center gap-1.5">
                <CopyButton value={natoRefMarkdown} label={t.nato.copyRef} />
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    if (typeof window !== 'undefined') window.print()
                  }}
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>{t.nato.printRef}</span>
                </ToolButton>
                <ToolButton
                  variant="secondary"
                  size="sm"
                  onClick={() => setShowNatoRef((v) => !v)}
                >
                  {showNatoRef ? (
                    <ChevronUp className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )}
                  <span>{showNatoRef ? t.nato.hideRef : t.nato.showRef}</span>
                </ToolButton>
              </div>
            }
          >
            {showNatoRef ? (
              <div className="grid gap-4 md:grid-cols-2">
                {[ICAO_LETTERS.slice(0, 13), ICAO_LETTERS.slice(13)].map((slice, sIdx) => (
                  <div
                    key={sIdx}
                    className="overflow-x-auto border border-[var(--pt-border-subtle)]"
                  >
                    <table className="w-full border-collapse text-left text-xs">
                      <thead className="bg-[var(--pt-surface-alt)]">
                        <tr>
                          <th className="px-2.5 py-1.5 pt-label">{t.nato.colChar}</th>
                          <th className="px-2.5 py-1.5 pt-label">{t.nato.colWord}</th>
                          <th className="px-2.5 py-1.5 pt-label">{t.nato.colPronunciation}</th>
                          <th className="px-2.5 py-1.5 pt-label">{t.nato.colMorse}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {slice.map((entry) => (
                          <tr
                            key={entry.char}
                            className="border-t border-[var(--pt-border-subtle)] bg-[var(--pt-surface)]"
                          >
                            <td className="px-2.5 py-1.5 pt-mono font-bold text-[var(--pt-accent)]">
                              {entry.char}
                            </td>
                            <td className="px-2.5 py-1.5 font-semibold text-[var(--pt-ink)]">
                              {entry.word}
                            </td>
                            <td className="px-2.5 py-1.5 pt-mono text-xs text-[var(--pt-ink-muted)]">
                              {entry.pronunciation}
                            </td>
                            <td className="px-2.5 py-1.5 pt-mono text-[var(--pt-ink)]">
                              {entry.morse}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ))}

                {/* Digits Row */}
                <div className="overflow-x-auto border border-[var(--pt-border-subtle)] md:col-span-2">
                  <div className="grid grid-cols-2 sm:grid-cols-5">
                    {ICAO_DIGITS.map((entry) => (
                      <div
                        key={entry.char}
                        className="flex items-center justify-between border-b border-r border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] px-3 py-2 text-xs"
                      >
                        <div className="flex items-baseline gap-2">
                          <span
                            className="pt-mono font-bold text-[var(--pt-accent)]"
                            style={{ fontVariantNumeric: 'slashed-zero' }}
                          >
                            {entry.char}
                          </span>
                          <span className="font-semibold text-[var(--pt-ink)]">{entry.word}</span>
                        </div>
                        <span className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                          {entry.morse}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {ICAO_LETTERS.map((entry) => (
                  <span
                    key={entry.char}
                    className="inline-flex items-center gap-1 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-elevated)] px-2 py-1 pt-mono text-xs"
                  >
                    <strong className="text-[var(--pt-accent)]">{entry.char}</strong>
                    <span className="text-[var(--pt-ink)]">{entry.word}</span>
                  </span>
                ))}
              </div>
            )}
          </ToolPanel>
        </>
      )}

      {/* =====================================================================
          TAB 4 VISUALS: INTERACTIVE 6-DOT BUILDER + PER-CELL INSPECTOR
         ===================================================================== */}
      {activeTab === 'braille' && (
        <div className="grid gap-4 lg:grid-cols-12">
          {/* Interactive 6-Dot Composer */}
          <ToolPanel
            eyebrow={t.braille.builderEyebrow}
            title={t.braille.builderTitle}
            className="lg:col-span-5"
          >
            <p className="mb-3 text-xs text-[var(--pt-ink-muted)]">{t.braille.builderHint}</p>

            <div className="flex flex-wrap items-center gap-5">
              {/* Clickable 2x3 dot pad: left [1,2,3], right [4,5,6] */}
              <div
                className="grid grid-cols-2 gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] p-4"
                style={{ borderRadius: 'var(--pt-radius-card)' }}
              >
                {[1, 4, 2, 5, 3, 6].map((dotNum) => {
                  const active = (builderMask & (1 << (dotNum - 1))) !== 0
                  return (
                    <button
                      key={dotNum}
                      type="button"
                      aria-pressed={active}
                      aria-label={`Braille Dot ${dotNum}`}
                      onClick={() => setBuilderMask((m) => m ^ (1 << (dotNum - 1)))}
                      className={cn(
                        'flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border-2 pt-mono text-xs font-bold transition-all',
                        active
                          ? 'scale-105 border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                          : 'border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-ink-muted)] hover:border-[var(--pt-accent)]',
                      )}
                    >
                      {dotNum}
                    </button>
                  )
                })}
              </div>

              {/* Live Character Readout */}
              <div className="flex min-w-[160px] flex-1 flex-col gap-2">
                <div className="flex items-baseline gap-3">
                  <span className="text-5xl leading-none text-[var(--pt-ink)]">
                    {maskToBrailleChar(builderMask)}
                  </span>
                  <ToolBadge tone="accent2">
                    U+{(0x2800 + builderMask).toString(16).toUpperCase()}
                  </ToolBadge>
                </div>

                <div className="text-xs">
                  <span className="pt-label">{t.braille.activeDots}: </span>
                  <span className="pt-mono font-semibold text-[var(--pt-ink)]">
                    {maskToDots(builderMask).length > 0
                      ? maskToDots(builderMask).join('-')
                      : t.braille.noneDots}
                  </span>
                </div>

                <div className="text-xs">
                  <span className="pt-label">{t.braille.meaningLabel}: </span>
                  <span className="pt-mono font-semibold text-[var(--pt-accent)]">
                    {builderMeaning}
                  </span>
                </div>

                <div className="mt-1 flex flex-wrap gap-2">
                  <ToolButton
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      const ch = maskToBrailleChar(builderMask)
                      if (brailleDirection === 'encode') {
                        // Switch to decode mode with current Braille output + appended cell
                        setBrailleDirection('decode')
                        setBrailleInput(brailleResult.output + ch)
                      } else {
                        setBrailleInput((prev) => prev + ch)
                      }
                    }}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>{t.braille.appendCell}</span>
                  </ToolButton>
                  <ToolButton
                    variant="ghost"
                    size="sm"
                    onClick={() => setBuilderMask(0)}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>{t.braille.resetDots}</span>
                  </ToolButton>
                </div>
              </div>
            </div>
          </ToolPanel>

          {/* Per-Cell Inspector */}
          <ToolPanel
            eyebrow={t.braille.inspectorEyebrow}
            title={t.braille.inspectorTitle}
            className="lg:col-span-7"
          >
            <p className="mb-3 text-xs text-[var(--pt-ink-muted)]">{t.braille.inspectorHint}</p>

            {brailleResult.cells.length > 80 && (
              <p className="mb-2 text-xs text-[var(--pt-ink-muted)]">
                {t.braille.truncatedCells(80, brailleResult.cells.length)}
              </p>
            )}

            {brailleResult.cells.length === 0 ? (
              <p className="text-xs text-[var(--pt-ink-muted)]">{t.common.noOutput}</p>
            ) : (
              <div className="grid grid-cols-4 gap-2 sm:grid-cols-6 md:grid-cols-8">
                {brailleResult.cells.slice(0, 80).map((cell) => {
                  const selected = cell.mask === builderMask
                  return (
                    <button
                      key={cell.index}
                      type="button"
                      onClick={() => setBuilderMask(cell.mask)}
                      className={cn(
                        'flex cursor-pointer flex-col items-center gap-1.5 border p-2 text-center transition-colors hover:border-[var(--pt-accent)]',
                        selected
                          ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)]'
                          : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface-elevated)]',
                      )}
                      style={{ borderRadius: 'var(--pt-radius-input)' }}
                      title={`${cell.brailleChar} · ${cell.meaning} · Dots ${cell.dots.join('-') || 'none'}`}
                    >
                      <MiniBrailleDots mask={cell.mask} size="sm" />
                      <span
                        className={cn(
                          'pt-mono text-xs font-bold',
                          cell.role === 'indicator'
                            ? 'text-[var(--pt-accent)]'
                            : 'text-[var(--pt-ink)]',
                        )}
                      >
                        {cell.meaning}
                      </span>
                      <span className="pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                        {cell.dots.length ? cell.dots.join('') : '·'}
                      </span>
                    </button>
                  )
                })}
              </div>
            )}
          </ToolPanel>
        </div>
      )}
    </div>
  )
}
