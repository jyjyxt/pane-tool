<div align="center">

<img src="public/favicon.svg" alt="PaneTool" width="68" height="68" />

# PaneTool

**318 款 100% 浏览器本地运行的日常实用工具 —— 零上传、免登录、五套截然不同的视觉世界。**

<p>
  <a href="https://panetool.com/?lang=zh-CN"><img src="https://img.shields.io/badge/%E5%9C%A8%E7%BA%BF%E4%BD%BF%E7%94%A8-panetool.com-E11D48?style=flat-square" alt="在线访问 panetool.com" /></a>
  <img src="https://img.shields.io/badge/%E5%85%8D%E8%B4%B9%E5%B7%A5%E5%85%B7-318%20%E6%AC%BE-18181B?style=flat-square" alt="318 款免费工具" />
  <img src="https://img.shields.io/badge/%E9%9A%90%E7%A7%81%E4%BC%98%E5%85%88-100%25%20%E6%9C%AC%E5%9C%B0%20%C2%B7%20%E9%9B%B6%E4%B8%8A%E4%BC%A0-059669?style=flat-square" alt="100% 本地零上传" />
  <img src="https://img.shields.io/badge/%E8%A7%86%E8%A7%89%E9%A3%8E%E6%A0%BC-5%20%E5%A5%97%E5%88%87%E6%8D%A2-2563EB?style=flat-square" alt="5 套视觉风格" />
  <a href="LICENSE"><img src="https://img.shields.io/badge/%E5%BC%80%E6%BA%90%E5%8D%8F%E8%AE%AE-MIT-7C3AED?style=flat-square" alt="MIT 开源协议" /></a>
</p>

<p>
  <a href="https://panetool.com/?lang=zh-CN"><strong>立即打开 PaneTool →</strong></a>
  &nbsp;·&nbsp;
  <a href="https://panetool.com/workflows?lang=zh-CN"><strong>图像配方流水线</strong></a>
  &nbsp;·&nbsp;
  <a href="TOOLS.zh-CN.md"><strong>全部 318 款工具</strong></a>
  &nbsp;·&nbsp;
  <a href="https://t.me/+i8FQUwBJl6ZmMzdl"><strong>Telegram 交流群</strong></a>
</p>

<p>
  <a href="README.md">English</a> &nbsp;|&nbsp; <strong>简体中文</strong> &nbsp;|&nbsp; <a href="README.ja.md">日本語</a>
</p>

<br />

<a href="https://panetool.com/?theme=nudge&mode=dark&lang=zh-CN">
  <img src="docs/screenshots/hero-nudge-dark-zh.webp" alt="PaneTool — 旋钮触感深色模式首页、万能入口与 318 款纯本地工具" width="100%" />
</a>

*默认 **旋钮触感（深色）** —— 哑光曜石硬件机身、实时刻度表盘时钟、万能入口条与 318 款开箱即用本地工具。*

</div>

---

## 为什么选择 PaneTool？

大多数在线工具站要么强制上传隐私文件、布满弹窗广告，要么排队限速、加水印逼你开会员，做完一步还得下载再重传到下一个网站。PaneTool 把一整套干净、高速、零上传的日常工作台装进一个标签页里。

| | 传统在线工具站 | **PaneTool** |
| :--- | :--- | :--- |
| **隐私安全** | 文件与密钥需上传至远端服务器 | **100% 浏览器本地处理**，零文件上传 |
| **使用门槛** | 强迫注册、限大小、排队、收费去水印 | **永久免费免登录**，无强制水印 |
| **操作效率** | 每次都要翻收藏夹或逐个搜工具 | **任意页面 `⌘V` 粘贴或拖放文件**，原地出结果或带文件直达 |
| **批量与串联** | 下 ZIP → 解压 → 再传给下一个工具 | **工具接力、本地文件夹直存 / 2 秒监听自动落盘、配方流水线** |
| **界面体验** | 千篇一律的杂乱广告卡片 | **5 套零布局抖动的质感视觉世界** + 浅色 / 深色 / 跟随系统 |

---

## ⚡ 随时 `⌘V` 粘贴或拖放文件 —— 免找工具，原地出结果

高频小任务不再需要翻找 318 个工具。

