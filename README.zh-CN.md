# PaneTool

[English](README.md) | **简体中文** | [日本語](README.ja.md)

**100% 浏览器本地运行的隐私优先实用工具箱，支持多套视觉风格切换与按需自定义工具显隐。**

在线访问：**[panetool.com](https://panetool.com)** · 内置 **[10 大分类、305 款免费工具](TOOLS.zh-CN.md)**，涵盖图像、视频、计时、随机抽签、设计生成与常用开发工具。零文件上传，无需注册登录。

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

> 提示：随时按 `Alt + T` 循环切换视觉风格，按 `Alt + D` 切换深浅模式；也支持通过链接参数直接指定外观与语言：`?theme=nudge|eink|ukiyoe|doujin|ansi-bbs&mode=light|dark|system&lang=en|zh-CN|ja`。

---

## 按需自定义工具选择

保持工作台干净专注。在 **外观与设置 → 支持的工具** 中，可按整个分类或单个工具随时开启/关闭，隐藏后的工具会同步从首页目录、侧边栏、收藏列表和 `⌘K` 快速搜索中移除，所有偏好自动保存在当前浏览器中。

![PaneTool — 支持的工具显隐管理（同人目录风格）](docs/screenshots/tool-catalog-toggle.webp)
*按分类或单个工具自定义显隐（图示为 **同人目录 · Doujin Catalog** 风格）*

---

## 核心特性

- **100% 纯本地运行** — 图片批处理、AI 抠图、图片 OCR、视频转码压缩、计时器、哈希计算与代码比对全部在浏览器本地完成，文件与输入内容绝不上传。
- **免费免登录** — 所有工具打开即用，无账号门槛、无付费墙、无强制水印。
- **全局命令面板** — 按下 `⌘K` / `Ctrl + K`，通过名称、编号（如 `A-01`、`V-01`）或中英日关键词瞬间跳转至任意已启用工具。
- **收藏夹与最近访问** — 将高频工具固定到「已收藏」，快速衔接上次工作。
- **三语界面（EN / 简体中文 / 日本語）** — 即时切换界面文案、工具说明、使用指南与多语言检索关键词。

---

## 内置工具清单（305 款）

| 分区 | 分类 | 数量 | 精选代表工具 |
| :--- | :--- | :---: | :--- |
| **A** | [**图像工坊**](TOOLS.zh-CN.md#hall-a) | 47 | `A-01` [图片压缩器](https://panetool.com/tools/image-compressor) · `A-24` [本地 AI 智能抠图](https://panetool.com/tools/image-bg-remover) · `A-25` [本地 OCR](https://panetool.com/tools/image-ocr) · `A-47` [AI 足迹清除器](https://panetool.com/tools/ai-footprint-remover) |
| **V** | [**视频工坊**](TOOLS.zh-CN.md#hall-v) | 27 | `V-01` [视频格式转换](https://panetool.com/tools/video-converter) · `V-04` [视频转 GIF](https://panetool.com/tools/video-to-gif) · `V-13` [浏览器录屏](https://panetool.com/tools/screen-recorder) · `V-27` [视频章节打点](https://panetool.com/tools/video-chapter-marker) |
| **R** | [**随机与抽签**](TOOLS.zh-CN.md#hall-r) | 26 | `R-01` [多面骰子](https://panetool.com/tools/dice-roller) · `R-03` [幸运大转盘](https://panetool.com/tools/spin-wheel) · `R-11` [淘汰赛对阵树](https://panetool.com/tools/tournament-bracket-gen) · `R-26` [转瓶子抽签](https://panetool.com/tools/spin-the-bottle-picker) |
| **H** | [**设计与生成**](TOOLS.zh-CN.md#hall-h) | 31 | `H-03` [矢量二维码](https://panetool.com/tools/qr-code) · `H-12` [Tailwind 色阶](https://panetool.com/tools/tailwind-color-shades) · `H-18` [弥散渐变背景](https://panetool.com/tools/css-mesh-gradient) · `H-21` [WCAG 对比度矩阵](https://panetool.com/tools/color-contrast-matrix) |
| **G** | [**时间与计时**](TOOLS.zh-CN.md#hall-g) | 29 | `G-01` [Unix 时间戳](https://panetool.com/tools/timestamp) · `G-04` [番茄钟](https://panetool.com/tools/pomodoro-timer) · `G-11` [跨国会议时区规划](https://panetool.com/tools/meeting-timezone-planner) · `G-29` [全球市场开闭市](https://panetool.com/tools/market-hours-clock) |
| **B** | [**加密与安全**](TOOLS.zh-CN.md#hall-b) | 29 | `B-01` [哈希生成器](https://panetool.com/tools/hash-generator) · `B-04` [JWT 解析器](https://panetool.com/tools/jwt-decoder) · `B-06` [AES-256-GCM 加解密](https://panetool.com/tools/aes-text-cipher) · `B-29` [ECDH 密钥协商](https://panetool.com/tools/ecdh-key-exchange-lab) |
| **C** | [**编解码与进制**](TOOLS.zh-CN.md#hall-c) | 29 | `C-01` [Base64 编码](https://panetool.com/tools/base64-encoder) · `C-03` [URL 编解码](https://panetool.com/tools/url-parser) · `C-15` [Protobuf 无 Schema 解码](https://panetool.com/tools/protobuf-raw-decoder) · `C-29` [Bech32 编解码](https://panetool.com/tools/bech32-codec-lab) |
| **D** | [**数据与对比**](TOOLS.zh-CN.md#hall-d) | 29 | `D-01` [JSON 格式化](https://panetool.com/tools/json-formatter) · `D-03` [文本代码 Diff](https://panetool.com/tools/text-diff) · `D-08` [cURL 转代码](https://panetool.com/tools/curl-to-code) · `D-29` [回归与曲线拟合](https://panetool.com/tools/regression-correlation-lab) |
| **E** | [**网络与运维**](TOOLS.zh-CN.md#hall-e) | 29 | `E-01` [Cron 解析器](https://panetool.com/tools/cron-explainer) · `E-04` [IPv4 / CIDR 子网](https://panetool.com/tools/ipv4-subnet) · `E-08` [Docker Run ↔ Compose](https://panetool.com/tools/docker-run-to-compose) · `E-29` [SLA 与 SLO 预算](https://panetool.com/tools/sla-slo-budget-calculator) |
| **F** | [**文本与正则**](TOOLS.zh-CN.md#hall-f) | 29 | `F-01` [正则测试替换](https://panetool.com/tools/regex-tester) · `F-04` [Markdown 编辑器](https://panetool.com/tools/markdown-live-editor) · `F-14` [大模型 Token 估算](https://panetool.com/tools/llm-token-counter) · `F-29` [ICU 国际化实验室](https://panetool.com/tools/icu-messageformat-lab) |

> **[查看全部 305 款工具完整清单 →](TOOLS.zh-CN.md)** · 或直接前往 **[panetool.com](https://panetool.com)** 按 `⌘K` / `Ctrl + K` 实时检索。

---

## 键盘快捷键

| 快捷键 | 功能 |
| :--- | :--- |
| `⌘K` / `Ctrl + K` | 打开 / 关闭快速搜索面板 |
| `Alt + T` | 循环切换视觉风格 |
| `Alt + D` | 切换浅色 / 深色模式 |
| `Esc` | 关闭快速搜索面板 |

---

## 联系我们与反馈

如果遇到 Bug、有新工具建议或想联系我们交流使用体验，欢迎扫码或点击链接加入 Telegram 群组：

- **Telegram 群组：** [https://t.me/+i8FQUwBJl6ZmMzdl](https://t.me/+i8FQUwBJl6ZmMzdl)

<img src="public/panetool-qrcode.svg" alt="PaneTool Telegram 群组二维码" width="180" />

