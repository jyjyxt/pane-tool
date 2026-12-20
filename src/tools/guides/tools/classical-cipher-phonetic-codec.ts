import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Encode, decode, analyze, and speak classical ciphers, ICAO NATO phonetic spelling, and Grade-1 Unicode Braille completely offline in your browser. Crack Caesar shifts automatically with English Chi-Squared frequency analysis, visualize Vigenère/Beaufort/Affine keystreams and Rail Fence zigzags, spell ambiguous serial numbers over the phone with voice dictation, and inspect or compose 6-dot Braille cells interactively.',
    specs: [
      {
        label: 'Caesar, ROT5/13/18/47 & Chi-Squared Auto-Cracker',
        value:
          'Interactive 0–25 Caesar shift slider plus ROT13, ROT5 (digits), ROT18, and ROT47 (printable ASCII 33–126) with case preservation, 26-shift brute-force ranking via English letter frequency Chi-Squared scoring, and live A–Z frequency comparison chart',
      },
      {
        label: 'Vigenère, Beaufort, Atbash, Affine & Rail Fence',
        value:
          'Bidirectional classical cipher workbench with coprime validation and modular inverse display for Affine (a·x + b mod 26), foreign-character keep/strip mode, aligned plaintext/keystream/ciphertext mapping ribbon, and 2D Rail Fence zigzag matrix preview (2–12 rails)',
      },
      {
        label: 'Bidirectional ICAO NATO Phonetic & Voice Readout',
        value:
          'Converts text to official ICAO code words (Alfa–Zulu, Fower/Fife/Ait/Niner digits, punctuation) and decodes phonetic phrases back to text, featuring ambiguity badges for 0 vs O and 1 vs I vs l, local Web Speech read-aloud with rate control, and a printable ICAO + Morse reference table',
      },
      {
        label: 'Grade-1 Unicode Braille (⠀–⠿) & 6-Dot Cell Builder',
        value:
          'Bidirectional Text ↔ Unicode Braille supporting letters a–z, capital indicator (⠠), number sign (⠼) with digits 0–9, and punctuation, paired with a per-cell 6-dot inspector and clickable dot-matrix character composer',
      },
    ],
    steps: [
      'Choose one of the four workbench modes: Caesar/ROT, Classical Ciphers, NATO Phonetic, or Unicode Braille.',
      'Paste your text or load a localized sample preset, then configure shift, cipher keyword/rails, or encode/decode direction.',
      'Inspect live cryptanalysis charts (Chi-Squared ranking, A–Z frequency bars, keystream/zigzag matrices, phonetic ambiguity tiles, or 6-dot Braille cells) and click any row or cell to interact.',
      'Swap input and output to verify round-trips, copy the result, play ICAO voice dictation, or export as a .txt file.',
    ],
    note: 'Classical ciphers (Caesar, Vigenère, Beaufort, Atbash, Affine, Rail Fence) are for learning, puzzles, and historical exploration — never use them to protect sensitive credentials or real secrets.',
  },
  'zh-CN': {
    summary:
      '纯浏览器本地运行的古典密码、北约音标与 Unicode 盲文全能编解码工坊。内置基于英文词频卡方检验（Chi-Squared）的凯撒自动破译器与 A–Z 词频对照图，支持维吉尼亚、博福特、阿特巴希、仿射密码与栅栏密码的逐位/锯齿可视化预览，并提供适合电话报读序列号的 ICAO 北约音标双向转换、本地语音朗读及交互式六点盲文矩阵。',
    specs: [
      {
        label: '凯撒密码、ROT 家族与卡方自动破译',
        value:
          '支持 0–25 偏移滑块与 ROT13、ROT5（数字）、ROT18、ROT47（ASCII 33–126），保留大小写与标点；内置 26 组全偏移卡方检验自动破译、置信度评估、可点击暴力枚举表及 A–Z 字母频率对比柱状图',
      },
      {
        label: '维吉尼亚、博福特、阿特巴希、仿射与栅栏密码',
        value:
          '支持 5 种经典古典密码双向加解密，仿射密码自动校验系数 a 与 26 互素并计算模逆元；支持保留或剔除非字母字符，并实时展示明文/密钥流/密文对齐映射与 2–12 轨栅栏锯齿矩阵',
      },
      {
        label: 'ICAO 北约音标双向转换与本地语音报读',
        value:
          '支持文本与官方 ICAO 音标（Alfa–Zulu、Fower/Fife/Ait/Niner 数字及标点）双向互转，为 0/O、1/I/l 及大小写提供清晰易混徽章；内置浏览器本地 Speech Synthesis 语音朗读与调速，并附带可复制/打印的 ICAO + 摩斯码速查表',
      },
      {
        label: '一级 Unicode 盲文（⠀–⠿）与六点交互拼字器',
        value:
          '支持文本与 Unicode 盲文双向编解码（涵盖 a–z、大写引导符 ⠠、数字符号 ⠼ + 0–9 及常用标点），提供逐格六点盲文检查器与可点击点阵拼字面板',
      },
    ],
    steps: [
      '在顶部工作台切换凯撒/ROT、古典密码、北约音标或 Unicode 盲文四个模式。',
      '输入文本或加载内置示例预设，按需调整偏移量、密钥、栅栏行数或加解密方向。',
      '查看实时可视化面板（卡方破译排行、A–Z 词频柱图、密钥流/栅栏矩阵、易混字符卡片或六点盲文点阵），点击条目即可直接应用或交互。',
      '可一键互换输入输出验证可逆性、复制结果、启用北约音标语音朗读或下载为 .txt 文本。',
    ],
    note: '古典密码仅适用于教学、解谜与趣味编码，请勿用于保护真实敏感数据或密码；安全加密请使用现代 AES 等算法。',
  },
  ja: {
    summary:
      '古典暗号・ICAO NATO フォネティックコード・Grade-1 Unicode 点字をすべてブラウザ内ローカルで変換・解析・音声読み上げできるワークベンチです。英語文字頻度のカイ二乗検定によるシーザー暗号自動解読、ヴィジュネル／ボーフォート／アフィン／レールフェンスの可視化プレビュー、電話口で紛らわしい英数字を伝える NATO 音声読み上げ、対話型6点点字セルビルダーを一つの画面に統合しました。',
    specs: [
      {
        label: 'シーザー暗号・ROT5/13/18/47＆カイ二乗自動解読',
        value:
          '0〜25 のシフトスライダーと ROT13 / ROT5 / ROT18 / ROT47（印字可能 ASCII 33–126）に対応。英語文字頻度とのカイ二乗検定で全26シフトを自動採点し、信頼度バッジ・クリック可能な総当たり表・A–Z 頻度比較チャートを表示',
      },
      {
        label: 'ヴィジュネル・ボーフォート・アトバシュ・アフィン・レールフェンス',
        value:
          '5種の古典暗号の暗号化・復号に対応。アフィン暗号の互いに素チェックとモジュラ逆元表示、非英字の保持／除去切替、平文・鍵ストリーム・暗号文の対応リボン、2〜12段のレールフェンスジグザグ行列プレビューを搭載',
      },
      {
        label: '双方向 ICAO NATO フォネティック＆音声読み上げ',
        value:
          'テキスト⇔ICAO コードワード（Alfa〜Zulu、Fower/Fife/Ait/Niner、記号）の双方向変換に対応。0 と O、1 と I と l の識別バッジ、ブラウザローカルの音声読み上げ（速度調整可）、コピー・印刷対応の ICAO＋モールス対照表を収録',
      },
      {
        label: 'Unicode 点字（⠀–⠿）双方向変換＆6点セルビルダー',
        value:
          '英字 a–z、大文字前置符（⠠）、数符（⠼）＋数字 0–9、主要記号の双方向変換に対応。文字ごとの6点マトリクス確認ビューと、点をクリックして点字を組み立てられる対話型ビルダーを内蔵',
      },
    ],
    steps: [
      '上部のタブから「シーザー＆ROT」「古典暗号」「NATO フォネティック」「Unicode 点字」を選択します。',
      'テキストを入力またはプリセットを読み込み、シフト量・鍵語・レール数・変換方向を設定します。',
      'カイ二乗解読ランキング、A–Z 頻度チャート、鍵ストリーム／レール行列、識別タイル、6点点字マトリクスを確認し、行やセルをクリックして操作できます。',
      '入力と出力の入れ替えで往復変換を確認し、コピー・音声読み上げ・.txt ダウンロードで出力を活用します。',
    ],
    note: '古典暗号は学習・パズル・歴史的暗号の理解を目的としています。機密情報やパスワードの保護には使用しないでください。',
  },
}

export default guide
