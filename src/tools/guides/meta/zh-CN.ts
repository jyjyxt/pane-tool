import type { GuideMetaBundle } from '../types'

export const ZH_CN_GUIDE_META: GuideMetaBundle = {
  labels: {
    capabilitiesEyebrow: "能力速览",
    capabilitiesTitle: "核心规格",
    howToEyebrow: "使用说明",
    howToTitle: "操作步骤",
    faqEyebrow: "常见问题",
    faqTitle: "实用解答",
    categoryCapabilitiesEyebrow: "套件概览",
    categoryCapabilitiesTitle: "本类能力速览",
    noteLabel: "提示",
  },
  categories: {
    images: {
      summary: "浏览器原生图片工具套件，覆盖体积压缩、批量格式转换、尺寸缩放、裁剪、滤镜调色、水印、OCR、AI 抠图、Favicon 打包、取色与 EXIF 隐私清除。",
      specs: [
        {
          label: "支持格式",
          value: "PNG、JPEG、WebP、AVIF、BMP、SVG、ICO",
        },
        {
          label: "处理引擎",
          value: "100% 浏览器 Canvas 与 Web 原生接口",
        },
        {
          label: "输出品质",
          value: "原始分辨率、支持批量导出、无水印",
        },
        {
          label: "隐私安全",
          value: "零服务器上传，图片始终留在本地设备",
        },
      ],
    },
    videos: {
      summary: "本地优先视频工具套件，优先调用 WebCodecs 硬件加速并自动回退至 FFmpeg.wasm，兼顾极速处理与广泛容器兼容。",
      specs: [
        {
          label: "封装格式",
          value: "MP4、WebM、MOV、MKV、AVI、GIF 及音轨",
        },
        {
          label: "双引擎架构",
          value: "WebCodecs（Mediabunny）+ FFmpeg.wasm 自动回退",
        },
        {
          label: "核心能力",
          value: "转格式、压体积、抽帧 ZIP、转 GIF、剪辑、裁剪、提音频",
        },
        {
          label: "隐私安全",
          value: "100% 浏览器本地处理，无排队与上传限制",
        },
      ],
    },
    random: {
      summary: "基于 Web Crypto 密码学真随机算法的互动抽签与概率工具，覆盖多面骰子、抛硬币、大转盘、名单抽奖、随机分组、扑克发牌、求签决策、随机数、彩票选号与抽卡模拟。",
      specs: [
        {
          label: "随机算法",
          value: "Web Crypto CSPRNG + 拒绝采样，无取模偏差",
        },
        {
          label: "互动体验",
          value: "TRPG 骰子表达式、硬币翻转、SVG 大转盘与扑克牌靴",
        },
        {
          label: "数值概率",
          value: "均匀/正态随机数、多国彩票规则、万次抽卡蒙特卡洛模拟",
        },
        {
          label: "音效大屏",
          value: "离线 Web Audio 合成音效，大转盘支持全屏演示",
        },
      ],
    },
    generators: {
      summary: "设计与开发生成工具套件，涵盖和谐随机配色板、WCAG 色彩转换、高清 SVG 二维码、自定义 Schema 模拟测试数据、随机词汇/Emoji 以及随机日期与球面经纬度。",
      specs: [
        {
          label: "色彩与码",
          value: "和谐配色生成、HEX/RGB/HSL/CMYK 对比度校验、矢量二维码",
        },
        {
          label: "模拟数据",
          value: "自定义字段批量生成 JSON、CSV、SQL INSERT 与 Markdown 表格",
        },
        {
          label: "创意坐标",
          value: "中英文灵感词、易混字符过滤、分类 Emoji、日期与地理坐标",
        },
        {
          label: "运行方式",
          value: "100% 纯本地运行，一键复制与文件导出",
        },
      ],
    },
    crypto: {
      summary: "基于浏览器 Web Crypto API 的本地加密与安全工具集，支持多算法哈希、UUID/NanoID、强密码生成、JWT 解析与 HMAC 签名。",
      specs: [
        {
          label: "支持算法",
          value: "MD5、SHA-1/256/384/512、HMAC、CSPRNG",
        },
        {
          label: "唯一标识",
          value: "UUID v4、按时间排序的 UUID v7、NanoID",
        },
        {
          label: "令牌解析",
          value: "JWT Header、Payload 声明与过期状态校验",
        },
        {
          label: "安全边界",
          value: "密钥与令牌仅在本地内存运算，不发任何请求",
        },
      ],
    },
    encoders: {
      summary: "轻量编解码、URL 参数解析与 BigInt 任意进制转换工具，支持 UTF-8 与大整数精准处理。",
      specs: [
        {
          label: "编码方式",
          value: "UTF-8 Base64、Base64URL、Data URI、URI 编解码",
        },
        {
          label: "进制转换",
          value: "BigInt 二/八/十/十六进制与 2–36 任意进制",
        },
        {
          label: "链接解析",
          value: "URL 协议、路径与查询参数拆解与即时编辑",
        },
        {
          label: "运行方式",
          value: "本地即时计算，零网络请求",
        },
      ],
    },
    data: {
      summary: "面向开发者的本地数据工具：JSON 格式化与校验、JSON/YAML/CSV 互转，以及行级/词级文本与代码对比。",
      specs: [
        {
          label: "支持格式",
          value: "JSON、YAML、CSV 及纯文本/代码片段",
        },
        {
          label: "格式化能力",
          value: "美化缩进、压缩、键名排序与语法错误定位",
        },
        {
          label: "对比视图",
          value: "并排逐行差异与行内词级高亮",
        },
        {
          label: "隐私安全",
          value: "可放心粘贴线上配置与日志，零上传",
        },
      ],
    },
    web: {
      summary: "实用网络与系统工具：Cron 表达式自然语言解析、HTTP 状态码速查、Unix Chmod 权限计算与 IPv4 CIDR 子网划分。",
      specs: [
        {
          label: "定时任务",
          value: "5 字段 Cron 表达式解读与未来执行时间预览",
        },
        {
          label: "HTTP 与权限",
          value: "RFC 1xx–5xx 状态码检索与八进制/符号权限",
        },
        {
          label: "子网计算",
          value: "IPv4/CIDR 网络地址、广播地址、掩码与主机段",
        },
        {
          label: "运行方式",
          value: "本地确定性算法，离线可用",
        },
      ],
    },
    text: {
      summary: "高精度文本与正则工具：实时正则高亮与捕获组提取、编程命名风格转换与 UTF-8 字节统计、URL Slug 与占位文案生成。",
      specs: [
        {
          label: "正则表达式",
          value: "实时匹配高亮、捕获组表格与替换预览",
        },
        {
          label: "命名转换",
          value: "camelCase、snake_case、kebab-case、PascalCase",
        },
        {
          label: "发布辅助",
          value: "SEO 友好 URL Slug 与多段落占位文案",
        },
        {
          label: "运行方式",
          value: "输入即实时响应，完全本地运行",
        },
      ],
    },
    time: {
      summary: "本地时间与计时工具套件，覆盖倒计时、全屏翻页时钟、番茄钟、毫秒秒表、世界时钟、在线闹钟、HIIT 间歇计时、日期与工时计算及 Unix 时间戳。",
      specs: [
        {
          label: "计时与时钟",
          value: "多组倒计时、全屏翻页/指针时钟、番茄钟、毫秒秒表、HIIT 间歇与闹钟",
        },
        {
          label: "时区与计算",
          value: "24 小时世界时钟滑块、日期工作日推算、多段时长与考勤工时计算",
        },
        {
          label: "音效与大屏",
          value: "本地 Web Audio 合成提示音与白噪音，支持全屏显示与防熄屏",
        },
        {
          label: "隐私安全",
          value: "纯本地运行与本地保存，无账号、无上传、无追踪跳转",
        },
      ],
    },
  },
}
