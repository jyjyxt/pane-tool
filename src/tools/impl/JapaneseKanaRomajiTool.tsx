import { ArrowLeftRight, Eraser, Sparkles } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  CodeOutput,
  CopyButton,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolPanel,
  ToolSelect,
  ToolTextarea,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type RomajiSystem = 'hepburn' | 'kunrei'

// Full-width Hiragana <-> Katakana offset: 0x30A1 - 0x3041 = 0x60
function toKatakana(text: string): string {
  return text.replace(/[\u3041-\u3096]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) + 0x60))
}

function toHiragana(text: string): string {
  return text.replace(/[\u30A1-\u30F6]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60))
}

const HALFWIDTH_MAP: Record<string, string> = {
  'ア': 'ｱ', 'イ': 'ｲ', 'ウ': 'ｳ', 'エ': 'ｴ', 'オ': 'ｵ',
  'カ': 'ｶ', 'キ': 'ｷ', 'ク': 'ｸ', 'ケ': 'ｹ', 'コ': 'ｺ',
  'サ': 'ｻ', 'シ': 'ｼ', 'ス': 'ｽ', 'セ': 'ｾ', 'ソ': 'ｿ',
  'タ': 'ﾀ', 'チ': 'ﾁ', 'ツ': 'ﾂ', 'テ': 'ﾃ', 'ト': 'ﾄ',
  'ナ': 'ﾅ', 'ニ': 'ﾆ', 'ヌ': 'ﾇ', 'ネ': 'ﾈ', 'ノ': 'ﾉ',
  'ハ': 'ﾊ', 'ヒ': 'ﾋ', 'フ': 'ﾌ', 'ヘ': 'ﾍ', 'ホ': 'ﾎ',
  'マ': 'ﾏ', 'ミ': 'ﾐ', 'ム': 'ﾑ', 'メ': 'ﾒ', 'モ': 'ﾓ',
  'ヤ': 'ﾔ', 'ユ': 'ﾕ', 'ヨ': 'ﾖ',
  'ラ': 'ﾗ', 'リ': 'ﾘ', 'ル': 'ﾙ', 'レ': 'ﾚ', 'ロ': 'ﾛ',
  'ワ': 'ﾜ', 'ヲ': 'ｦ', 'ン': 'ﾝ',
  'ァ': 'ｧ', 'ィ': 'ｨ', 'ゥ': 'ｩ', 'ェ': 'ｪ', 'ォ': 'ｫ',
  'ャ': 'ｬ', 'ュ': 'ｭ', 'ョ': 'ｮ', 'ッ': 'ｯ', 'ー': 'ｰ',
  'ガ': 'ｶﾞ', 'ギ': 'ｷﾞ', 'グ': 'ｸﾞ', 'ゲ': 'ｹﾞ', 'ゴ': 'ｺﾞ',
  'ザ': 'ｻﾞ', 'ジ': 'ｼﾞ', 'ズ': 'ｽﾞ', 'ゼ': 'ｾﾞ', 'ゾ': 'ｿﾞ',
  'ダ': 'ﾀﾞ', 'ヂ': 'ﾁﾞ', 'ヅ': 'ﾂﾞ', 'デ': 'ﾃﾞ', 'ド': 'ﾄﾞ',
  'バ': 'ﾊﾞ', 'ビ': 'ﾋﾞ', 'ブ': 'ﾌﾞ', 'ベ': 'ﾍﾞ', 'ボ': 'ﾎﾞ',
  'パ': 'ﾊﾟ', 'ピ': 'ﾋﾟ', 'プ': 'ﾌﾟ', 'ペ': 'ﾍﾟ', 'ポ': 'ﾎﾟ',
  'ヴ': 'ｳﾞ', '。': '｡', '「': '｢', '」': '｣', '、': '､', '・': '･',
}

const FULLWIDTH_FROM_HALF: Record<string, string> = Object.fromEntries(
  Object.entries(HALFWIDTH_MAP).map(([k, v]) => [v, k]),
)

