# PaneTool

[English](README.md) | **简体中文** | [日本語](README.ja.md)

**100% 浏览器本地运行的隐私优先实用工具箱，支持全局 `⌘V`/拖拽万能入口、五套视觉风格切换、职业场景工具包、本地文件夹直存/监听与图像配方流水线。**

在线访问：**[panetool.com](https://panetool.com)** · 内置 **[10 大分类、318 款免费工具](TOOLS.zh-CN.md)**，涵盖图像、视频、计时、随机抽签、设计生成与常用开发工具。零文件上传，无需注册登录。

---

## 多重视觉风格切换

所有风格保持完全一致的页面布局——切换风格仅替换纸张色板、边框圆角、印章纹饰与字体排版，零布局抖动。每套风格均支持 **浅色**、**深色** 与 **跟随系统** 模式。

![PaneTool — 纸墨手绘风格](docs/screenshots/style-eink.webp)
**纸墨手绘 · E-Ink Sketch** — *点阵墨水屏纸面、手绘双描边轮廓、45° 钢笔斜线阴影与手写体大数字*

| **浮世版画 · Ukiyo-e Press** | **夜猫终端 · ANSI BBS** |
| :---: | :---: |
| ![PaneTool — 浮世版画风格](docs/screenshots/style-ukiyoe.webp) | ![PaneTool — 夜猫终端风格](docs/screenshots/style-ansi-bbs.webp) |
| *楮纸温润质感、见当折角装裱框、切角印章按钮与双细线分割* | *CRT 荧光青扫描线、四角方点终端框、钴蓝 `[方括号]` 按钮与双轨横线* |

内置五套截然不同的视觉世界（默认 **旋钮触感**，下方另附 **同人目录** 预览）：

- **旋钮触感（Nudge Dial，默认）** — 哑光陶瓷/曜石硬件机身、3D 实体触感胶囊按钮、刻度表盘横尺与贴纸徽章
- **纸墨手绘（E-Ink Sketch）** — 点阵墨水屏纸面、手绘双描边轮廓、45° 钢笔斜线阴影与手写体大数字
- **浮世版画（Ukiyo-e Press）** — 温润楮纸、靛蓝与朱红墨色、编辑版画衬线排版
- **同人目录（Doujin Catalog）** — 再生新闻纸肌理、硬偏移印刷阴影卡片、虚线裁切线与蓝笔圈注收藏
- **夜猫终端（ANSI BBS）** — CRT 荧光青、四角方点终端框、钴蓝 `[方括号]` 按钮与扫描线质感

> 提示：随时按 `Alt + T` 循环切换视觉风格，按 `Alt + D` 切换深浅模式；也支持通过链接参数直接指定外观、语言与工具包：`?theme=nudge|eink|ukiyoe|doujin|ansi-bbs&mode=light|dark|system&lang=en|zh-CN|ja&pack=dev|media|design|office|party|ai`。

---

## 万能入口、场景工具包、本地目录批处理与配方流水线

- **全局 `⌘V` 万能粘贴、拖拽智能路由与 `⌘K` 即时计算** — 无需再从 318 款工具里翻找：在任意页面直接按 `⌘V` / `Ctrl + V`（或在 `⌘K` 搜索框中直接输入/粘贴），即可原地 0.05 秒解析 **JWT（含过期状态）、Unix 时间戳、Cron（含未来 3 次触发时间）、HEX/RGB/HSL 色值与 WCAG 对比度、IPv4 CIDR 子网、cURL 转 `fetch()`、URL 参数、JSON、UUID、Base64、HTML 实体、正则字面量与算式**，按 `Enter` 直接复制结果，按 `Tab` 一键带数据跳入对应完整工具。任意页面拖入图片、视频、音频、PDF、数据文件或整个文件夹，自动识别并带文件直达对应工具（自带拖拽区的工具页自动切换为底部非阻塞浮动 Dock，零冲突）。
- **一键切换职业 / 场景工具包（`?pack=...`）** — 不用从 318 款工具里逐个勾选，首页与设置页内置 6 套精选工作台（**开发者 / 自媒体 / 设计前端 / 办公文档 / 活动抽签 / AI 工程**）。点一下即可同步过滤首页、侧边栏和 `⌘K` 搜索（不覆盖你的手动开关），并支持一键复制 `?pack=dev` 等链接分享给对应人群。
- **本地文件夹直存与监听模式（File System Access API）** — 在图像压缩、格式转换、改尺寸、加水印、去 EXIF 与配方流水线中，支持一键「打开本地文件夹」整批载入，或「直接保存到文件夹」写入硬盘 `panetool-output/` 子目录（省去打包下载 ZIP 再解压）；开启「监听文件夹」后，往本地目录丢入新图片每 2 秒自动按当前参数处理落盘（Chrome / Edge 原生支持，其他浏览器自动回退 ZIP 导出）。
- **图像工具接力（免下载重传）** — 在压缩、AI 抠图、转格式、改尺寸、裁剪、加水印、去元数据中处理完图片后，结果区直接点击 **「继续送去 →」**，无缝把当前输出带进下一个工具继续加工。
- **图像配方流水线与分享链接（`/workflows`）** — 把 **缩放/裁切 → 滤镜调色 → 文字水印 → 清空 EXIF 与压缩转格式** 串成一条一键批处理配方，内置公众号配图、小红书 3:4 水印、电商主图、去隐私压缩 4 套现成预设，支持本地文件夹直存/监听，并可将整条步骤编码进 `?recipe=...` 链接纯前端分享复用。

---

## 按需自定义工具选择

保持工作台干净专注。在 **外观与设置 → 支持的工具** 中，可按整个分类或单个工具随时开启/关闭，隐藏后的工具会同步从首页目录、侧边栏、收藏列表和 `⌘K` 快速搜索中移除，所有偏好自动保存在当前浏览器中。

![PaneTool — 支持的工具显隐管理（同人目录风格）](docs/screenshots/tool-catalog-toggle.webp)
*按分类或单个工具自定义显隐（图示为 **同人目录 · Doujin Catalog** 风格）*

---

## 核心特性

- **100% 纯本地运行** — 图片批处理、AI 抠图、图片 OCR、视频转码压缩、计时器、哈希计算与代码比对全部在浏览器本地完成，文件与输入内容绝不上传。
- **免费免登录** — 所有工具打开即用，无账号门槛、无付费墙、无强制水印。
- **全局命令面板与即时计算** — 按下 `⌘K` / `Ctrl + K`，通过名称、编号（如 `A-01`、`V-01`）或中英日关键词瞬间跳转至任意已启用工具，也可直接粘贴结构化文本或输入算式原地出结果。
- **收藏夹与最近访问** — 将高频工具固定到「已收藏」，快速衔接上次工作。
- **三语界面（EN / 简体中文 / 日本語）** — 即时切换界面文案、工具说明、使用指南与多语言检索关键词。

---

## 内置工具清单（318 款）

| 分区 | 分类 | 数量 | 精选代表工具 |
| :--- | :--- | :---: | :--- |
| **A** | [**图像工坊**](TOOLS.zh-CN.md#hall-a) | 48 | `A-01` [图片压缩器](https://panetool.com/tools/image-compressor) · `A-24` [本地 AI 智能抠图](https://panetool.com/tools/image-bg-remover) · `A-25` [本地 OCR](https://panetool.com/tools/image-ocr) · `A-48` [PDF 电子签名](https://panetool.com/tools/pdf-signature) |
| **V** | [**视频工坊**](TOOLS.zh-CN.md#hall-v) | 28 | `V-01` [视频格式转换](https://panetool.com/tools/video-converter) · `V-04` [视频转 GIF](https://panetool.com/tools/video-to-gif) · `V-13` [浏览器录屏](https://panetool.com/tools/screen-recorder) · `V-28` [视频回旋与循环](https://panetool.com/tools/video-boomerang-loop) |
| **R** | [**随机与抽签**](TOOLS.zh-CN.md#hall-r) | 28 | `R-01` [多面骰子](https://panetool.com/tools/dice-roller) · `R-03` [幸运大转盘](https://panetool.com/tools/spin-wheel) · `R-11` [淘汰赛对阵树](https://panetool.com/tools/tournament-bracket-gen) · `R-28` [迷宫与数独生成](https://panetool.com/tools/maze-puzzle-generator) |
| **H** | [**设计与生成**](TOOLS.zh-CN.md#hall-h) | 32 | `H-03` [矢量二维码](https://panetool.com/tools/qr-code) · `H-12` [Tailwind 色阶](https://panetool.com/tools/tailwind-color-shades) · `H-18` [弥散渐变背景](https://panetool.com/tools/css-mesh-gradient) · `H-32` [快速图表生成](https://panetool.com/tools/chart-maker-quick) |
| **G** | [**时间与计时**](TOOLS.zh-CN.md#hall-g) | 30 | `G-01` [Unix 时间戳](https://panetool.com/tools/timestamp) · `G-04` [番茄钟](https://panetool.com/tools/pomodoro-timer) · `G-11` [跨国会议时区规划](https://panetool.com/tools/meeting-timezone-planner) · `G-30` [年度与人生进度](https://panetool.com/tools/life-year-progress) |
| **B** | [**加密与安全**](TOOLS.zh-CN.md#hall-b) | 30 | `B-01` [哈希生成器](https://panetool.com/tools/hash-generator) · `B-04` [JWT 解析器](https://panetool.com/tools/jwt-decoder) · `B-06` [AES-256-GCM 加解密](https://panetool.com/tools/aes-text-cipher) · `B-30` [CSR 生成与解析](https://panetool.com/tools/csr-generator-inspector) |
| **C** | [**编解码与进制**](TOOLS.zh-CN.md#hall-c) | 30 | `C-01` [Base64 编码](https://panetool.com/tools/base64-encoder) · `C-03` [URL 编解码](https://panetool.com/tools/url-parser) · `C-15` [Protobuf 无 Schema 解码](https://panetool.com/tools/protobuf-raw-decoder) · `C-30` [BSON 编解码解剖](https://panetool.com/tools/bson-codec-inspector) |
| **D** | [**数据与对比**](TOOLS.zh-CN.md#hall-d) | 30 | `D-01` [JSON 格式化](https://panetool.com/tools/json-formatter) · `D-03` [文本代码 Diff](https://panetool.com/tools/text-diff) · `D-08` [cURL 转代码](https://panetool.com/tools/curl-to-code) · `D-30` [三方合并解决器](https://panetool.com/tools/three-way-merge-resolver) |
| **E** | [**网络与运维**](TOOLS.zh-CN.md#hall-e) | 31 | `E-01` [Cron 解析器](https://panetool.com/tools/cron-explainer) · `E-04` [IPv4 / CIDR 子网](https://panetool.com/tools/ipv4-subnet) · `E-08` [Docker Run ↔ Compose](https://panetool.com/tools/docker-run-to-compose) · `E-31` [鼠标回报率与双击](https://panetool.com/tools/mouse-polling-doubleclick-test) |
| **F** | [**文本与正则**](TOOLS.zh-CN.md#hall-f) | 31 | `F-01` [正则测试替换](https://panetool.com/tools/regex-tester) · `F-04` [Markdown 编辑器](https://panetool.com/tools/markdown-live-editor) · `F-14` [大模型 Token 估算](https://panetool.com/tools/llm-token-counter) · `F-31` [文字放大器](https://panetool.com/tools/text-magnifier) |

> **[查看全部 318 款工具完整清单 →](TOOLS.zh-CN.md)** · 或直接前往 **[panetool.com](https://panetool.com)** 按 `⌘K` / `Ctrl + K` 实时检索。

---

## 键盘快捷键

| 快捷键 | 功能 |
| :--- | :--- |
| `⌘K` / `Ctrl + K` | 打开 / 关闭快速搜索面板（支持即时解析与算式计算） |
| `⌘V` / `Ctrl + V` | 全局万能粘贴 —— 原地秒解 JWT/时间戳/色值/JSON 等或识别截屏/文件 |
| `拖放文件 / 文件夹` | 智能识别文件类型并带文件直达对应工具 |
| `Tab` *（万能面板 / `⌘K` 内）* | 将已识别内容一键带入首选工具精修 |
| `Alt + T` | 循环切换视觉风格 |
| `Alt + D` | 切换浅色 / 深色模式 |
| `Esc` | 关闭快速搜索或万能面板 |

---

## 联系我们与反馈

如果遇到 Bug、有新工具建议或想联系我们交流使用体验，欢迎扫码或点击链接加入 Telegram 群组：

- **Telegram 群组：** [https://t.me/+i8FQUwBJl6ZmMzdl](https://t.me/+i8FQUwBJl6ZmMzdl)

<img src="public/panetool-qrcode.svg" alt="PaneTool Telegram 群组二维码" width="180" />

