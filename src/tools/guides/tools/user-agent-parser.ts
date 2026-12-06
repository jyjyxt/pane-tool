import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  "en": {
    "summary": "Dissects User-Agent headers into browser name/version, rendering engine, OS, device class, architecture, and bot detection alongside live local viewport metrics.",
    "specs": [
      {
        "label": "Parsed Fields",
        "value": "Browser, rendering engine, OS, device class, CPU arch & bot flag"
      },
      {
        "label": "Live Client Info",
        "value": "Viewport resolution, pixel ratio (DPR), CPU cores & language"
      },
      {
        "label": "Built-in Samples",
        "value": "Quick presets for Chrome, iOS Safari, Googlebot & WeChat"
      },
      {
        "label": "Privacy",
        "value": "100% client-side inspection with zero external tracking"
      }
    ]
  },
  "zh-CN": {
    "summary": "快速拆解 HTTP User-Agent 字符串中的浏览器版本、渲染引擎、系统平台、移动端/桌面端及爬虫特征，同时读取当前设备视口与 DPR。",
    "specs": [
      {
        "label": "解析维度",
        "value": "浏览器版本、渲染内核、操作系统、设备类别、CPU 架构与爬虫标识"
      },
      {
        "label": "本机探测",
        "value": "实时显示视口宽高、像素比 DPR、逻辑核心数与首选语言"
      },
      {
        "label": "典型样本",
        "value": "内置 macOS Chrome、iPhone Safari、Googlebot、微信内置浏览器示例"
      },
      {
        "label": "隐私安全",
        "value": "纯本地解析，不上报任何设备指纹数据"
      }
    ]
  },
  "ja": {
    "summary": "User-Agent 文字列のブラウザ・レンダリングエンジン・OS・ボット有無を解析し、現在のビューポートや DPR も一覧表示します。",
    "specs": [
      {
        "label": "解析項目",
        "value": "ブラウザ・エンジン・OS・デバイス種別・CPU・ボット判定"
      },
      {
        "label": "端末情報",
        "value": "ビューポート、DPR、論理コア数、優先言語"
      },
      {
        "label": "サンプル",
        "value": "Chrome・iOS Safari・Googlebot・WeChat の代表例を収録"
      },
      {
        "label": "プライバシー",
        "value": "100% クライアント完結・外部送信なし"
      }
    ]
  }
}

export default guide
