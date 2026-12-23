import { Check, Copy, Plus, Search, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  CodeOutput,
  CopyButton,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type Tradition = 'all' | 'zh' | 'ja'
type HueFamily = 'all' | 'red' | 'orange' | 'yellow' | 'green' | 'cyan' | 'blue' | 'purple' | 'neutral'

interface TraditionalColor {
  id: string
  tradition: 'zh' | 'ja'
  name: string
  reading: string
  en: string
  hex: string
}

const COLORS: readonly TraditionalColor[] = [
  // Chinese Traditional Colors (中国传统色)
  { id: 'zh-yanzhi', tradition: 'zh', name: '胭脂', reading: 'yān zhī', en: 'Rouge Carmine', hex: '#9d2933' },
  { id: 'zh-zhusha', tradition: 'zh', name: '朱砂', reading: 'zhū shā', en: 'Cinnabar Red', hex: '#ff461f' },
  { id: 'zh-feihong', tradition: 'zh', name: '妃红', reading: 'fēi hóng', en: 'Imperial Rose', hex: '#ed5736' },
  { id: 'zh-haitang', tradition: 'zh', name: '海棠红', reading: 'hǎi táng hóng', en: 'Begonia Red', hex: '#db5a6b' },
  { id: 'zh-taohong', tradition: 'zh', name: '桃红', reading: 'táo hóng', en: 'Peach Blossom', hex: '#f47983' },
  { id: 'zh-shiliu', tradition: 'zh', name: '石榴红', reading: 'shí liú hóng', en: 'Pomegranate', hex: '#f20c00' },
  { id: 'zh-zaohong', tradition: 'zh', name: '枣红', reading: 'zǎo hóng', en: 'Jujube Maroon', hex: '#c32136' },
  { id: 'zh-jiangzi', tradition: 'zh', name: '绛紫', reading: 'jiàng zǐ', en: 'Deep Crimson Purple', hex: '#8c4356' },
  { id: 'zh-dan', tradition: 'zh', name: '丹', reading: 'dān', en: 'Vermilion Dan', hex: '#ff4e20' },
  { id: 'zh-juhuang', tradition: 'zh', name: '橘黄', reading: 'jú huáng', en: 'Tangerine', hex: '#ff8936' },
  { id: 'zh-xinghuang', tradition: 'zh', name: '杏黄', reading: 'xìng huáng', en: 'Apricot Gold', hex: '#ffa631' },
  { id: 'zh-hupo', tradition: 'zh', name: '琥珀', reading: 'hǔ pò', en: 'Amber', hex: '#ca6924' },
  { id: 'zh-zheshi', tradition: 'zh', name: '赭石', reading: 'zhě shí', en: 'Burnt Ochre', hex: '#845a33' },
  { id: 'zh-qiuxiang', tradition: 'zh', name: '秋香色', reading: 'qiū xiāng sè', en: 'Autumn Olive', hex: '#d9b611' },
  { id: 'zh-ehuang', tradition: 'zh', name: '鹅黄', reading: 'é huáng', en: 'Gosling Yellow', hex: '#fff143' },
  { id: 'zh-xiangya', tradition: 'zh', name: '象牙白', reading: 'xiàng yá bái', en: 'Ivory White', hex: '#fffbf0' },
  { id: 'zh-teng', tradition: 'zh', name: '藤黄', reading: 'téng huáng', en: 'Gamboge Yellow', hex: '#ffb61e' },
  { id: 'zh-chijin', tradition: 'zh', name: '赤金', reading: 'chì jīn', en: 'Pure Gold', hex: '#f2be45' },
  { id: 'zh-songhua', tradition: 'zh', name: '松花色', reading: 'sōng huā sè', en: 'Pine Pollen', hex: '#bce672' },
  { id: 'zh-liulv', tradition: 'zh', name: '柳绿', reading: 'liǔ lǜ', en: 'Willow Green', hex: '#afdd22' },
  { id: 'zh-zhuqing', tradition: 'zh', name: '竹青', reading: 'zhú qīng', en: 'Bamboo Green', hex: '#789262' },
  { id: 'zh-conglv', tradition: 'zh', name: '葱绿', reading: 'cōng lǜ', en: 'Scallion Green', hex: '#9ed900' },
  { id: 'zh-feicui', tradition: 'zh', name: '翡翠色', reading: 'fěi cuì sè', en: 'Jadeite Emerald', hex: '#3de1ad' },
  { id: 'zh-shilv', tradition: 'zh', name: '石绿', reading: 'shí lǜ', en: 'Malachite Green', hex: '#16a951' },
  { id: 'zh-songbai', tradition: 'zh', name: '松柏绿', reading: 'sōng bǎi lǜ', en: 'Cypress Green', hex: '#21a675' },
  { id: 'zh-daolv', tradition: 'zh', name: '黛绿', reading: 'dài lǜ', en: 'Dark Pine Ink', hex: '#426666' },
  { id: 'zh-tianqing', tradition: 'zh', name: '天青', reading: 'tiān qīng', en: 'Ru-Ware Celadon', hex: '#2e59a7' },
  { id: 'zh-yuebai', tradition: 'zh', name: '月白', reading: 'yuè bái', en: 'Moonlight Pale Blue', hex: '#d6ecf0' },
  { id: 'zh-biqing', tradition: 'zh', name: '碧青', reading: 'bì qīng', en: 'Azure Cyan', hex: '#5cb3cc' },
  { id: 'zh-shiqing', tradition: 'zh', name: '石青', reading: 'shí qīng', en: 'Azurite Mineral', hex: '#1685a9' },
  { id: 'zh-qinglian', tradition: 'zh', name: '青莲', reading: 'qīng lián', en: 'Blue Lotus Violet', hex: '#801dae' },
  { id: 'zh-dianqing', tradition: 'zh', name: '靛青', reading: 'diàn qīng', en: 'Indigo Dye', hex: '#177cb0' },
  { id: 'zh-qunqing', tradition: 'zh', name: '群青', reading: 'qún qīng', en: 'Ultramarine', hex: '#4c8dae' },
  { id: 'zh-zangqing', tradition: 'zh', name: '藏青', reading: 'zàng qīng', en: 'Deep Navy', hex: '#2e4e7e' },
  { id: 'zh-dailan', tradition: 'zh', name: '黛蓝', reading: 'dài lán', en: 'Inkstone Indigo', hex: '#425066' },
  { id: 'zh-baolan', tradition: 'zh', name: '宝蓝', reading: 'bǎo lán', en: 'Sapphire Blue', hex: '#4b5cc4' },
  { id: 'zh-dingxiang', tradition: 'zh', name: '丁香色', reading: 'dīng xiāng sè', en: 'Lilac Purple', hex: '#cca4e3' },
  { id: 'zh-xueqing', tradition: 'zh', name: '雪青', reading: 'xuě qīng', en: 'Wisteria Mist', hex: '#b0a4e3' },
  { id: 'zh-zitan', tradition: 'zh', name: '紫檀', reading: 'zǐ tán', en: 'Red Sandalwood', hex: '#4c221b' },
  { id: 'zh-xuanqing', tradition: 'zh', name: '玄青', reading: 'xuán qīng', en: 'Obsidian Ink', hex: '#3d3b4f' },
  { id: 'zh-qise', tradition: 'zh', name: '漆黑', reading: 'qī hēi', en: 'Lacquer Black', hex: '#161823' },
  { id: 'zh-shuangse', tradition: 'zh', name: '霜色', reading: 'shuāng sè', en: 'Frost White', hex: '#e9f1f6' },
  { id: 'zh-cangse', tradition: 'zh', name: '苍色', reading: 'cāng sè', en: 'Misty Slate', hex: '#75878a' },
  { id: 'zh-yanhui', tradition: 'zh', name: '烟灰', reading: 'yān huī', en: 'Incense Smoke Gray', hex: '#808080' },

  // Japanese Traditional Colors (日本の伝統色・和色)
  { id: 'ja-sakura', tradition: 'ja', name: '桜色', reading: 'Sakurairo', en: 'Cherry Blossom Pink', hex: '#fef4f4' },
  { id: 'ja-koubai', tradition: 'ja', name: '紅梅色', reading: 'Kōbairo', en: 'Red Plum Blossom', hex: '#f2a0a1' },
  { id: 'ja-nadeshiko', tradition: 'ja', name: '撫子色', reading: 'Nadeshiko', en: 'Fringed Pink', hex: '#eebbcb' },
  { id: 'ja-kurenai', tradition: 'ja', name: '紅色', reading: 'Kurenai', en: 'Crimson Safflower', hex: '#d7003a' },
  { id: 'ja-akane', tradition: 'ja', name: '茜色', reading: 'Akaneiro', en: 'Madder Sunset Red', hex: '#b7282e' },
  { id: 'ja-shu', tradition: 'ja', name: '朱色', reading: 'Shuiro', en: 'Torii Vermilion', hex: '#eb6101' },
  { id: 'ja-enji', tradition: 'ja', name: '臙脂色', reading: 'Enjiiro', en: 'Deep Cochineal', hex: '#b94047' },
  { id: 'ja-suou', tradition: 'ja', name: '蘇芳', reading: 'Suō', en: 'Sappanwood Red', hex: '#9e3d3f' },
  { id: 'ja-toki', tradition: 'ja', name: '朱鷺色', reading: 'Tokiiro', en: 'Crested Ibis Pink', hex: '#f4b3c2' },
  { id: 'ja-daidai', tradition: 'ja', name: '橙色', reading: 'Daidaiiro', en: 'Bitter Orange', hex: '#ee7800' },
  { id: 'ja-yamabuki', tradition: 'ja', name: '山吹色', reading: 'Yamabukiiro', en: 'Kerria Gold', hex: '#f8b500' },
  { id: 'ja-ukon', tradition: 'ja', name: '鬱金色', reading: 'Ukoniro', en: 'Turmeric Yellow', hex: '#fabf14' },
  { id: 'ja-karashi', tradition: 'ja', name: '芥子色', reading: 'Karashiiro', en: 'Japanese Mustard', hex: '#d0af4c' },
  { id: 'ja-kohaku', tradition: 'ja', name: '琥珀色', reading: 'Kohakuiro', en: 'Amber Honey', hex: '#bf783a' },
  { id: 'ja-kurumi', tradition: 'ja', name: '胡桃色', reading: 'Kurumiiro', en: 'Walnut Brown', hex: '#a86f4c' },
  { id: 'ja-moegi', tradition: 'ja', name: '萌黄', reading: 'Moegi', en: 'Sprouting Yellow-Green', hex: '#aacf53' },
  { id: 'ja-wakakusa', tradition: 'ja', name: '若草色', reading: 'Wakakusairo', en: 'Young Grass Green', hex: '#c3d825' },
  { id: 'ja-matcha', tradition: 'ja', name: '抹茶色', reading: 'Matchairo', en: 'Matcha Tea Green', hex: '#c5c56a' },
  { id: 'ja-uguisu', tradition: 'ja', name: '鶯色', reading: 'Uguisuiro', en: 'Bush Warbler Olive', hex: '#928c36' },
  { id: 'ja-tokiwa', tradition: 'ja', name: '常盤色', reading: 'Tokiwairo', en: 'Evergreen Pine', hex: '#007b43' },
  { id: 'ja-rokusho', tradition: 'ja', name: '緑青色', reading: 'Rokushōiro', en: 'Verdigris Patina', hex: '#47885e' },
  { id: 'ja-seiji', tradition: 'ja', name: '青磁色', reading: 'Seijiiro', en: 'Celadon Porcelain', hex: '#7ebea5' },
  { id: 'ja-asagi', tradition: 'ja', name: '浅葱色', reading: 'Asagiiro', en: 'Light Indigo Teal', hex: '#00a3af' },
  { id: 'ja-shinasagi', tradition: 'ja', name: '新橋色', reading: 'Shinbashiiro', en: 'Shinbashi Cyan', hex: '#59b9c6' },
  { id: 'ja-sora', tradition: 'ja', name: '空色', reading: 'Sorairo', en: 'Clear Sky Blue', hex: '#a0d8ef' },
  { id: 'ja-tsuyukusa', tradition: 'ja', name: '露草色', reading: 'Tsuyukusairo', en: 'Dayflower Blue', hex: '#38a1db' },
  { id: 'ja-ruri', tradition: 'ja', name: '瑠璃色', reading: 'Ruriiro', en: 'Lapis Lazuli', hex: '#1e50a2' },
  { id: 'ja-ai', tradition: 'ja', name: '藍色', reading: 'Aiiro', en: 'Japan Indigo', hex: '#165e83' },
  { id: 'ja-kon', tradition: 'ja', name: '紺色', reading: 'Koniro', en: 'Deep Navy Blue', hex: '#223a70' },
  { id: 'ja-kachi', tradition: 'ja', name: '勝色', reading: 'Kachiiro', en: 'Samurai Victory Indigo', hex: '#192f60' },
  { id: 'ja-aitetsu', tradition: 'ja', name: '藍鉄', reading: 'Aitetsu', en: 'Indigo Iron', hex: '#393f4c' },
  { id: 'ja-fuji', tradition: 'ja', name: '藤色', reading: 'Fujiiro', en: 'Wisteria Lavender', hex: '#bbbcde' },
  { id: 'ja-kikyo', tradition: 'ja', name: '桔梗色', reading: 'Kikyōiro', en: 'Bellflower Violet', hex: '#5654a2' },
  { id: 'ja-sumire', tradition: 'ja', name: '菫色', reading: 'Sumireiro', en: 'Violet Blossom', hex: '#7058a3' },
  { id: 'ja-ayame', tradition: 'ja', name: '菖蒲色', reading: 'Ayameiro', en: 'Iris Purple', hex: '#cc7eb1' },
  { id: 'ja-edomurasaki', tradition: 'ja', name: '江戸紫', reading: 'Edo Murasaki', en: 'Edo Purple', hex: '#745399' },
  { id: 'ja-kodaimurasaki', tradition: 'ja', name: '古代紫', reading: 'Kodai Murasaki', en: 'Ancient Plum', hex: '#895b8a' },
  { id: 'ja-kinari', tradition: 'ja', name: '生成り', reading: 'Kinari', en: 'Unbleached Ecru', hex: '#fbfaf5' },
  { id: 'ja-gofun', tradition: 'ja', name: '胡粉色', reading: 'Gofuniro', en: 'Shell Chalk White', hex: '#fffffc' },
  { id: 'ja-shironezu', tradition: 'ja', name: '白鼠', reading: 'Shironezu', en: 'Silver Mouse Gray', hex: '#dcdddd' },
  { id: 'ja-ginnezu', tradition: 'ja', name: '銀鼠', reading: 'Ginnezu', en: 'Silver Slate', hex: '#afafb0' },
  { id: 'ja-sumi', tradition: 'ja', name: '墨', reading: 'Sumi', en: 'Calligraphy Ink', hex: '#595857' },
  { id: 'ja-shikkoku', tradition: 'ja', name: '漆黒', reading: 'Shikkoku', en: 'Urushi Jet Black', hex: '#0d0015' },
  { id: 'ja-kurotobi', tradition: 'ja', name: '黒鳶', reading: 'Kurotobi', en: 'Dark Kite Brown', hex: '#432f2f' },
]

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '')
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ]
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255
  const gn = g / 255
  const bn = b / 255
  const max = Math.max(rn, gn, bn)
  const min = Math.min(rn, gn, bn)
  const l = (max + min) / 2
  let h = 0
  let s = 0
  if (max !== min) {
    const d = max - min
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
    if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0)
    else if (max === gn) h = (bn - rn) / d + 2
    else h = (rn - gn) / d + 4
    h *= 60
  }
  return [Math.round(h), Math.round(s * 100), Math.round(l * 100)]
}