function normalizeHalfwidthKatakana(input: string): string {
  let out = ''
  for (let i = 0; i < input.length; i++) {
    const pair = input.slice(i, i + 2)
    if (FULLWIDTH_FROM_HALF[pair]) {
      out += FULLWIDTH_FROM_HALF[pair]
      i++
      continue
    }
    const single = input[i]
    out += FULLWIDTH_FROM_HALF[single] ?? single
  }
  return out
}

function toHalfwidthKatakana(text: string): string {
  const kata = toKatakana(text)
  let out = ''
  for (const ch of kata) {
    out += HALFWIDTH_MAP[ch] ?? ch
  }
  return out
}

// Hiragana digraphs & monographs -> Romaji
const HIRA_DIGRAPHS_HEPBURN: Record<string, string> = {
  きゃ: 'kya', きゅ: 'kyu', きょ: 'kyo',
  しゃ: 'sha', しゅ: 'shu', しょ: 'sho',
  ちゃ: 'cha', ちゅ: 'chu', ちょ: 'cho',
  にゃ: 'nya', にゅ: 'nyu', にょ: 'nyo',
  ひゃ: 'hya', ひゅ: 'hyu', ひょ: 'hyo',
  みゃ: 'mya', みゅ: 'myu', みょ: 'myo',
  りゃ: 'rya', りゅ: 'ryu', りょ: 'ryo',
  ぎゃ: 'gya', ぎゅ: 'gyu', ぎょ: 'gyo',
  じゃ: 'ja', じゅ: 'ju', じょ: 'jo',
  ぢゃ: 'ja', ぢゅ: 'ju', ぢょ: 'jo',
  びゃ: 'bya', びゅ: 'byu', びょ: 'byo',
  ぴゃ: 'pya', ぴゅ: 'pyu', ぴょ: 'pyo',
  ふぁ: 'fa', ふぃ: 'fi', ふぇ: 'fe', ふぉ: 'fo',
  てぃ: 'ti', でぃ: 'di', ゔぁ: 'va', ゔぃ: 'vi', ゔぇ: 've', ゔぉ: 'vo',
}

const HIRA_DIGRAPHS_KUNREI: Record<string, string> = {
  ...HIRA_DIGRAPHS_HEPBURN,
  しゃ: 'sya', しゅ: 'syu', しょ: 'syo',
  ちゃ: 'tya', ちゅ: 'tyu', ちょ: 'tyo',
  じゃ: 'zya', じゅ: 'zyu', じょ: 'zyo',
  ぢゃ: 'zya', ぢゅ: 'zyu', ぢょ: 'zyo',
}

const HIRA_MONO_HEPBURN: Record<string, string> = {
  あ: 'a', い: 'i', う: 'u', え: 'e', お: 'o',
  か: 'ka', き: 'ki', く: 'ku', け: 'ke', こ: 'ko',
  さ: 'sa', し: 'shi', す: 'su', せ: 'se', そ: 'so',
  た: 'ta', ち: 'chi', つ: 'tsu', て: 'te', と: 'to',
  な: 'na', に: 'ni', ぬ: 'nu', ね: 'ne', の: 'no',
  は: 'ha', ひ: 'hi', ふ: 'fu', へ: 'he', ほ: 'ho',
  ま: 'ma', み: 'mi', む: 'mu', め: 'me', も: 'mo',
  や: 'ya', ゆ: 'yu', よ: 'yo',
  ら: 'ra', り: 'ri', る: 'ru', れ: 're', ろ: 'ro',
  わ: 'wa', ゐ: 'wi', ゑ: 'we', を: 'wo', ん: 'n',
  が: 'ga', ぎ: 'gi', ぐ: 'gu', げ: 'ge', ご: 'go',
  ざ: 'za', じ: 'ji', ず: 'zu', ぜ: 'ze', ぞ: 'zo',
  だ: 'da', ぢ: 'ji', づ: 'zu', で: 'de', ど: 'do',
  ば: 'ba', び: 'bi', ぶ: 'bu', べ: 'be', ぼ: 'bo',
  ぱ: 'pa', ぴ: 'pi', ぷ: 'pu', ペ: 'pe', ぺ: 'pe', ぽ: 'po',
  ゔ: 'vu', ぁ: 'a', ぃ: 'i', ぅ: 'u', ぇ: 'e', ぉ: 'o',
  ゃ: 'ya', ゅ: 'yu', ょ: 'yo',
}