- **原地 0.05 秒即时解析（任意页面按 `⌘V` 或在 `⌘K` 内输入/粘贴）** —— 自动识别 **JWT（含过期状态与载荷）**、**Unix 时间戳**、**Cron 表达式（自动算未来 3 次触发时间）**、**HEX / RGB / HSL 色值（带色块与黑白 WCAG 对比度）**、**IPv4 CIDR 子网**、**cURL 转 `fetch()`**、**URL 参数**、**JSON**、**UUID**、**Base64**、**HTML 实体**、**正则字面量**与**算式**。按 `Enter` 直接复制结果，按 `Tab` 一键带数据进入完整工具精修。
- **文件与文件夹智能路由** —— 直接把图片、HEIC、SVG、视频、音频、PDF、JSON/CSV/SQL/Markdown 文件甚至**整个文件夹**拖到页面上，自动识别并带文件直达最匹配的工具。自带拖拽区的工具页会自动切换为底部非阻塞浮动 Dock，完全不干扰原工具操作。
- **桌面应用（PWA）、系统右键「打开方式」与地址栏直达** —— 可一键安装为支持离线运行的独立桌面/手机应用，解锁 **Finder / 资源管理器右键 → 打开方式 → PaneTool**、**手机系统分享菜单 → PaneTool**（本地 Service Worker 截获，零上传），以及浏览器地址栏 **OpenSearch 快捷词**（输入 `panetool.com` 按 `Tab` 直接秒搜或秒算）。

<div align="center">
  <img src="docs/screenshots/omni-instant.webp" alt="PaneTool 万能粘贴实时解析 JWT 弹窗效果" width="100%" />
  <br />
  <sub><em>在任意页面按 <code>⌘V</code>（或点击首页「点一下立试」按钮），无需跳转页面即可原地解码并一键送入对应工具。</em></sub>
</div>

---

## 🎨 五套截然不同的视觉世界，切换零抖动

所有视觉风格共享完全一致的页面骨架——切换风格只替换纸张质感、边框圆角、印章纹饰与排版字体，零布局跳动。每套风格均支持 **浅色**、**深色** 与 **跟随系统**（随时按 `Alt + T` 切风格，`Alt + D` 切深浅色）。