function rgbToCmyk(r: number, g: number, b: number): [number, number, number, number] {
  const rn = r / 255
  const gn = g / 255
  const bn = b / 255
  const k = 1 - Math.max(rn, gn, bn)
  if (k >= 1 - 1e-6) return [0, 0, 0, 100]
  const c = (1 - rn - k) / (1 - k)
  const m = (1 - gn - k) / (1 - k)
  const y = (1 - bn - k) / (1 - k)
  return [Math.round(c * 100), Math.round(m * 100), Math.round(y * 100), Math.round(k * 100)]
}

function rgbToOklch(r: number, g: number, b: number): string {
  const toLin = (v: number) => {
    const s = v / 255
    return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)
  }
  const lr = toLin(r)
  const lg = toLin(g)
  const lb = toLin(b)
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb)
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb)
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb)
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  const C = Math.hypot(A, B)
  let H = (Math.atan2(B, A) * 180) / Math.PI
  if (H < 0) H += 360
  return `oklch(${(L * 100).toFixed(1)}% ${C.toFixed(3)} ${C < 0.002 ? 0 : H.toFixed(1)})`
}

function relativeLuminance(r: number, g: number, b: number): number {
  const lin = [r, g, b].map((v) => {
    const s = v / 255
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)
  })
  return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2]
}