const HIRA_MONO_KUNREI: Record<string, string> = {
  ...HIRA_MONO_HEPBURN,
  し: 'si', ち: 'ti', つ: 'tu', ふ: 'hu', じ: 'zi', ぢ: 'zi', づ: 'zu',
}

function kanaToRomaji(input: string, system: RomajiSystem): string {
  const normalized = toHiragana(normalizeHalfwidthKatakana(input))
  const di = system === 'hepburn' ? HIRA_DIGRAPHS_HEPBURN : HIRA_DIGRAPHS_KUNREI
  const mono = system === 'hepburn' ? HIRA_MONO_HEPBURN : HIRA_MONO_KUNREI

  let out = ''
  let i = 0
  while (i < normalized.length) {
    const ch = normalized[i]

    // Long vowel mark ー repeats previous vowel
    if (ch === 'ー') {
      const prev = out[out.length - 1]
      if (prev && /[aeiou]/.test(prev)) out += prev
      else out += '-'
      i++
      continue
    }

    // Sokuon っ doubles next consonant (ch -> tch in Hepburn)
    if (ch === 'っ') {
      const nextDi = di[normalized.slice(i + 1, i + 3)]
      const nextMono = mono[normalized[i + 1]]
      const nextRom = nextDi || nextMono
      if (nextRom && /^[bcdfghjklmnpqrstvwxyz]/.test(nextRom)) {
        out += system === 'hepburn' && nextRom.startsWith('ch') ? 't' : nextRom[0]
      }
      i++
      continue
    }

    const pair = normalized.slice(i, i + 2)
    if (di[pair]) {
      out += di[pair]
      i += 2
      continue
    }

    if (ch === 'ん') {
      const nextRom = di[normalized.slice(i + 1, i + 3)] || mono[normalized[i + 1]]
      if (nextRom && /^[aiueoy]/.test(nextRom)) {
        out += "n'"
      } else {
        out += 'n'
      }
      i++
      continue
    }

    if (mono[ch]) {
      out += mono[ch]
      i++
      continue
    }

    out += ch
    i++
  }
  return out
}