| **纸墨手绘 · E-Ink Sketch** | **浮世版画 · Ukiyo-e Press** |
| :---: | :---: |
| [![纸墨手绘风格](docs/screenshots/style-eink.webp)](https://panetool.com/?theme=eink&mode=light&lang=zh-CN) | [![浮世版画风格](docs/screenshots/style-ukiyoe.webp)](https://panetool.com/?theme=ukiyoe&mode=light&lang=zh-CN) |
| *点阵墨水屏纸面、手绘双描边轮廓与手写体大数字* · [**在线体验 →**](https://panetool.com/?theme=eink&mode=light&lang=zh-CN) | *温润楮纸肌理、见当折角装裱框、靛蓝与朱红墨色* · [**在线体验 →**](https://panetool.com/?theme=ukiyoe&mode=light&lang=zh-CN) |

| **夜猫终端 · ANSI BBS** | **同人目录 · Doujin Catalog** |
| :---: | :---: |
| [![夜猫终端风格](docs/screenshots/style-ansi-bbs.webp)](https://panetool.com/?theme=ansi-bbs&mode=dark&lang=zh-CN) | [![同人目录风格](docs/screenshots/tool-catalog-toggle.webp)](https://panetool.com/?theme=doujin&mode=light&lang=zh-CN) |
| *CRT 荧光青扫描线、四角方点终端框与钴蓝 `[方括号]` 按钮* · [**在线体验 →**](https://panetool.com/?theme=ansi-bbs&mode=dark&lang=zh-CN) | *再生新闻纸质感、硬偏移印刷卡片与虚线裁切线* · [**在线体验 →**](https://panetool.com/?theme=doujin&mode=light&lang=zh-CN) |

> **默认风格：** [**旋钮触感 · Nudge Dial**](https://panetool.com/?theme=nudge&mode=dark&lang=zh-CN)（见顶部主图）—— 哑光陶瓷/曜石硬件机身、3D 实体触感胶囊与刻度表盘。

---

## 🔗 图像配方流水线、本地文件夹监听与工具接力

不是单张演示玩具，而是真正能扛起日常批处理的本地工作台。

<div align="center">
  <a href="https://panetool.com/workflows?theme=nudge&mode=dark&lang=zh-CN">
    <img src="docs/screenshots/workflows-pipeline.webp" alt="PaneTool 图像配方流水线、本地目录监听与配方分享链接" width="100%" />
  </a>
  <br />
  <sub><em><a href="https://panetool.com/workflows?lang=zh-CN"><strong>图像配方流水线 (/workflows)</strong></a> —— 多步一键批处理、本地文件夹自动监听落盘，并可生成纯前端 <code>?recipe=</code> 链接分享复用。</em></sub>
</div>

- **多步图像配方与分享链接（`/workflows`）** —— 把 **缩放 / 裁切 → 滤镜调色 → 文字水印 → 清空 EXIF 与压缩转格式** 串成一条一键批处理配方，内置公众号配图、小红书 3:4 水印、电商主图、去隐私压缩 4 套预设，并可将整条步骤编码进 `?recipe=...` 链接直接分享。
- **本地文件夹直存与 2 秒监听模式** —— Chrome / Edge 支持直接打开本地文件夹整批处理并直写硬盘 `panetool-output/`（省去打包 ZIP 再解压）；开启 **监听文件夹** 后，往目录丢入新图片每 2 秒自动处理落盘（其他浏览器自动回退 ZIP 导出）。
- **工具接力免下载重传** —— 在压缩、AI 抠图、转格式、改尺寸、裁剪、加水印、去元数据完成后，结果区点 **「继续送去 →」** 即可无缝带入下一个工具继续加工。

---

## 🧰 一键职业场景工具包 & 自定义精简目录

不用从 318 款工具里逐个勾选——点一下即可切换到对应职业工作台（同步过滤首页、侧边栏与 `⌘K`，不覆盖你的手动开关），也可随时在 **外观与设置 → 支持的工具** 按分类或单个工具自由开关显隐。

| 场景工具包 | 精选覆盖 | 一键直达 |
| :--- | :--- | :--- |
| **开发者** | JSON、JWT、Diff、正则、Cron、CIDR、cURL、SQL、Base64 | [**panetool.com/?pack=dev**](https://panetool.com/?pack=dev&lang=zh-CN) |
| **自媒体 / 创作** | 图视频压缩、AI 抠图、视频转 GIF、加水印、音频剪辑 | [**panetool.com/?pack=media**](https://panetool.com/?pack=media&lang=zh-CN) |
| **设计 / 前端** | Tailwind 色阶、弥散渐变、SVG 优化、对比度矩阵、二维码 | [**panetool.com/?pack=design**](https://panetool.com/?pack=design&lang=zh-CN) |
| **办公 / PDF** | PDF 电子签名/合拆/加水印、本地 OCR、时间戳、跨国时区 | [**panetool.com/?pack=office**](https://panetool.com/?pack=office&lang=zh-CN) |
| **活动 / 抽签** | 幸运大转盘、多面骰子、淘汰赛对阵树、分组、计时器 | [**panetool.com/?pack=party**](https://panetool.com/?pack=party&lang=zh-CN) |
| **AI 工程** | Token 估算、JSONL 校验、AI 图片 Prompt 探针、OCR、抠图 | [**panetool.com/?pack=ai**](https://panetool.com/?pack=ai&lang=zh-CN) |

---

## 📦 10 大分区 · 318 款免费本地工具

涵盖 **硬件加速视频转码压缩**（自动兼容回退）、**本地 AI 智能抠图**、**本地图片 OCR** 与 **全套 PDF 合并/拆分/水印/电子签名**，全部零上传运行。

| 分区 | 分类 | 数量 | 精选代表工具 |
| :--- | :--- | :---: | :--- |
| **A** | [**图像与 PDF**](TOOLS.zh-CN.md#hall-a) | 48 | `A-01` [图片压缩器](https://panetool.com/tools/image-compressor) · `A-24` [本地 AI 抠图](https://panetool.com/tools/image-bg-remover) · `A-25` [本地 OCR](https://panetool.com/tools/image-ocr) · `A-48` [PDF 电子签名](https://panetool.com/tools/pdf-signature) |
| **V** | [**视频与音频**](TOOLS.zh-CN.md#hall-v) | 28 | `V-01` [视频格式转换](https://panetool.com/tools/video-converter) · `V-04` [视频转 GIF](https://panetool.com/tools/video-to-gif) · `V-13` [浏览器录屏](https://panetool.com/tools/screen-recorder) · `V-28` [视频回旋循环](https://panetool.com/tools/video-boomerang-loop) |
| **R** | [**随机与抽签**](TOOLS.zh-CN.md#hall-r) | 28 | `R-01` [多面骰子](https://panetool.com/tools/dice-roller) · `R-03` [幸运大转盘](https://panetool.com/tools/spin-wheel) · `R-11` [淘汰赛对阵树](https://panetool.com/tools/tournament-bracket-gen) · `R-28` [迷宫与数独](https://panetool.com/tools/maze-puzzle-generator) |
| **H** | [**设计与生成**](TOOLS.zh-CN.md#hall-h) | 32 | `H-03` [矢量二维码](https://panetool.com/tools/qr-code) · `H-12` [Tailwind 色阶](https://panetool.com/tools/tailwind-color-shades) · `H-18` [弥散渐变](https://panetool.com/tools/css-mesh-gradient) · `H-32` [快速图表](https://panetool.com/tools/chart-maker-quick) |
| **G** | [**时间与计时**](TOOLS.zh-CN.md#hall-g) | 30 | `G-01` [Unix 时间戳](https://panetool.com/tools/timestamp) · `G-04` [番茄钟](https://panetool.com/tools/pomodoro-timer) · `G-11` [跨国时区规划](https://panetool.com/tools/meeting-timezone-planner) · `G-30` [年度进度](https://panetool.com/tools/life-year-progress) |
| **B** | [**加密与安全**](TOOLS.zh-CN.md#hall-b) | 30 | `B-01` [哈希生成器](https://panetool.com/tools/hash-generator) · `B-04` [JWT 解析器](https://panetool.com/tools/jwt-decoder) · `B-06` [AES-256-GCM](https://panetool.com/tools/aes-text-cipher) · `B-30` [CSR 解析](https://panetool.com/tools/csr-generator-inspector) |
| **C** | [**编解码与进制**](TOOLS.zh-CN.md#hall-c) | 30 | `C-01` [Base64 编码](https://panetool.com/tools/base64-encoder) · `C-03` [URL 解析](https://panetool.com/tools/url-parser) · `C-15` [Protobuf 解码](https://panetool.com/tools/protobuf-raw-decoder) · `C-30` [BSON 解剖](https://panetool.com/tools/bson-codec-inspector) |
| **D** | [**数据与对比**](TOOLS.zh-CN.md#hall-d) | 30 | `D-01` [JSON 格式化](https://panetool.com/tools/json-formatter) · `D-03` [文本代码 Diff](https://panetool.com/tools/text-diff) · `D-08` [cURL 转代码](https://panetool.com/tools/curl-to-code) · `D-30` [三方合并](https://panetool.com/tools/three-way-merge-resolver) |
| **E** | [**网络与运维**](TOOLS.zh-CN.md#hall-e) | 31 | `E-01` [Cron 解析器](https://panetool.com/tools/cron-explainer) · `E-04` [IPv4 / CIDR](https://panetool.com/tools/ipv4-subnet) · `E-08` [Docker Compose](https://panetool.com/tools/docker-run-to-compose) · `E-31` [鼠标回报率](https://panetool.com/tools/mouse-polling-doubleclick-test) |
| **F** | [**文本与正则**](TOOLS.zh-CN.md#hall-f) | 31 | `F-01` [正则测试替换](https://panetool.com/tools/regex-tester) · `F-04` [Markdown 编辑](https://panetool.com/tools/markdown-live-editor) · `F-14` [Token 估算](https://panetool.com/tools/llm-token-counter) · `F-31` [文字放大器](https://panetool.com/tools/text-magnifier) |

> **[查看全部 318 款工具完整目录 →](TOOLS.zh-CN.md)** · 内置 **English / 简体中文 / 日本語** 三语界面与实时多语言搜索。

---

## ⌨️ 键盘快捷键

| 快捷键 | 功能 |
| :--- | :--- |
| `⌘K` / `Ctrl + K` | 打开快速搜索面板（支持工具搜索、即时解析与算式计算） |
| `⌘V` / `Ctrl + V` | 全局万能粘贴 —— 原地秒解 JWT / 时间戳 / 色值 / JSON 或识别截屏与文件 |
| `拖放文件 / 文件夹` | 智能识别文件类型并带文件直达对应工具 |
| `Tab` *（万能面板 / `⌘K` 内）* | 将已识别内容一键带入首选工具精修 |
| `Alt + T` | 循环切换 5 套视觉风格 |
| `Alt + D` | 切换浅色 / 深色模式 |
| `Esc` | 关闭搜索或万能面板 |

---

## 💬 交流与反馈

如果遇到 Bug、有新工具想法，或想分享你的使用配方，欢迎扫码或点击加入 Telegram 群组：

- **Telegram 群组：** [https://t.me/+i8FQUwBJl6ZmMzdl](https://t.me/+i8FQUwBJl6ZmMzdl)

<img src="public/panetool-qrcode.svg" alt="PaneTool Telegram 群组二维码" width="160" />

---

## 📄 开源协议

本项目基于 [MIT License](LICENSE) 开源。