function contrastRatio(lum1: number, lum2: number): number {
  const [hi, lo] = lum1 > lum2 ? [lum1, lum2] : [lum2, lum1]
  return (hi + 0.05) / (lo + 0.05)
}

const MAX_PALETTE_COLORS = 8

function normalizeSearchText(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
}

function classifyHue(hex: string): Exclude<HueFamily, 'all'> {
  const [r, g, b] = hexToRgb(hex)
  const [h, s, l] = rgbToHsl(r, g, b)
  if (s < 14 || l < 12 || l > 95) return 'neutral'
  if (h < 18 || h >= 335) return 'red'
  if (h < 42) return 'orange'
  if (h < 68) return 'yellow'
  if (h < 162) return 'green'
  if (h < 205) return 'cyan'
  if (h < 258) return 'blue'
  return 'purple'
}

const COPY: Record<
  LocaleId,
  {
    searchPlaceholder: string
    allTrad: string
    zhTrad: string
    jaTrad: string
    hues: Record<HueFamily, string>
    inspectorTitle: string
    addToPalette: string
    inPalette: string
    paletteFull: string
    contrastOnWhite: string
    contrastOnBlack: string
    paletteTitle: string
    paletteEmpty: string
    clearPalette: string
    matchesCount: string
    copySuccess: string
  }