// Romaji -> Hiragana table (longest match first)
const ROMAJI_TO_HIRA: Record<string, string> = {
  kya: 'きゃ', kyu: 'きゅ', kyo: 'きょ',
  sha: 'しゃ', shu: 'しゅ', sho: 'しょ',
  sya: 'しゃ', syu: 'しゅ', syo: 'しょ',
  cha: 'ちゃ', chu: 'ちゅ', cho: 'ちょ',
  tya: 'ちゃ', tyu: 'ちゅ', tyo: 'ちょ',
  cya: 'ちゃ', cyu: 'ちゅ', cyo: 'ちょ',
  nya: 'にゃ', nyu: 'にゅ', nyo: 'にょ',
  hya: 'ひゃ', hyu: 'ひゅ', hyo: 'ひょ',
  mya: 'みゃ', myu: 'みゅ', myo: 'みょ',
  rya: 'りゃ', ryu: 'りゅ', ryo: 'りょ',
  gya: 'ぎゃ', gyu: 'ぎゅ', gyo: 'ぎょ',
  ja: 'じゃ', ju: 'じゅ', jo: 'じょ',
  jya: 'じゃ', jyu: 'じゅ', jyo: 'じょ',
  zya: 'じゃ', zyu: 'じゅ', zyo: 'じょ',
  bya: 'びゃ', byu: 'びゅ', byo: 'びょ',
  pya: 'ぴゃ', pyu: 'ぴゅ', pyo: 'ぴょ',
  shi: 'し', chi: 'ち', tsu: 'つ',
  si: 'し', ti: 'ち', tu: 'つ', fu: 'ふ', hu: 'ふ',
  ji: 'じ', zi: 'じ', di: 'ぢ', du: 'づ',
  fa: 'ふぁ', fi: 'ふぃ', fe: 'ふぇ', fo: 'ふぉ',
  va: 'ゔぁ', vi: 'ゔぃ', vu: 'ゔ', ve: 'ゔぇ', vo: 'ゔぉ',
  ka: 'か', ki: 'き', ku: 'く', ke: 'け', ko: 'こ',
  sa: 'さ', su: 'す', se: 'せ', so: 'そ',
  ta: 'た', te: 'て', to: 'と',
  na: 'な', ni: 'に', nu: 'ぬ', ne: 'ね', no: 'の',
  ha: 'は', hi: 'ひ', he: 'へ', ho: 'ほ',
  ma: 'ま', mi: 'み', mu: 'む', me: 'め', mo: 'も',
  ya: 'や', yu: 'ゆ', yo: 'よ',
  ra: 'ら', ri: 'り', ru: 'る', re: 'れ', ro: 'ろ',
  wa: 'わ', wi: 'ゐ', we: 'ゑ', wo: 'を',
  ga: 'が', gi: 'ぎ', gu: 'ぐ', ge: 'げ', go: 'ご',
  za: 'ざ', zu: 'ず', ze: 'ぜ', zo: 'ぞ',
  da: 'だ', de: 'で', do: 'ど',
  ba: 'ば', bi: 'び', bu: 'ぶ', be: 'べ', bo: 'ぼ',
  pa: 'ぱ', pi: 'ぴ', pu: 'ぷ', pe: 'ぺ', po: 'ぽ',
  a: 'あ', i: 'い', u: 'う', e: 'え', o: 'お',
}

const MACRON_EXPANSIONS: Record<string, string> = {
  ā: 'aa',
  ī: 'ii',
  ū: 'uu',
  ē: 'ee',
  ō: 'ou',
}

function romajiToHiragana(input: string): string {
  let s = ''
  const orig: string[] = []
  for (let k = 0; k < input.length; k++) {
    const ch = input[k]
    const lower = ch.toLowerCase()
    const expanded = MACRON_EXPANSIONS[lower]
    if (expanded) {
      s += expanded
      for (let j = 0; j < expanded.length; j++) orig.push(expanded[j])
    } else {
      s += lower
      for (let j = 0; j < lower.length; j++) orig.push(j === 0 ? ch : lower[j])
    }
  }

  let out = ''
  let i = 0
  while (i < s.length) {
    // Explicit n' or nn -> ん
    if (s.startsWith("n'", i)) {
      out += 'ん'
      i += 2
      continue
    }
    if (s.startsWith('nn', i)) {
      out += 'ん'
      const after = s[i + 2]
      i += after && /[aiueoy]/.test(after) ? 1 : 2
      continue
    }
    // tch -> っち
    if (s.startsWith('tch', i)) {
      out += 'っ'
      i += 1
      continue
    }
    // Geminate consonant (kk, tt, pp, ss, etc., excluding n and vowels)
    if (
      i + 1 < s.length &&
      s[i] === s[i + 1] &&
      /[bcdfghjklmpqrstvwxyz]/.test(s[i])
    ) {
      out += 'っ'
      i += 1
      continue
    }

    // 3-char, 2-char, 1-char lookup
    const s3 = s.slice(i, i + 3)
    if (ROMAJI_TO_HIRA[s3]) {
      out += ROMAJI_TO_HIRA[s3]
      i += 3
      continue
    }
    const s2 = s.slice(i, i + 2)
    if (ROMAJI_TO_HIRA[s2]) {
      out += ROMAJI_TO_HIRA[s2]
      i += 2
      continue
    }
    if (s[i] === 'n') {
      const next = s[i + 1]
      if (!next || !/[aiueoy]/.test(next)) {
        out += 'ん'
        i++
        continue
      }
    }
    const s1 = s[i]
    if (ROMAJI_TO_HIRA[s1]) {
      out += ROMAJI_TO_HIRA[s1]
      i++
      continue
    }
    out += orig[i]
    i++
  }
  return out
}

