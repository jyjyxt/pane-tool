import type { GuideLocaleBundle } from './types'

export const ZH_CN_GUIDES: GuideLocaleBundle = {
  labels: {
    capabilitiesEyebrow: '能力速览',
    capabilitiesTitle: '核心规格',
    howToEyebrow: '使用说明',
    howToTitle: '操作步骤',
    categoryCapabilitiesEyebrow: '套件概览',
    categoryCapabilitiesTitle: '本类能力速览',
    noteLabel: '提示',
  },
  categories: {
    images: {
      summary:
        '10 款浏览器原生图片工具，覆盖体积压缩、批量格式转换、尺寸缩放、裁剪、滤镜调色、水印、Favicon 打包、取色与 EXIF 隐私清除。',
      specs: [
        { label: '支持格式', value: 'PNG、JPEG、WebP、AVIF、BMP、SVG、ICO' },
        { label: '处理引擎', value: '100% 浏览器 Canvas 与 Web 原生接口' },
        { label: '输出品质', value: '原始分辨率、支持批量导出、无水印' },
        { label: '隐私安全', value: '零服务器上传，图片始终留在本地设备' },
      ],
    },
    videos: {
      summary:
        '10 款本地优先视频工具，优先调用 WebCodecs 硬件加速并自动回退至 FFmpeg.wasm，兼顾极速处理与广泛容器兼容。',
      specs: [
        { label: '封装格式', value: 'MP4、WebM、MOV、MKV、AVI、GIF 及音轨' },
        { label: '双引擎架构', value: 'WebCodecs（Mediabunny）+ FFmpeg.wasm 自动回退' },
        { label: '核心能力', value: '转格式、压体积、抽帧 ZIP、转 GIF、剪辑、裁剪、提音频' },
        { label: '隐私安全', value: '100% 浏览器本地处理，无排队与上传限制' },
      ],
    },
    crypto: {
      summary:
        '基于浏览器 Web Crypto API 的本地加密与安全工具集，支持多算法哈希、UUID/NanoID、强密码生成、JWT 解析与 HMAC 签名。',
      specs: [
        { label: '支持算法', value: 'MD5、SHA-1/256/384/512、HMAC、CSPRNG' },
        { label: '唯一标识', value: 'UUID v4、按时间排序的 UUID v7、NanoID' },
        { label: '令牌解析', value: 'JWT Header、Payload 声明与过期状态校验' },
        { label: '安全边界', value: '密钥与令牌仅在本地内存运算，不发任何请求' },
      ],
    },
    encoders: {
      summary:
        '轻量编解码、URL 参数解析、BigInt 任意进制转换及色彩空间转换工具，内置实时 WCAG 无障碍对比度校验。',
      specs: [
        { label: '编码方式', value: 'UTF-8 Base64、Base64URL、Data URI、URI 编解码' },
        { label: '进制转换', value: 'BigInt 二/八/十/十六进制与 2–36 任意进制' },
        { label: '色彩模型', value: 'HEX、RGB、HSL、CMYK + WCAG AA/AAA 对比度' },
        { label: '运行方式', value: '本地即时计算，零网络请求' },
      ],
    },
    data: {
      summary:
        '面向开发者的本地数据工具：JSON 格式化与校验、JSON/YAML/CSV 互转，以及行级/词级文本与代码对比。',
      specs: [
        { label: '支持格式', value: 'JSON、YAML、CSV 及纯文本/代码片段' },
        { label: '格式化能力', value: '美化缩进、压缩、键名排序与语法错误定位' },
        { label: '对比视图', value: '并排逐行差异与行内词级高亮' },
        { label: '隐私安全', value: '可放心粘贴线上配置与日志，零上传' },
      ],
    },
    web: {
      summary:
        '实用网络与系统工具：Cron 表达式自然语言解析、HTTP 状态码速查、Unix Chmod 权限计算与 IPv4 CIDR 子网划分。',
      specs: [
        { label: '定时任务', value: '5 字段 Cron 表达式解读与未来执行时间预览' },
        { label: 'HTTP 与权限', value: 'RFC 1xx–5xx 状态码检索与八进制/符号权限' },
        { label: '子网计算', value: 'IPv4/CIDR 网络地址、广播地址、掩码与主机段' },
        { label: '运行方式', value: '本地确定性算法，离线可用' },
      ],
    },
    text: {
      summary:
        '高精度文本与正则工具：实时正则高亮与捕获组提取、编程命名风格转换与 UTF-8 字节统计、URL Slug 与占位文案生成。',
      specs: [
        { label: '正则表达式', value: '实时匹配高亮、捕获组表格与替换预览' },
        { label: '命名转换', value: 'camelCase、snake_case、kebab-case、PascalCase' },
        { label: '发布辅助', value: 'SEO 友好 URL Slug 与多段落占位文案' },
        { label: '运行方式', value: '输入即实时响应，完全本地运行' },
      ],
    },
    time: {
      summary:
        'Unix 时间戳秒/毫秒/ISO 8601/本地时区双向转换，以及可自定义配色与容错率的矢量 SVG 二维码生成。',
      specs: [
        { label: '时间戳', value: '秒（10 位）、毫秒（13 位）、ISO 8601、UTC 与本地时间' },
        { label: '二维码导出', value: '无损矢量 SVG 与高清 PNG，支持自定义墨色/纸色' },
        { label: '实时精度', value: '实时系统时钟 + 双向即时解析' },
        { label: '隐私安全', value: '本地直出内容，无任何第三方跳转追踪' },
      ],
    },
  },
  tools: {
    // Hall A — Images
    'image-compressor': {
      summary: '在浏览器本地压缩 PNG、JPEG、WebP 图片体积，支持画质滑块或按目标 KB 自动拟合，并提供分屏画质对比。',
      specs: [
        { label: '支持格式', value: 'JPEG、WebP、PNG（实时显示压缩率）' },
        { label: '压缩方式', value: '画质滑块、目标 KB 自动拟合、最大宽度限制' },
        { label: '画质校验', value: '拖拽式原图 / 压缩后分屏对比' },
        { label: '隐私安全', value: '100% 本地 Canvas 处理，零上传' },
      ],
      steps: [
        '拖入本地图片（或点击加载示例图），查看原始尺寸与体积。',
        '选择目标格式，通过画质滑块或输入目标 KB 上限控制输出大小。',
        '用分屏滑块确认细节清晰度后直接下载成品。',
      ],
    },
    'image-converter': {
      summary: '在本地批量将图片及 SVG 转换为 PNG、JPEG、WebP、AVIF、BMP 或多尺寸 ICO。',
      specs: [
        { label: '支持输入', value: 'PNG、JPEG、WebP、AVIF、GIF、BMP、SVG' },
        { label: '目标输出', value: 'PNG、JPEG、WebP、AVIF、BMP、多尺寸 ICO' },
        { label: '批量能力', value: '一次拖入多张图片统一转换导出' },
        { label: '隐私安全', value: '仅在浏览器内存转换，零服务器上传' },
      ],
      steps: [
        '向批量区域拖入一张或多张图片 / SVG 文件。',
        '选择目标格式、导出质量以及透明底转 JPEG 时的背景填充色。',
        '本地完成转换后逐张或批量下载。',
      ],
    },
    'image-resizer': {
      summary: '按精确像素、缩放百分比或社交媒体预设尺寸调整图片大小，支持等比锁定、裁剪填充与像素画临近采样。',
      specs: [
        { label: '尺寸模式', value: '精确像素、百分比缩放、OG / 社媒常用预设' },
        { label: '适配策略', value: '锁定纵横比、Cover / Contain、像素画模式' },
        { label: '输出格式', value: 'PNG、JPEG、WebP，实时预览目标尺寸' },
        { label: '隐私安全', value: '100% 客户端处理，原图不离设备' },
      ],
      steps: [
        '载入图片并选择社媒预设或输入自定义宽高。',
        '根据需要切换等比锁定、适配模式或像素画抗模糊模式。',
        '确认预览尺寸无误后导出最终图片。',
      ],
    },
    'image-cropper': {
      summary: '交互式图片裁剪工具，支持常见比例锁定、精确像素坐标控制及透明圆形头像裁切。',
      specs: [
        { label: '比例预设', value: '自由、1:1、16:9、4:3、3:2、9:16、4:5' },
        { label: '精准控制', value: '画布拖拽框选 + 精确 X/Y/宽/高数值输入' },
        { label: '形状遮罩', value: '常规矩形裁剪或透明底圆形头像 PNG' },
        { label: '隐私安全', value: '本地 Canvas 实时裁切，零上传' },
      ],
      steps: [
        '拖入需要裁剪的图片进入交互画布。',
        '选择目标纵横比（或开启圆形头像遮罩）并调整选区位置。',
        '选择输出格式并直接下载裁剪结果。',
      ],
    },
    'image-transform': {
      summary: '支持 90° 或任意角度旋转、水平/垂直镜像翻转、圆角裁切与自定义画布留白边框。',
      specs: [
        { label: '方向变换', value: '90° 旋转、任意角度微调、水平/垂直镜像' },
        { label: '外观修饰', value: '可调圆角半径与四周留白内边距' },
        { label: '背景填充', value: '支持透明 PNG 或自定义纯色背景' },
        { label: '隐私安全', value: '100% 本地渲染，无网络传输' },
      ],
      steps: [
        '载入需要调整方向或加圆角边框的图片。',
        '组合旋转角度、镜像翻转、圆角半径与留白滑块并实时预览。',
        '导出处理后的 PNG / JPEG / WebP 图片。',
      ],
    },
    'image-filters': {
      summary: '实时无损调色与滤镜工作台，支持亮度、对比度、饱和度、色相、复古褐色、模糊与暗角及一键预设。',
      specs: [
        { label: '核心调色', value: '亮度、对比度、饱和度、色相、模糊、褐色' },
        { label: '风格特效', value: '黑白灰度、反色、暗角及多款快速预设' },
        { label: '实时预览', value: 'Canvas 毫秒级响应，支持一键还原' },
        { label: '隐私安全', value: '100% 浏览器本地渲染，零上传' },
      ],
      steps: [
        '拖入照片或加载示例图。',
        '选用内置色调预设或精细调节亮度、对比度、饱和度与暗角。',
        '以原始清晰度下载调色后的成品图。',
      ],
    },
    'image-watermark': {
      summary: '为图片添加自定义文字或 Logo 水印，支持九宫格锚点定位与全图斜向平铺防盗，灵活调节透明度与角度。',
      specs: [
        { label: '水印类型', value: '自定义文字印章或透明 PNG/SVG Logo' },
        { label: '排布方式', value: '九宫格定点放置或全画幅斜向平铺' },
        { label: '精细调节', value: '透明度、字号/缩放、旋转角度、间距与颜色' },
        { label: '隐私安全', value: '本地加盖水印，原始素材绝不外传' },
      ],
      steps: [
        '上传需要加水印保护或品牌标注的原图。',
        '输入水印文字（或上传 Logo），配置定位/平铺方式、透明度与角度。',
        '在预览确认效果后下载带水印图片。',
      ],
    },
    'image-favicon': {
      summary: '从 Logo、字母徽章或 Emoji 生成标准多尺寸 favicon.ico 及 Apple/PWA 图标，并附带可直接复制的 HTML 标签。',
      specs: [
        { label: '素材来源', value: '本地图片/SVG、自定义文字或 Emoji' },
        { label: '导出文件', value: '多尺寸 favicon.ico、180px Apple Touch 与 PWA PNG' },
        { label: '代码片段', value: '自动生成可复制的 HTML <link> 引入代码' },
        { label: '隐私安全', value: '本地直接打包二进制 ICO/PNG，零上传' },
      ],
      steps: [
        '上传方形 Logo，或切换文字/Emoji 模式并设置配色与边距。',
        '在 16px / 32px / 180px / 512px 多尺寸预览中检查清晰度。',
        '下载 favicon.ico 及 PNG 图标，并复制生成的 HTML 头部标签。',
      ],
    },
    'image-palette': {
      summary: '提取图片主色调色板并支持像素级吸管取色，一键导出 CSS 变量、Tailwind 配置或 JSON。',
      specs: [
        { label: '提取能力', value: '主色聚类提取 + 画布任意像素精确吸管' },
        { label: '色值格式', value: '每个色块同时提供 HEX、RGB、HSL' },
        { label: '导出方式', value: 'CSS 自定义变量、Tailwind 配置、JSON' },
        { label: '隐私安全', value: '像素采样完全在本地 Canvas 完成' },
      ],
      steps: [
        '拖入设计稿或照片（或加载示例图）。',
        '点击画面任意像素取色，或调整主色板提取数量。',
        '单点复制色值或一键导出整套 CSS / Tailwind / JSON 色板。',
      ],
    },
    'image-metadata': {
      summary: '解析照片中隐藏的 EXIF 相机与 GPS 定位信息，一键无痕抹除敏感元数据并导出 Base64 Data URI。',
      specs: [
        { label: '信息解析', value: '相机型号、曝光参数、拍摄时间与 GPS 坐标' },
        { label: '隐私擦除', value: '重新编码导出不含 EXIF/GPS 的纯净图片' },
        { label: '开发导出', value: 'Base64 字符串、HTML <img> 与 CSS Data URI' },
        { label: '隐私安全', value: '含 GPS 的原图绝不离开本地浏览器' },
      ],
      steps: [
        '拖入照片立即解析其 EXIF、尺寸与色彩元数据。',
        '查看检测到的相机或定位标签，或切换到 Base64 / Data URI 视图。',
        '下载已清除隐私信息的纯净副本，或复制内联代码。',
      ],
    },

    // Hall V — Videos
    'video-converter': {
      summary: '在浏览器本地完成 MP4、WebM、MOV、MKV 视频格式互转，优先 WebCodecs 硬件加速并自动回退 FFmpeg.wasm。',
      specs: [
        { label: '支持容器', value: 'MP4（H.264/AAC）、WebM（VP9/Opus）、MOV、MKV' },
        { label: '转换策略', value: '智能转封装（极速无损拷贝）或强制重新编码' },
        { label: '双引擎', value: 'WebCodecs（Mediabunny）+ FFmpeg.wasm 自动兜底' },
        { label: '隐私安全', value: '100% 本地浏览器转码，零上传、无排队' },
      ],
      steps: [
        '拖入视频文件（支持 MP4/WebM/MOV/MKV/AVI）或加载内置示例视频。',
        '选择目标封装格式、画质档位、帧率，以及智能转封装或强制重编码策略。',
        '点击开始转换，本地完成后直接下载输出视频。',
      ],
      note: '仅需更换容器（如 MOV/MKV 转 MP4）时优先用「智能转封装」，可直接拷贝音视频流，接近瞬间完成且无画质损耗。',
    },
    'video-compressor': {
      summary: '在本地通过压缩档位、目标 MB 自动反算码率、分辨率上限和帧率上限显著缩小视频体积。',
      specs: [
        { label: '码率控制', value: '画质档位预设或按目标 MB 自动反算码率' },
        { label: '尺寸与帧率', value: '支持 1080p/720p/480p/360p 及 30/24/15 FPS 上限' },
        { label: '输出格式', value: 'MP4（H.264）或轻量 WebM（VP9），可选去音轨' },
        { label: '隐私安全', value: '100% 本地压缩，不受服务器上传体积限制' },
      ],
      steps: [
        '拖入视频查看原始体积与估算源码率。',
        '选择压缩档位，或直接填入「目标文件大小（MB）」并配合分辨率/帧率上限。',
        '点击开始压缩，完成后查看体积对比并下载成品。',
      ],
      note: '填写目标 MB 会按视频时长自动反算视频码率，非常适合微信、Discord、Slack 或邮件附件的大小限制。',
    },
    'video-to-frames': {
      summary: '按 FPS 间隔、固定总帧数或指定时间点从视频提取 PNG、JPEG、WebP 序列帧，支持一键打包 ZIP 下载。',
      specs: [
        { label: '抽帧模式', value: '按 FPS 间隔、固定总帧数或单帧高清截图' },
        { label: '图片格式', value: '无损 PNG、JPEG 或 WebP（可调质量）' },
        { label: '导出方式', value: '单张下载或全部帧一键打包 ZIP' },
        { label: '隐私安全', value: 'WebCodecs / Canvas 本地解码，零上传' },
      ],
      steps: [
        '载入视频，按需在时间轴限定起始与结束区间。',
        '选择抽帧方式（FPS / 固定帧数 / 当前帧）与输出图片格式。',
        '本地提取后预览缩略图，可单张保存或一键下载 ZIP。',
      ],
    },
    'video-to-gif': {
      summary: '将视频片段转为轻量流畅的循环动图 GIF，支持区间裁剪、自定义帧率、输出宽度与调色板色数。',
      specs: [
        { label: '核心参数', value: '起止裁剪、帧率（5–24 FPS）、宽度与色数控制' },
        { label: '调色板优化', value: '自适应色彩量化，显著缩小 GIF 体积' },
        { label: '处理引擎', value: '本地高速抽帧编码 + FFmpeg 兼容回退' },
        { label: '隐私安全', value: '100% 客户端生成，无水印、零上传' },
      ],
      steps: [
        '拖入视频并在时间轴截取需要循环的精彩短片段。',
        '调节 GIF 宽度、帧率与调色板颜色数以平衡流畅度与体积。',
        '本地生成动图并预览效果后下载。',
      ],
    },
    'video-trimmer': {
      summary: '借助双滑块时间轴与播放头入点/出点精准裁切视频片段，支持极速无损拷贝或帧级精确重编码。',
      specs: [
        { label: '时间轴操控', value: '双滑块范围选择 + 播放头快捷设入点/出点' },
        { label: '剪辑模式', value: '极速无损流拷贝或帧级精确重编码' },
        { label: '输出容器', value: 'MP4、WebM、MOV、MKV，保留原始画质' },
        { label: '隐私安全', value: '全程浏览器内存处理，零上传' },
      ],
      steps: [
        '载入视频并通过预览拖动定位精确的起止画面。',
        '设定入点/出点，按需选择极速无损拷贝或帧级精确重编码。',
        '点击裁剪并直接下载截取好的片段。',
      ],
    },
    'video-resize-crop': {
      summary: '将视频裁剪为 16:9、9:16、1:1、4:5 等比例并实时预览构图，同时缩放至 4K、1080p、720p 或自定义像素。',
      specs: [
        { label: '画幅预设', value: '原比例、16:9、9:16（竖屏短视频）、1:1、4:5、自定义' },
        { label: '分辨率缩放', value: '4K、1080p、720p、480p 或自定义宽高像素' },
        { label: '实时预览', value: '编码前可直观拖拽确认裁剪取景范围' },
        { label: '隐私安全', value: '100% 本地编码处理，零上传' },
      ],
      steps: [
        '拖入视频打开实时取景预览画布。',
        '选择目标画幅比例、调整裁剪区域并设定输出分辨率。',
        '本地编码完成后下载新画幅视频。',
      ],
    },
    'video-transform': {
      summary: '支持将横竖屏错乱的视频旋转 90°、180°、270° 以及水平/垂直镜像翻转，带实时方向预览。',
      specs: [
        { label: '旋转角度', value: '顺时针 90°、180°、270°（逆时针 90°）' },
        { label: '镜像翻转', value: '支持水平镜像与垂直翻转，可自由组合' },
        { label: '输出格式', value: '导出方向固化的 MP4 或 WebM 视频' },
        { label: '隐私安全', value: '浏览器本地处理，零上传' },
      ],
      steps: [
        '载入方向不正确或需要镜像翻转的视频。',
        '组合点击旋转与镜像按钮，在实时预览中确认朝向。',
        '导出已修正方向的视频文件到本地。',
      ],
    },
    'video-speed-mute': {
      summary: '支持 0.25× 慢动作到 4× 延时加速变速并保持音画同步，或一键彻底移除视频音轨。',
      specs: [
        { label: '变速范围', value: '0.25×、0.5×、0.75×、1.25×、1.5×、2×、4×' },
        { label: '音频处理', value: '音频同步变速，或一键彻底静音剥离音轨' },
        { label: '输出格式', value: '全平台兼容的 MP4 / WebM' },
        { label: '隐私安全', value: '100% 本地运行，零上传' },
      ],
      steps: [
        '拖入需要变速或静音的视频文件。',
        '选择目标播放倍率，并决定保留同步音频还是彻底静音。',
        '本地处理完成后下载变速或无声视频。',
      ],
    },
    'video-to-audio': {
      summary: '从视频中快速提取音频轨道，导出为 WAV、MP3、M4A（AAC）或 OGG，支持起止时间裁剪。',
      specs: [
        { label: '音频格式', value: '无损 WAV、MP3、M4A（AAC）、OGG' },
        { label: '参数控制', value: '可选码率档位与起止时间范围裁剪' },
        { label: '试听预览', value: '内置音频播放器，下载前可直接试听' },
        { label: '隐私安全', value: '本地解封装与转码，零上传' },
      ],
      steps: [
        '载入包含音轨的视频文件。',
        '选择目标音频格式、码率以及可选的起止裁剪区间。',
        '本地提取后在线试听并保存音频文件。',
      ],
    },
    'video-inspector': {
      summary: '深度探测视频容器与音视频轨道编码、码率、帧率、色彩空间等参数，并可一键生成带时间戳的缩略图拼图。',
      specs: [
        { label: '流媒体探测', value: '容器格式、时长、总码率、音视频编码与帧率' },
        { label: '轨道参数', value: '分辨率、旋转角度、色彩空间、声道与采样率' },
        { label: '缩略图拼图', value: '自定义行列网格，支持叠加时间戳与文件头' },
        { label: '隐私安全', value: '纯浏览器本地解析，无需上传视频' },
      ],
      steps: [
        '拖入任意视频立即解析容器元信息与音视频流详情。',
        '查看编码格式、WebCodecs 硬件解码支持度及内嵌标签。',
        '按需配置网格行列数与单图宽度，生成并下载缩略图拼图。',
      ],
    },

    // Hall B — Crypto
    'hash-generator': {
      summary: '在浏览器本地同时计算 MD5、SHA-1、SHA-256、SHA-384 与 SHA-512 摘要，支持 HEX 与 Base64 输出。',
      specs: [
        { label: '支持算法', value: 'MD5、SHA-1、SHA-256、SHA-384、SHA-512' },
        { label: '输出格式', value: '大小写 HEX 与 Base64 编码' },
        { label: '计算引擎', value: '浏览器原生 Web Crypto API（SubtleCrypto）' },
        { label: '隐私安全', value: '输入文本仅在本地内存运算，不发任何请求' },
      ],
      note: '数据完整性校验建议优先使用 SHA-256 / SHA-512；MD5 与 SHA-1 仅用于兼容历史校验场景。',
    },
    'uuid-generator': {
      summary: '一键单个或批量生成密码学安全的 UUID v4、按时间递增的 UUID v7 以及轻量 NanoID。',
      specs: [
        { label: '标识类型', value: 'UUID v4、时间有序 UUID v7、NanoID' },
        { label: '批量生成', value: '支持单条或批量生成并一键全部复制' },
        { label: '随机源', value: '基于 crypto.getRandomValues() 密码学随机数' },
        { label: '格式选项', value: '可选连字符、大写与自定义长度' },
      ],
      note: '数据库主键推荐选用 UUID v7，兼具全局唯一性与时间递增的 B-Tree 索引局部性。',
    },
    'password-generator': {
      summary: '本地生成高熵随机密码与易记短语密码，实时计算香农信息熵位数与安全强度。',
      specs: [
        { label: '生成模式', value: '高强度随机字符密码与多词助记短语' },
        { label: '字符控制', value: '自定义长度、字符集与排除易混淆字符' },
        { label: '强度评估', value: '实时信息熵（bits）与安全等级指标' },
        { label: '安全边界', value: '本地 CSPRNG 生成，绝不存储或传输' },
      ],
    },
    'jwt-decoder': {
      summary: '本地解析 JSON Web Token 的 Header、Payload 与 Signature，并自动换算 iat/exp 过期时间状态。',
      specs: [
        { label: '解析结构', value: 'Header JSON、Payload 声明与 Base64URL 签名段' },
        { label: '时间校验', value: '自动转换 exp/iat/nbf 并标示是否过期' },
        { label: '兼容性', value: '兼容 HS256、RS256、ES256 等标准 RFC 7519 JWT' },
        { label: '安全边界', value: '令牌仅在本地解析，可放心排查线上认证问题' },
      ],
      note: '本工具在本地解码展示 Base64URL 载荷内容，不会在未提供密钥/公钥的情况下校验数字签名真伪。',
    },
    'hmac-generator': {
      summary: '本地计算 HMAC-SHA256、HMAC-SHA512、HMAC-SHA1 消息认证码，适用于 Webhook 验签与 API 调试。',
      specs: [
        { label: '支持算法', value: 'HMAC-SHA256、HMAC-SHA512、HMAC-SHA1' },
        { label: '输出格式', value: '同时提供 HEX 与 Base64 签名结果' },
        { label: '计算引擎', value: '浏览器原生 Web Crypto API' },
        { label: '安全边界', value: '签名密钥绝不离开当前浏览器标签页' },
      ],
      steps: [
        '粘贴待签名的原始请求体或 Webhook 报文。',
        '输入签名密钥并选择对应的 HMAC 哈希算法。',
        '复制生成的 HEX 或 Base64 签名与服务端比对。',
      ],
    },

    // Hall C — Encoders
    base64: {
      summary: '支持完整 UTF-8 字符的 Base64 与 Base64URL 双向编解码，并可将任意本地文件直接转为 Data URI。',
      specs: [
        { label: '编码变体', value: '标准 Base64 与 URL 安全的 Base64URL' },
        { label: '字符集', value: '原生支持中文、Emoji 等多字节 UTF-8 文本' },
        { label: '文件模式', value: '支持拖入本地文件直接生成 Data URI' },
        { label: '隐私安全', value: '100% 本地编解码，零上传' },
      ],
      note: '需要将编码串放进 URL 参数或 JWT 时，请开启 Base64URL 以避免 + 和 / 触发转义问题。',
    },
    'url-parser': {
      summary: '拆解 URL 协议、主机、路径、锚点与查询参数表，同时提供 encodeURI 与 encodeURIComponent 编解码。',
      specs: [
        { label: '结构拆解', value: 'Protocol、Host、Port、Path、Hash 与 Query 参数表' },
        { label: '编解码', value: '支持 encodeURI / encodeURIComponent 双向转换' },
        { label: '解析标准', value: '基于浏览器原生 URL 与 URLSearchParams API' },
        { label: '隐私安全', value: '纯本地解析，可安全检查含令牌的回调链接' },
      ],
    },
    'number-base': {
      summary: '基于 BigInt 实现超大整数在二进制、八进制、十进制、十六进制及 2–36 任意进制间的同步换算。',
      specs: [
        { label: '支持进制', value: '二进制、八进制、十进制、十六进制及 2–36 任意进制' },
        { label: '大数精度', value: 'JavaScript BigInt，突破 53 位精度上限' },
        { label: '同步展示', value: '任意输入框修改即实时同步其余进制与位宽' },
        { label: '运行方式', value: '纯本地即时计算' },
      ],
    },
    'color-converter': {
      summary: '在 HEX、RGB、HSL、CMYK 色彩空间间实时转换，并同步校验前景与背景的 WCAG 2.1 AA/AAA 对比度。',
      specs: [
        { label: '色彩模型', value: 'HEX、RGB、HSL、CMYK + 可视化取色器' },
        { label: '无障碍校验', value: '实时计算 WCAG AA/AAA 正文与大字号达标状态' },
        { label: '效果预览', value: '所见即所得的前景/背景可读性样卡' },
        { label: '快捷复制', value: '一键复制可直接写入 CSS 的标准色值' },
      ],
      note: 'WCAG AA 标准要求正文文字对比度不低于 4.5:1，大号标题或界面控件不低于 3.0:1。',
    },

    // Hall D — Data
    'json-formatter': {
      summary: '本地美化、压缩、校验 JSON 并支持键名排序，实时展示字节体积、键数量与最大嵌套深度。',
      specs: [
        { label: '核心操作', value: '格式化（2/4 空格或 Tab）、压缩、键名排序' },
        { label: '语法诊断', value: '实时语法校验与具体报错定位' },
        { label: '结构指标', value: '字节体积、键总数与最大嵌套深度统计' },
        { label: '隐私安全', value: '100% 本地处理，适合调试接口返回与线上配置' },
      ],
    },
    'json-yaml-csv': {
      summary: '在浏览器本地完成 JSON、YAML 配置文件与 CSV 表格数据之间的双向无损格式转换。',
      specs: [
        { label: '转换矩阵', value: 'JSON ↔ YAML ↔ CSV 双向互转' },
        { label: '适用场景', value: 'K8s/CI YAML 配置整理与表格数据导入导出' },
        { label: '语法校验', value: '实时解析报错，确保输出结果结构有效' },
        { label: '隐私安全', value: '纯本地运算，零服务器上传' },
      ],
      steps: [
        '选定源格式与目标格式（JSON、YAML 或 CSV）。',
        '粘贴待转换的数据内容，系统自动校验并即时转换。',
        '复制或下载转换后的标准格式文件。',
      ],
    },
    'text-diff': {
      summary: '并排对比两段文本或代码差异，支持逐行与行内词级增删高亮及变动统计。',
      specs: [
        { label: '对比粒度', value: '行级差异对比与行内词级精准高亮' },
        { label: '变更统计', value: '自动统计新增、删除与未变更行数' },
        { label: '适用场景', value: '配置核对、JSON 补丁审查、代码与文案修订' },
        { label: '隐私安全', value: '完全本地对比，可安全粘贴业务源码' },
      ],
      steps: [
        '左侧粘贴原始文本，右侧粘贴修改后的文本。',
        '按需切换行级或词级差异模式以聚焦细微改动。',
        '直接在差异视图中核对增删高亮与统计结果。',
      ],
    },

    // Hall E — Web
    'cron-explainer': {
      summary: '将标准 5 字段 Unix Cron 表达式翻译为清晰易懂的自然语言，并推演接下来多次计划执行时间。',
      specs: [
        { label: '语法标准', value: '标准 5 字段 Cron（分、时、日、月、周）' },
        { label: '支持语法', value: '完整支持 *、/、- 与逗号列表组合' },
        { label: '执行预览', value: '推演后续触发时间并提供常用周期预设' },
        { label: '运行方式', value: '基于本地时区实时计算' },
      ],
      note: '标准 Unix Cron 为 5 字段（分钟到星期），不包含秒级的 6 字段 Quartz 语法。',
    },
    'http-status': {
      summary: '离线可用的 HTTP 1xx–5xx 状态码速查手册，提供简明 RFC 语义与常见接口排查参考。',
      specs: [
        { label: '覆盖范围', value: '1xx 信息响应至 5xx 服务端错误完整状态码' },
        { label: '快速检索', value: '支持按数字码、英文名称或中文关键词即时过滤' },
        { label: '语义说明', value: '简明 RFC 含义与 REST API 典型使用场景' },
        { label: '运行方式', value: '本地零延迟检索' },
      ],
    },
    'chmod-calculator': {
      summary: '可视化计算 Unix 文件八进制权限（如 755/644）、符号权限串，并生成可直接执行的 chmod 命令。',
      specs: [
        { label: '权限表示', value: '八进制（000–777）、符号串（-rwxr-xr-x）与 CLI 命令' },
        { label: '作用范围', value: '所有者（u）、所属组（g）、其他用户（o）' },
        { label: '矩阵交互', value: '可视化勾选 读（4）/ 写（2）/ 执行（1）' },
        { label: '常用预设', value: '内置 644、755、600、700 一键切换' },
      ],
      note: '常见实践：普通文件用 644，目录与可执行脚本用 755，SSH 私钥务必设为 600。',
    },
    'ipv4-subnet': {
      summary: '计算 IPv4/CIDR 的网络地址、广播地址、子网掩码、通配符掩码、可用主机范围及二进制拆解。',
      specs: [
        { label: '输入格式', value: 'IPv4 地址 + CIDR 前缀长度（/0 至 /32）' },
        { label: '核心结果', value: '网络号、广播地址、首尾可用 IP 与主机容量' },
        { label: '位运算视图', value: '点分十进制掩码、反掩码与 32 位二进制分段' },
        { label: '运行方式', value: '本地精确位运算，离线可用' },
      ],
    },

    // Hall F — Text
    'regex-tester': {
      summary: '实时测试 JavaScript 正则表达式，支持行内匹配高亮、捕获组列表、常用标志位与替换结果预览。',
      specs: [
        { label: '支持标志', value: 'g（全局）、i（忽略大小写）、m（多行）、s、u' },
        { label: '结果检查', value: '行内高亮定位 + 编号捕获组详情表' },
        { label: '替换调试', value: '实时预览 $1/$2 捕获组替换结果' },
        { label: '运行方式', value: '本地即时求值，语法错误立即提示' },
      ],
      steps: [
        '输入正则表达式并勾选所需标志位（g、i、m、s、u）。',
        '粘贴测试文本，核对高亮命中区间与各捕获组提取值。',
        '按需填写替换模板，实时验证替换后的输出文本。',
      ],
    },
    'case-converter': {
      summary: '一键在 camelCase、PascalCase、snake_case、kebab-case、CONSTANT_CASE 等命名风格间切换，并统计字符与 UTF-8 字节数。',
      specs: [
        { label: '命名风格', value: 'camelCase、PascalCase、snake_case、kebab-case、全大写' },
        { label: '文本统计', value: '字符数、词数、行数与精确 UTF-8 字节数' },
        { label: '适用场景', value: '变量重命名、接口字段对齐与 CSS 类名规范化' },
        { label: '运行方式', value: '本地实时转换，点击即复制' },
      ],
    },
    'slug-lorem': {
      summary: '将文章标题转为规范 SEO URL Slug，并可按需生成多段落排版占位文案。',
      specs: [
        { label: 'Slug 生成', value: '自动转小写、自定义分隔符与非法字符清理' },
        { label: '占位文案', value: '灵活配置段落数、句数与词数' },
        { label: '适用场景', value: '博客固定链接、前端路由命名与版面原型填充' },
        { label: '运行方式', value: '纯本地即时生成，无外部接口依赖' },
      ],
    },

    // Hall G — Time
    timestamp: {
      summary: '支持 Unix 秒（10 位）、毫秒（13 位）、ISO 8601、UTC 与浏览器本地时区之间的双向即时换算。',
      specs: [
        { label: '时间精度', value: 'Unix 秒级（10 位）与毫秒级（13 位）自动识别' },
        { label: '展示格式', value: 'ISO 8601、RFC 2822、UTC 与本地时区时间' },
        { label: '实时时钟', value: '动态 Unix 纪元时钟，一键复制当前时间戳' },
        { label: '运行方式', value: '基于本地 Date/Intl API 确定性换算' },
      ],
    },
    'qr-code': {
      summary: '本地生成高清矢量 SVG 与 PNG 二维码，支持自定义前景色、背景色、边距与纠错等级。',
      specs: [
        { label: '导出格式', value: '无损矢量 SVG 与高清位图 PNG' },
        { label: '纠错等级', value: 'L（7%）、M（15%）、Q（25%）、H（30%）' },
        { label: '外观定制', value: '自定义墨色/纸色、静区边距与输出尺寸' },
        { label: '隐私安全', value: '本地直出原始内容，无短链劫持或追踪' },
      ],
      steps: [
        '输入网址、Wi-Fi 配置串或任意文本内容。',
        '选择纠错等级（印刷建议 M 或 Q）并调整配色与边距。',
        '下载无损 SVG / PNG 文件，或直接复制内联 SVG 代码。',
      ],
    },
  },
}