> = {
  en: {
    searchPlaceholder: 'Search by name, pinyin, romaji, English, or HEX...',
    allTrad: 'All (88)',
    zhTrad: 'Chinese Traditional (44)',
    jaTrad: 'Japanese Wasoku (44)',
    hues: {
      all: 'All Hues',
      red: 'Red / Pink',
      orange: 'Orange / Ochre',
      yellow: 'Yellow / Gold',
      green: 'Green / Jade',
      cyan: 'Cyan / Teal',
      blue: 'Blue / Indigo',
      purple: 'Purple / Violet',
      neutral: 'Ink / Neutral',
    },
    inspectorTitle: 'Selected Swatch Details',
    addToPalette: 'Add to Palette',
    inPalette: 'Saved in Palette',
    paletteFull: 'Palette Full (8/8)',
    contrastOnWhite: 'On White',
    contrastOnBlack: 'On Black',
    paletteTitle: 'Custom Palette Export',
    paletteEmpty: 'Click "+ Add to Palette" on any swatch to build a CSS/JSON color palette.',
    clearPalette: 'Clear',
    matchesCount: 'swatches',
    copySuccess: 'Copied',
  },
  'zh-CN': {
    searchPlaceholder: '按色名（如 天青 / 桜色）、拼音、罗马音、英文或 HEX 搜索...',
    allTrad: '全部色卡 (88)',
    zhTrad: '中国传统色 (44)',
    jaTrad: '日本和色 (44)',
    hues: {
      all: '全部色系',
      red: '红 / 粉',
      orange: '橙 / 赭',
      yellow: '黄 / 金',
      green: '绿 / 翠',
      cyan: '青 / 碧',
      blue: '蓝 / 靛',
      purple: '紫 / 藤',
      neutral: '墨 / 素灰',
    },
    inspectorTitle: '色卡参数详情',
    addToPalette: '加入配色板',
    inPalette: '已在配色板',
    paletteFull: '配色板已满 (8/8)',
    contrastOnWhite: '白底对比度',
    contrastOnBlack: '黑底对比度',
    paletteTitle: '自定义配色板导出 (CSS 变量)',
    paletteEmpty: '点击任意色卡的「加入配色板」，即可组合导出 CSS 变量代码。',
    clearPalette: '清空',
    matchesCount: '种颜色',
    copySuccess: '已复制',
  },
  ja: {
    searchPlaceholder: '色名（桜色・天青など）、読み、英語、HEX で検索...',
    allTrad: 'すべて (88)',
    zhTrad: '中国伝統色 (44)',
    jaTrad: '日本の伝統色 (44)',
    hues: {
      all: 'すべて',
      red: '赤・桃',
      orange: '橙・茶',
      yellow: '黄・金',
      green: '緑・萌黄',
      cyan: '青磁・浅葱',
      blue: '青・藍',
      purple: '紫・藤',
      neutral: '白・墨・鼠',
    },
    inspectorTitle: '選択色の詳細データ',
    addToPalette: 'パレットに追加',
    inPalette: '追加済み',
    paletteFull: 'パレット上限 (8/8)',
    contrastOnWhite: '白背景コントラスト',
    contrastOnBlack: '黒背景コントラスト',
    paletteTitle: 'パレット書き出し (CSS 変数)',
    paletteEmpty: '気になる色をパレットに追加すると CSS 変数として一括コピーできます。',
    clearPalette: 'クリア',
    matchesCount: '色',
    copySuccess: 'コピー完了',
  },
}