function detectInputScript(text: string): 'kana' | 'romaji' | 'mixed' {
  const hasKana = /[\u3040-\u30ff\uff65-\uff9f]/.test(text)
  const hasLatin = /[a-zA-Z]/.test(text)
  if (hasKana && hasLatin) return 'mixed'
  if (hasKana) return 'kana'
  return 'romaji'
}

const GOJUON_ROWS: ReadonlyArray<{ row: string; items: Array<[string, string, string]> }> = [
  { row: 'A', items: [['あ', 'ア', 'a'], ['い', 'イ', 'i'], ['う', 'ウ', 'u'], ['え', 'エ', 'e'], ['お', 'オ', 'o']] },
  { row: 'K', items: [['か', 'カ', 'ka'], ['き', 'キ', 'ki'], ['く', 'ク', 'ku'], ['け', 'ケ', 'ke'], ['こ', 'コ', 'ko']] },
  { row: 'S', items: [['さ', 'サ', 'sa'], ['し', 'シ', 'shi'], ['す', 'ス', 'su'], ['せ', 'セ', 'se'], ['そ', 'ソ', 'so']] },
  { row: 'T', items: [['た', 'タ', 'ta'], ['ち', 'チ', 'chi'], ['つ', 'ツ', 'tsu'], ['て', 'テ', 'te'], ['と', 'ト', 'to']] },
  { row: 'N', items: [['な', 'ナ', 'na'], ['に', 'ニ', 'ni'], ['ぬ', 'ヌ', 'nu'], ['ね', 'ネ', 'ne'], ['の', 'ノ', 'no']] },
  { row: 'H', items: [['は', 'ハ', 'ha'], ['ひ', 'ヒ', 'hi'], ['ふ', 'フ', 'fu'], ['へ', 'ヘ', 'he'], ['ほ', 'ホ', 'ho']] },
  { row: 'M', items: [['ま', 'マ', 'ma'], ['み', 'ミ', 'mi'], ['む', 'ム', 'mu'], ['め', 'メ', 'me'], ['も', 'モ', 'mo']] },
  { row: 'Y', items: [['や', 'ヤ', 'ya'], ['', '', ''], ['ゆ', 'ユ', 'yu'], ['', '', ''], ['よ', 'ヨ', 'yo']] },
  { row: 'R', items: [['ら', 'ラ', 'ra'], ['り', 'リ', 'ri'], ['る', 'ル', 'ru'], ['れ', 'レ', 're'], ['ろ', 'ロ', 'ro']] },
  { row: 'W', items: [['わ', 'ワ', 'wa'], ['', '', ''], ['ん', 'ン', 'n'], ['', '', ''], ['を', 'ヲ', 'wo']] },
]

const SAMPLES = [
  { label: 'Kana Sample', text: 'おはようございます！きょうは コーヒー と まっちゃ を のみます。' },
  { label: 'Romaji Sample', text: 'konnichiwa! tokyo no sakura wa totemo kirei desu. matcha latte.' },
  { label: 'Half-width Sample', text: 'ﾊﾟﾈﾙﾂｰﾙ ﾃﾞ ﾆﾎﾝｺﾞ ｶﾅ ﾍﾝｶﾝ' },
]

const COPY: Record<
  LocaleId,
  {
    inputTitle: string
    outputsTitle: string
    chartTitle: string
    romajiSystem: string
    hepburn: string
    kunrei: string
    inputPlaceholder: string
    hiragana: string
    katakana: string
    halfKatakana: string
    romaji: string
    clear: string
    chartHint: string
    detectedKana: string
    detectedRomaji: string
    detectedMixed: string
  }
