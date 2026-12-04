# PaneTool

[English](README.md) | **简体中文** | [日本語](README.ja.md)

**本地优先、支持多套视觉风格切换与按需自定义工具显隐的实用工具箱。**

在线访问：**[panetool.com](https://panetool.com)** · 内置 31 款常用图像、数据、文本与网络工具，100% 在浏览器本地运行。

---

## 多重视觉风格切换

所有风格共享完全一致的布局骨架——切换风格仅替换纸张色板、边框圆角、印章纹饰与字体排版，零布局抖动。每套风格均支持 **浅色**、**深色** 与 **跟随系统** 模式。

| **浮世版画 · Ukiyo-e Press** | **夜猫终端 · ANSI BBS** |
| :---: | :---: |
| ![PaneTool — 浮世版画风格](docs/screenshots/style-ukiyoe.webp) | ![PaneTool — 夜猫终端风格](docs/screenshots/style-ansi-bbs.webp) |
| *楮纸温润质感、见当折角装裱框、切角印章按钮与双细线分割* | *CRT 荧光青扫描线、四角方点终端框、钴蓝 `[方括号]` 按钮与双轨横线* |

内置三套截然不同的视觉世界（第三套 **同人目录** 效果见下方）：

- **浮世版画（Ukiyo-e Press）** — 温润楮纸、靛蓝与朱红墨色、编辑版画衬线排版
- **同人目录（Doujin Catalog）** — 再生新闻纸肌理、硬偏移印刷阴影卡片、虚线裁切线与蓝笔圈注收藏
- **夜猫终端（ANSI BBS）** — CRT 荧光青、四角方点终端框、钴蓝 `[方括号]` 按钮与扫描线质感

> 提示：随时按 `Alt + T` 循环切换视觉风格，按 `Alt + D` 切换深浅模式；也支持通过 URL 参数直接指定主题：`?theme=ukiyoe|doujin|ansi-bbs&mode=light|dark|system`。

---

## 按需自定义工具选择

保持工作台干净专注。在 **外观与设置 → 支持的工具** 中，可按整个分类或单个工具随时开启/关闭，隐藏后的工具会同步从首页目录、侧边栏、收藏列表和 `⌘K` 快速搜索中移除，所有偏好自动保存在本地浏览器。

![PaneTool — 支持的工具显隐管理（同人目录风格）](docs/screenshots/tool-catalog-toggle.webp)
*按分类或单个工具自定义显隐（图示为 **同人目录 · Doujin Catalog** 风格）*

---

## 核心特性

- **100% 纯本地运行** — 哈希计算、JWT 解析、代码 Diff、编解码与二维码生成全部在浏览器本地完成，零数据上传。
- **全局命令面板** — 按下 `⌘K` / `Ctrl + K`，通过名称、编号（如 `A-01`）或中英日关键词瞬间跳转至任意已启用工具。
- **收藏夹与最近访问** — 将高频工具固定到「已收藏」，快速衔接上次工作。
- **三语界面（EN / 简体中文 / 日本語）** — 即时切换界面文案、工具描述与多语言检索关键词。

---

## 内置工具清单（31 款）

| 分区 | 分类 | 工具列表 |
| :--- | :--- | :--- |
| **A** | **图像工坊** | `A-01` 图片压缩器 · `A-02` 图片格式批量转换（PNG / JPEG / WebP / AVIF / BMP / ICO / SVG） · `A-03` 图片尺寸缩放与预设 · `A-04` 图片裁剪与圆形头像 · `A-05` 旋转翻转与圆角留白 · `A-06` 图片滤镜与色彩调节 · `A-07` 图片水印工坊 · `A-08` Favicon 与应用图标生成 · `A-09` 图片取色与配色提取 · `A-10` 图片 EXIF 检测与隐私清除 |
| **B** | **加密与安全** | `B-01` 哈希摘要生成器（MD5 / SHA-1 / SHA-256 / SHA-384 / SHA-512） · `B-02` UUID（v4 / v7）与 NanoID 生成器 · `B-03` 安全令牌与密码生成 · `B-04` JWT 解析与检查器 · `B-05` HMAC 签名生成器 |
| **C** | **编解码与色彩** | `C-01` Base64 / Data URI 编解码器 · `C-02` URL 解析与编解码 · `C-03` 多进制数值转换器（2–36 进制） · `C-04` 色彩转换与 WCAG 对比度 |
| **D** | **数据与对比** | `D-01` JSON 格式化与压缩 · `D-02` JSON ↔ YAML 与 CSV 互转 · `D-03` 文本与代码 Diff 对比 |
| **E** | **网络与运维** | `E-01` Cron 表达式解析器 · `E-02` HTTP 状态码速查表 · `E-03` Chmod 权限计算器 · `E-04` IPv4 / CIDR 子网计算器 |
| **F** | **文本与正则** | `F-01` 正则表达式测试与替换 · `F-02` 命名风格转换与字数统计 · `F-03` URL Slug 与占位文案生成 |
| **G** | **时间与媒体** | `G-01` Unix 时间戳转换器 · `G-02` 矢量二维码生成器（SVG） |

---

## 键盘快捷键

| 快捷键 | 功能 |
| :--- | :--- |
| `⌘K` / `Ctrl + K` | 打开 / 关闭快速搜索面板 |
| `Alt + T` | 循环切换视觉风格 |
| `Alt + D` | 切换浅色 / 深色模式 |
| `Esc` | 关闭快速搜索面板 |

---

## 技术栈

- **框架**：[TanStack Start](https://tanstack.com/start) + [TanStack Router](https://tanstack.com/router)（基于文件系统的路由）
- **界面**：React 19、TypeScript、[Tailwind CSS v4](https://tailwindcss.com/)、[Lucide Icons](https://lucide.dev/)
- **换肤引擎**：基于 CSS 变量（`[data-theme]` 与 `[data-color-mode]`）的纯 CSS 主题系统，多套风格复用同一 DOM 骨架
- **构建与部署**：Vite 8 + Cloudflare Workers（`wrangler`）

---

## 本地开发

需要 **Node.js 22+** 与 **pnpm**。

```bash
# 安装依赖
pnpm install

# 启动本地开发服务器（http://localhost:5539）
pnpm dev

# 构建生产版本
pnpm build

# 预览生产构建
pnpm preview

# 构建并部署到 Cloudflare Workers
pnpm deploy
```

### 目录结构

```text
src/
├── components/
│   ├── catalog/      # 工具目录网格与工具工作区外壳
│   ├── settings/     # 外观风格、语言与工具显隐设置面板
│   ├── shells/       # 所有视觉风格共享的统一 AppShell
│   └── ui/           # 基础组件、CommandPalette 与风格装饰件
├── i18n/             # 英语、简体中文与日语本地化文案
├── routes/           # TanStack Router 文件路由
├── store/            # 基于 localStorage 的收藏、最近访问与工具显隐状态
├── themes/           # 主题注册表、ThemeProvider 与各视觉世界样式表
└── tools/            # 分类定义、工具注册表及 21 款工具实现
```