export function TraditionalColorDictTool() {
  const copy = useLocalizedCopy(COPY)
  const [tradition, setTradition] = useState<Tradition>('all')
  const [hue, setHue] = useState<HueFamily>('all')
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<TraditionalColor>(COLORS[26]) // 天青
  const [paletteIds, setPaletteIds] = useState<string[]>(['zh-tianqing', 'zh-zhusha', 'ja-sakura', 'ja-asagi'])
  const [copiedKey, setCopiedKey] = useState<string | null>(null)

  const filtered = useMemo(() => {
    const q = normalizeSearchText(query.trim())
    const qCompact = q.replace(/\s+/g, '')
    return COLORS.filter((c) => {
      if (tradition !== 'all' && c.tradition !== tradition) return false
      if (hue !== 'all' && classifyHue(c.hex) !== hue) return false
      if (!q) return true
      const readingNorm = normalizeSearchText(c.reading)
      const readingCompact = readingNorm.replace(/\s+/g, '')
      const readingV = c.reading
        .normalize('NFD')
        .replace(/u\u0308/gi, 'v')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
      const readingVCompact = readingV.replace(/\s+/g, '')
      return (
        normalizeSearchText(c.name).includes(q) ||
        readingNorm.includes(q) ||
        readingCompact.includes(qCompact) ||
        readingV.includes(q) ||
        readingVCompact.includes(qCompact) ||
        normalizeSearchText(c.en).includes(q) ||
        c.hex.toLowerCase().includes(qCompact)
      )
    })
  }, [tradition, hue, query])

  const detail = useMemo(() => {
    const [r, g, b] = hexToRgb(selected.hex)
    const [h, s, l] = rgbToHsl(r, g, b)
    const [c, m, y, k] = rgbToCmyk(r, g, b)
    const oklch = rgbToOklch(r, g, b)
    const lum = relativeLuminance(r, g, b)
    const onWhite = contrastRatio(lum, 1)
    const onBlack = contrastRatio(lum, 0)
    const inkOnSwatch = onWhite >= onBlack ? '#ffffff' : '#0f172a'
    return {
      hex: selected.hex.toUpperCase(),
      rgb: `rgb(${r}, ${g}, ${b})`,
      hsl: `hsl(${h} ${s}% ${l}%)`,
      oklch,
      cmyk: `cmyk(${c}%, ${m}%, ${y}%, ${k}%)`,
      onWhite: onWhite.toFixed(2),
      onBlack: onBlack.toFixed(2),
      inkOnSwatch,
    }
  }, [selected])

  const paletteColors = useMemo(
    () =>
      paletteIds
        .map((id) => COLORS.find((c) => c.id === id))
        .filter((c): c is TraditionalColor => Boolean(c)),
    [paletteIds],
  )

  const paletteCss = useMemo(() => {
    if (paletteColors.length === 0) return ''
    const lines = paletteColors.map((c) => `  --color-${c.id}: ${c.hex}; /* ${c.name} · ${c.en} */`)
    return `:root {\n${lines.join('\n')}\n}`
  }, [paletteColors])

  const copyQuick = async (key: string, val: string) => {
    try {
      await navigator.clipboard.writeText(val)
      setCopiedKey(key)
      window.setTimeout(() => setCopiedKey(null), 1400)
    } catch {
      // ignore
    }
  }

  const isInPalette = paletteIds.includes(selected.id)
  const isPaletteFull = paletteIds.length >= MAX_PALETTE_COLORS

  const togglePalette = (id: string) => {
    setPaletteIds((prev) =>
      prev.includes(id)
        ? prev.filter((x) => x !== id)
        : prev.length < MAX_PALETTE_COLORS
          ? [...prev, id]
          : prev,
    )
  }

  return (
    <div className="space-y-5">
      {/* Top Filter Bar */}
      <ToolPanel>
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[240px] flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--pt-ink-muted)]" />
              <ToolInput
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={copy.searchPlaceholder}
                className="w-full !pl-9"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['all', copy.allTrad],
                  ['zh', copy.zhTrad],
                  ['ja', copy.jaTrad],
                ] as const
              ).map(([id, label]) => (
                <ToolButton
                  key={id}
                  variant={tradition === id ? 'primary' : 'ghost'}
                  size="sm"
                  onClick={() => setTradition(id)}
                >
                  {label}
                </ToolButton>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {(Object.keys(copy.hues) as HueFamily[]).map((hKey) => (
                <ToolButton
                  key={hKey}
                  variant={hue === hKey ? 'secondary' : 'ghost'}
                  size="sm"
                  onClick={() => setHue(hKey)}
                >
                  {copy.hues[hKey]}
                </ToolButton>
              ))}
            </div>
            <ToolBadge>
              {filtered.length} {copy.matchesCount}
            </ToolBadge>
          </div>
        </div>
      </ToolPanel>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(320px,0.75fr)]">
        {/* Left: Swatch Grid */}
        <ToolPanel>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4">
            {filtered.map((c) => {
              const isSelected = c.id === selected.id
              const [r, g, b] = hexToRgb(c.hex)
              const lum = relativeLuminance(r, g, b)
              const txt = contrastRatio(lum, 1) >= contrastRatio(lum, 0) ? '#ffffff' : '#0f172a'
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelected(c)}
                  className={`group flex flex-col overflow-hidden border text-left transition-transform ${
                    isSelected
                      ? 'scale-[1.01] border-[var(--pt-ink)] ring-2 ring-[var(--pt-accent)]'
                      : 'border-[var(--pt-border)] hover:border-[var(--pt-ink-muted)]'
                  }`}
                >
                  <div
                    className="flex h-20 w-full flex-col justify-between p-2.5"
                    style={{ backgroundColor: c.hex, color: txt }}
                  >
                    <div className="flex items-start justify-between gap-1">
                      <span className="text-base font-bold leading-none">{c.name}</span>
                      <span className="pt-mono text-[0.75rem] uppercase opacity-75">
                        {c.tradition === 'zh' ? '中' : '和'}
                      </span>
                    </div>
                    <span className="pt-mono text-xs opacity-85">{c.hex.toUpperCase()}</span>
                  </div>
                  <div className="bg-[var(--pt-surface-elevated)] px-2.5 py-1.5">
                    <div className="truncate text-xs font-medium text-[var(--pt-ink)]">
                      {c.reading}
                    </div>
                    <div className="truncate text-[0.75rem] text-[var(--pt-ink-muted)]">{c.en}</div>
                  </div>
                </button>
              )
            })}
          </div>
        </ToolPanel>

        {/* Right: Inspector + Palette Tray */}
        <div className="flex flex-col gap-5">
          <ToolPanel
            title={copy.inspectorTitle}
            actions={
              <ToolButton
                variant={isInPalette ? 'secondary' : 'primary'}
                size="sm"
                disabled={!isInPalette && isPaletteFull}
                title={!isInPalette && isPaletteFull ? copy.paletteFull : undefined}
                onClick={() => togglePalette(selected.id)}
              >
                {isInPalette ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    <span>{copy.inPalette}</span>
                  </>
                ) : isPaletteFull ? (
                  <span>{copy.paletteFull}</span>
                ) : (
                  <>
                    <Plus className="h-3.5 w-3.5" />
                    <span>{copy.addToPalette}</span>
                  </>
                )}
              </ToolButton>
            }
          >
            <div className="space-y-4">
              <div
                className="flex min-h-[124px] flex-col justify-between border border-[var(--pt-border)] p-4"
                style={{ backgroundColor: selected.hex, color: detail.inkOnSwatch }}
              >
                <div className="flex items-start justify-between">
                  <div>
                    <div className="text-2xl font-bold">{selected.name}</div>
                    <div className="mt-0.5 text-xs opacity-85">
                      {selected.reading} · {selected.en}
                    </div>
                  </div>
                  <span className="border border-current/40 px-1.5 py-0.5 pt-mono text-[0.75rem] uppercase">
                    {selected.tradition === 'zh' ? 'CN' : 'JP'}
                  </span>
                </div>
                <div className="flex flex-wrap gap-3 pt-mono text-xs opacity-90">
                  <span>
                    {copy.contrastOnWhite}: {detail.onWhite}:1
                  </span>
                  <span>
                    {copy.contrastOnBlack}: {detail.onBlack}:1
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                {(
                  [
                    ['HEX', detail.hex],
                    ['RGB', detail.rgb],
                    ['HSL', detail.hsl],
                    ['OKLCH', detail.oklch],
                    ['CMYK', detail.cmyk],
                  ] as const
                ).map(([label, val]) => (
                  <div
                    key={label}
                    className="flex items-center justify-between gap-2 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3 py-2"
                  >
                    <div className="min-w-0">
                      <div className="pt-label text-[0.75rem]">{label}</div>
                      <div className="truncate pt-mono text-xs font-medium text-[var(--pt-ink)]">
                        {val}
                      </div>
                    </div>
                    <ToolButton
                      variant="ghost"
                      size="sm"
                      onClick={() => copyQuick(label, val)}
                    >
                      {copiedKey === label ? (
                        <Check className="h-3.5 w-3.5" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      <span>{copiedKey === label ? copy.copySuccess : 'Copy'}</span>
                    </ToolButton>
                  </div>
                ))}
              </div>
            </div>
          </ToolPanel>

          <ToolPanel
            title={copy.paletteTitle}
            actions={
              <div className="flex items-center gap-1.5">
                <ToolBadge tone={isPaletteFull ? 'accent' : 'neutral'}>
                  {paletteColors.length} / {MAX_PALETTE_COLORS}
                </ToolBadge>
                {paletteColors.length > 0 && (
                  <>
                    <CopyButton value={paletteCss} />
                    <ToolButton variant="ghost" size="sm" onClick={() => setPaletteIds([])}>
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>{copy.clearPalette}</span>
                    </ToolButton>
                  </>
                )}
              </div>
            }
          >
            {paletteColors.length === 0 ? (
              <p className="text-xs text-[var(--pt-ink-muted)]">{copy.paletteEmpty}</p>
            ) : (
              <div className="space-y-3">
                <div className="flex h-12 overflow-hidden border border-[var(--pt-border)]">
                  {paletteColors.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setSelected(c)}
                      className="group relative flex-1"
                      style={{ backgroundColor: c.hex }}
                      title={`${c.name} (${c.hex})`}
                    />
                  ))}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {paletteColors.map((c) => (
                    <span
                      key={c.id}
                      className="inline-flex items-center gap-1.5 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2 py-1 text-xs"
                    >
                      <span
                        className="inline-block h-3 w-3 border border-black/20"
                        style={{ backgroundColor: c.hex }}
                      />
                      <span>{c.name}</span>
                      <button
                        type="button"
                        onClick={() => togglePalette(c.id)}
                        className="text-[var(--pt-ink-muted)] hover:text-[var(--pt-danger)]"
                        aria-label={`Remove ${c.name}`}
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
                <ToolField label="CSS Variables">
                  <CodeOutput value={paletteCss} copyable={false} />
                </ToolField>
              </div>
            )}
          </ToolPanel>
        </div>
      </div>
    </div>
  )
}