> = {
  en: {
    inputTitle: 'Input (Hiragana, Katakana, Half-Width Kana, or Romaji)',
    outputsTitle: 'Instant Multi-Script Conversions',
    chartTitle: 'Interactive Gojūon (50-Sound) Kana Chart',
    romajiSystem: 'Romaji System',
    hepburn: 'Hepburn (shi / chi / tsu / fu)',
    kunrei: 'Kunrei-shiki (si / ti / tu / hu)',
    inputPlaceholder: 'Type or paste Japanese kana or Romaji (e.g. konnichiwa, こんにちは, ｶﾀｶﾅ)…',
    hiragana: 'Hiragana (ひらがな)',
    katakana: 'Full-Width Katakana (カタカナ)',
    halfKatakana: 'Half-Width Katakana (半角カナ)',
    romaji: 'Romaji',
    clear: 'Clear',
    chartHint: 'Click any tile to append that Hiragana character to the input box.',
    detectedKana: 'Detected: Kana',
    detectedRomaji: 'Detected: Romaji',
    detectedMixed: 'Detected: Mixed Kana + Romaji',
  },
  'zh-CN': {
    inputTitle: '输入日语假名或罗马音（自动双向识别）',
    outputsTitle: '实时四形态同步转换结果',
    chartTitle: '五十音图快捷点击参考表',
    romajiSystem: '罗马音拼写体系',
    hepburn: '赫本式 Hepburn (shi / chi / tsu)',
    kunrei: '训令式 Kunrei (si / ti / tu)',
    inputPlaceholder: '输入平假名、片假名、半角片假名或罗马音（如 konnichiwa / おはよう）…',
    hiragana: '平假名 (ひらがな)',
    katakana: '全角片假名 (カタカナ)',
    halfKatakana: '半角片假名 (半角カナ)',
    romaji: '罗马音 (Romaji)',
    clear: '清空',
    chartHint: '点击任意五十音方块，即可将其平假名追加到上方输入框。',
    detectedKana: '已识别：假名输入',
    detectedRomaji: '已识别：罗马音输入',
    detectedMixed: '已识别：假名 + 罗马音混合',
  },
  ja: {
    inputTitle: '入力（ひらがな・カタカナ・半角カナ・ローマ字）',
    outputsTitle: 'リアルタイム相互変換結果',
    chartTitle: '五十音図クイック入力チャート',
    romajiSystem: 'ローマ字方式',
    hepburn: 'ヘボン式 (shi / chi / tsu / fu)',
    kunrei: '訓令式 (si / ti / tu / hu)',
    inputPlaceholder: 'ひらがな・カタカナ・半角カナ・ローマ字を入力してください…',
    hiragana: 'ひらがな',
    katakana: '全角カタカナ',
    halfKatakana: '半角カナ',
    romaji: 'ローマ字',
    clear: 'クリア',
    chartHint: '各マスをクリックすると入力欄にそのひらがなを追加できます。',
    detectedKana: '判定：かな入力',
    detectedRomaji: '判定：ローマ字入力',
    detectedMixed: '判定：かな・ローマ字混在',
  },
}

export function JapaneseKanaRomajiTool() {
  const copy = useLocalizedCopy(COPY)

  const [input, setInput] = useState('')
  const [romajiSystem, setRomajiSystem] = useState<RomajiSystem>('hepburn')

  const script = useMemo(() => detectInputScript(input), [input])

  const outputs = useMemo(() => {
    const normalizedKana = normalizeHalfwidthKatakana(input)
    // Convert any embedded romaji sequences to hiragana while preserving existing kana
    const asHiragana = toHiragana(romajiToHiragana(normalizedKana))
    const asKatakana = toKatakana(asHiragana)
    const asHalfKatakana = toHalfwidthKatakana(asKatakana)
    const asRomaji = kanaToRomaji(asHiragana, romajiSystem)
    return { asHiragana, asKatakana, asHalfKatakana, asRomaji }
  }, [input, romajiSystem])

  const detectedLabel =
    script === 'kana'
      ? copy.detectedKana
      : script === 'romaji'
        ? copy.detectedRomaji
        : copy.detectedMixed

  return (
    <div className="space-y-4">
      <ToolPanel
        title={copy.inputTitle}
        actions={
          <div className="flex flex-wrap items-center gap-1.5">
            {input.trim() && <ToolBadge tone="accent2">{detectedLabel}</ToolBadge>}
            {SAMPLES.map((s) => (
              <ToolButton
                key={s.label}
                variant="ghost"
                size="sm"
                onClick={() => setInput(s.text)}
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>{s.label}</span>
              </ToolButton>
            ))}
            <ToolButton variant="ghost" size="sm" onClick={() => setInput('')}>
              <Eraser className="h-3.5 w-3.5" />
              <span>{copy.clear}</span>
            </ToolButton>
          </div>
        }
      >
        <div className="space-y-3">
          <ToolTextarea
            rows={4}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={SAMPLES[0].text}
            className="text-sm leading-relaxed"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <ToolField label={copy.romajiSystem} className="w-72">
              <ToolSelect
                value={romajiSystem}
                onChange={(e) => setRomajiSystem(e.target.value as RomajiSystem)}
              >
                <option value="hepburn">{copy.hepburn}</option>
                <option value="kunrei">{copy.kunrei}</option>
              </ToolSelect>
            </ToolField>
            <div className="flex items-center gap-1.5 text-xs text-[var(--pt-ink-muted)]">
              <ArrowLeftRight className="h-3.5 w-3.5" />
              <span>っ/ッ gemination · きゃ/しゃ/ちゃ yoon · ー long vowels</span>
            </div>
          </div>
        </div>
      </ToolPanel>

      <ToolPanel title={copy.outputsTitle}>
        <div className="grid gap-3 md:grid-cols-2">
          <ToolField label={copy.hiragana} actions={<CopyButton value={outputs.asHiragana} />}>
            <CodeOutput value={outputs.asHiragana} copyable={false} className="min-h-[80px] text-sm" />
          </ToolField>

          <ToolField label={copy.katakana} actions={<CopyButton value={outputs.asKatakana} />}>
            <CodeOutput value={outputs.asKatakana} copyable={false} className="min-h-[80px] text-sm" />
          </ToolField>

          <ToolField
            label={copy.halfKatakana}
            actions={<CopyButton value={outputs.asHalfKatakana} />}
          >
            <CodeOutput value={outputs.asHalfKatakana} copyable={false} className="min-h-[80px] text-sm" />
          </ToolField>

          <ToolField
            label={`${copy.romaji} (${romajiSystem === 'hepburn' ? 'Hepburn' : 'Kunrei'})`}
            actions={<CopyButton value={outputs.asRomaji} />}
          >
            <CodeOutput value={outputs.asRomaji} copyable={false} className="min-h-[80px] text-sm" />
          </ToolField>
        </div>
      </ToolPanel>

      <ToolPanel title={copy.chartTitle}>
        <p className="mb-3 text-xs text-[var(--pt-ink-muted)]">{copy.chartHint}</p>
        <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-5">
          {GOJUON_ROWS.map((group) => (
            <div
              key={group.row}
              className="border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-2"
            >
              <div className="mb-1.5 pt-mono text-[0.75rem] font-bold text-[var(--pt-ink-muted)]">
                {`${group.row}-ROW`}
              </div>
              <div className="grid grid-cols-5 gap-1">
                {group.items.map(([hira, kata, rom], idx) =>
                  hira ? (
                    <button
                      key={`${group.row}-${idx}`}
                      type="button"
                      onClick={() => setInput((prev) => prev + hira)}
                      className="flex cursor-pointer flex-col items-center justify-center border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] py-1.5 transition hover:border-[var(--pt-accent)]"
                      title={`${hira} / ${kata} (${rom})`}
                    >
                      <span className="text-sm font-bold text-[var(--pt-ink)]">{hira}</span>
                      <span className="text-[0.75rem] text-[var(--pt-ink-muted)]">{kata}</span>
                      <span className="pt-mono text-[0.75rem] text-[var(--pt-accent)]">{rom}</span>
                    </button>
                  ) : (
                    <div key={`${group.row}-${idx}`} />
                  ),
                )}
              </div>
            </div>
          ))}
        </div>
      </ToolPanel>
    </div>
  )
}
